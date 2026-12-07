import { asc, desc, eq, inArray } from 'drizzle-orm'
import { db } from '../db/client'
import { practiceAnswerLog, practiceRecord, question } from '../db/schema'
import { isAnswerCorrect, normalizePicked } from '../lib/grading'
import { notFound, unprocessable } from '../lib/http-error'
import { newId } from '../lib/ids'
import type { PrepareBody, SubmitPracticeBody } from '../schemas/practice'
import type { AnswerValue, OptionItem, QuestionSnapshot, QuestionType } from '../types'
import { getBank } from './banks'
import {
  drawQuestionIds,
  getQuestionsByIds,
  recordReview,
  type QuestionDto,
} from './questions'
import { getSheet } from './sheets'

/** 答题页只需要这些字段；答案与解析一律不下发 */
export type PracticeBrief = {
  id: string
  type: QuestionType
  stem: string
  options: OptionItem[]
  tags: string[]
  /** 收藏态：答题页的收藏按钮要用它渲染初始状态，且不属于答案信息 */
  starred: boolean
}

export type PrepareResult = {
  name: string | null
  total: number
  items: PracticeBrief[]
}

export type RecordItemDto = {
  questionId: string
  sortOrder: number
  type: QuestionType
  stem: string
  options: OptionItem[]
  correctAnswer: AnswerValue
  analysis: string | null
  answer: AnswerValue | null
  isCorrect: boolean
  /** 题目当前是否收藏；题目已被删除时为 null（回看仍可用快照，但不能收藏/重刷） */
  starred: boolean | null
}

export type RecordDto = {
  publicId: string
  name: string | null
  totalCount: number
  correctCount: number
  errorCount: number
  accuracy: number
  createdAt: Date
}

export type RecordDetailDto = RecordDto & { items: RecordItemDto[] }

const toBrief = (q: QuestionDto): PracticeBrief => ({
  id: q.id,
  type: q.type,
  stem: q.stem,
  options: q.options,
  tags: q.tags,
  starred: q.starred,
})

const toRecordDto = (row: typeof practiceRecord.$inferSelect): RecordDto => ({
  publicId: row.publicId,
  name: row.name,
  totalCount: row.totalCount,
  correctCount: row.correctCount,
  errorCount: row.errorCount,
  accuracy: row.totalCount === 0 ? 0 : Math.round((row.correctCount / row.totalCount) * 100),
  createdAt: row.createdAt,
})

/**
 * 组卷：三种入口共用，都不落库（交卷时才写记录）。
 * - sheetId：整表开刷，顺序按题表 sort_order
 * - questionIds：自选，顺序按传入数组
 * - 其余：按 bankId + types + scope 随机抽 count 道
 */
export function prepare(input: PrepareBody): PrepareResult {
  if (input.sheetId) {
    const sheet = getSheet(input.sheetId)
    return {
      name: input.name ?? sheet.name,
      total: sheet.questions.length,
      items: sheet.questions.map(toBrief),
    }
  }

  if (input.questionIds) {
    const ids = [...new Set(input.questionIds)]
    const questions = getQuestionsByIds(ids)
    const missing = ids.filter((id) => !questions.some((q) => q.id === id))
    if (missing.length) throw unprocessable(`这些题目不存在：${missing.join('、')}`)
    return {
      name: input.name ?? '自选练习',
      total: questions.length,
      items: questions.map(toBrief),
    }
  }

  const types = input.types.filter((t): t is QuestionType =>
    ['single', 'multiple', 'judge', 'blank'].includes(t),
  )
  const ids = drawQuestionIds({
    bankId: input.bankId,
    types,
    scope: input.scope,
    count: input.count ?? 10,
  })
  if (ids.length === 0) throw unprocessable('没有符合条件的题目')

  const questions = getQuestionsByIds(ids)
  const name =
    input.name ?? (input.bankId ? `${getBank(input.bankId).name} · 随机抽题` : '随机抽题')

  return { name, total: questions.length, items: questions.map(toBrief) }
}

/**
 * 交卷：一个事务里完成判定、写记录、写明细、更新题目熟练度。
 * 未作答（answer 为空数组）也记一行明细，isCorrect=false，但不计入 review_count。
 */
export function submit(input: SubmitPracticeBody): RecordDetailDto {
  const ids = input.answers.map((a) => a.questionId)
  const rows = db.select().from(question).where(inArray(question.id, ids)).all()
  const rowById = new Map(rows.map((r) => [r.id, r]))

  const missing = ids.filter((id) => !rowById.has(id))
  if (missing.length) throw unprocessable(`这些题目不存在：${[...new Set(missing)].join('、')}`)

  const recordId = newId('pr')
  const publicId = crypto.randomUUID()

  const logs = input.answers.map((item, sortOrder) => {
    const row = rowById.get(item.questionId)
    if (!row) throw unprocessable(`题目不存在：${item.questionId}`)

    const picked: AnswerValue | null =
      item.answer.length > 0 ? normalizePicked(row.type, item.answer) : null
    const correct = picked ? isAnswerCorrect(row.type, row.answerJson, picked) : false

    const snapshot: QuestionSnapshot = {
      type: row.type,
      stem: row.stem,
      options: row.optionsJson,
      answer: row.answerJson,
      analysis: row.analysis,
    }

    return { row, picked, correct, snapshot, sortOrder }
  })

  const correctCount = logs.filter((l) => l.correct).length

  db.transaction((tx) => {
    tx.insert(practiceRecord)
      .values({
        id: recordId,
        publicId,
        name: input.name ?? null,
        totalCount: logs.length,
        correctCount,
        errorCount: logs.length - correctCount,
      })
      .run()

    tx.insert(practiceAnswerLog)
      .values(
        logs.map((l) => ({
          id: newId('log'),
          practiceRecordId: recordId,
          questionId: l.row.id,
          answerJson: l.picked,
          isCorrect: l.correct,
          questionSnapshotJson: l.snapshot,
          sortOrder: l.sortOrder,
        })),
      )
      .run()

    for (const l of logs) {
      if (l.picked) recordReview(tx, l.row, l.correct)
    }
  })

  return getRecord(publicId)
}

export function getRecord(publicId: string): RecordDetailDto {
  const row = db
    .select()
    .from(practiceRecord)
    .where(eq(practiceRecord.publicId, publicId))
    .get()
  if (!row) throw notFound('练习记录')

  const logs = db
    .select()
    .from(practiceAnswerLog)
    .where(eq(practiceAnswerLog.practiceRecordId, row.id))
    .orderBy(asc(practiceAnswerLog.sortOrder))
    .all()

  // 收藏态与「题目是否还在」都取当前值：回看用快照，但收藏 / 重刷得指向活着的题
  const ids = [...new Set(logs.map((log) => log.questionId))]
  const starredRows = ids.length
    ? db
        .select({ id: question.id, starred: question.starred })
        .from(question)
        .where(inArray(question.id, ids))
        .all()
    : []
  const starredById = new Map(starredRows.map((q) => [q.id, q.starred]))

  return {
    ...toRecordDto(row),
    items: logs.map((log) => {
      const snapshot = log.questionSnapshotJson
      return {
        questionId: log.questionId,
        sortOrder: log.sortOrder,
        type: snapshot.type,
        stem: snapshot.stem,
        options: snapshot.options,
        correctAnswer: snapshot.answer,
        analysis: snapshot.analysis,
        answer: log.answerJson,
        isCorrect: log.isCorrect,
        starred: starredById.get(log.questionId) ?? null,
      }
    }),
  }
}

export function listRecords(limit: number): RecordDto[] {
  return db
    .select()
    .from(practiceRecord)
    .orderBy(desc(practiceRecord.createdAt))
    .limit(limit)
    .all()
    .map(toRecordDto)
}
