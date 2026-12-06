import { and, asc, count, desc, eq, inArray, like } from 'drizzle-orm'
import type { z } from 'zod'
import { db, type Tx } from '../db/client'
import { question, questionSheetItem } from '../db/schema'
import { nextFamiliarity, shuffle } from '../lib/grading'
import { notFound, unprocessable } from '../lib/http-error'
import { newId } from '../lib/ids'
import { normalizeQuestion } from '../schemas/question'
import type { questionListQuery, QuestionShape } from '../schemas/question'
import type { AnswerValue, Familiarity, OptionItem, QuestionType } from '../types'
import { assertBanksExist, syncBankCounts } from './banks'

export type QuestionRow = typeof question.$inferSelect
export type QuestionListQuery = z.infer<typeof questionListQuery>

export type QuestionDto = {
  id: string
  bankId: string
  type: QuestionType
  stem: string
  options: OptionItem[]
  answer: AnswerValue
  analysis: string | null
  tags: string[]
  familiarity: Familiarity
  reviewCount: number
  starred: boolean
  createdAt: Date
  updatedAt: Date
}

export const toQuestionDto = (row: QuestionRow): QuestionDto => ({
  id: row.id,
  bankId: row.bankId,
  type: row.type,
  stem: row.stem,
  options: row.optionsJson,
  answer: row.answerJson,
  analysis: row.analysis,
  tags: row.tagsJson ?? [],
  familiarity: row.familiarity,
  reviewCount: row.reviewCount,
  starred: row.starred,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
})

export function getQuestionRow(id: string): QuestionRow {
  const row = db.select().from(question).where(eq(question.id, id)).get()
  if (!row) throw notFound('题目')
  return row
}

/** 按传入顺序返回，自动跳过不存在的 id */
export function getQuestionsByIds(ids: string[]): QuestionDto[] {
  if (ids.length === 0) return []
  const rows = db.select().from(question).where(inArray(question.id, ids)).all()
  const byId = new Map(rows.map((r) => [r.id, toQuestionDto(r)]))
  return ids.map((id) => byId.get(id)).filter((q): q is QuestionDto => Boolean(q))
}

/**
 * 批量入库：先整体校验（任何一条不合法都整体失败并指出第几条），再一个事务写入。
 */
export function createQuestions(bankId: string, items: QuestionShape[]): QuestionDto[] {
  assertBanksExist([bankId])

  const drafts = items.map((item, index) => {
    try {
      return normalizeQuestion(item)
    } catch (err) {
      const message = err instanceof Error ? err.message : '题目不合法'
      throw unprocessable(`第 ${index + 1} 条：${message}`)
    }
  })

  const ids: string[] = []
  db.transaction((tx) => {
    for (const draft of drafts) {
      const id = newId('q')
      ids.push(id)
      tx.insert(question)
        .values({
          id,
          bankId,
          type: draft.type,
          stem: draft.stem,
          optionsJson: draft.options,
          answerJson: draft.answer,
          analysis: draft.analysis,
          tagsJson: draft.tags,
          familiarity: draft.familiarity ?? 0,
          starred: draft.starred ?? false,
        })
        .run()
    }
    syncBankCounts(tx, [bankId])
  })

  return getQuestionsByIds(ids)
}

type QuestionPatch = {
  bankId?: string
  type?: QuestionType
  stem?: string
  options?: { key?: string; text?: string; k?: string; t?: string }[]
  answer?: AnswerValue
  analysis?: string
  tags?: string[]
  familiarity?: number
  starred?: boolean
}

/** 编辑：patch 合并到现有值后整体再校验一遍，避免「改了选项但答案失效」这类脏数据 */
export function updateQuestion(id: string, patch: QuestionPatch): QuestionDto {
  const current = getQuestionRow(id)
  if (patch.bankId && patch.bankId !== current.bankId) assertBanksExist([patch.bankId])

  const draft = normalizeQuestion({
    type: patch.type ?? current.type,
    stem: patch.stem ?? current.stem,
    options: patch.options ?? current.optionsJson,
    answer: patch.answer ?? current.answerJson,
    analysis: patch.analysis ?? current.analysis ?? undefined,
    tags: patch.tags ?? current.tagsJson ?? undefined,
    familiarity: patch.familiarity ?? current.familiarity,
    starred: patch.starred ?? current.starred,
  })

  const nextBankId = patch.bankId ?? current.bankId

  db.transaction((tx) => {
    tx.update(question)
      .set({
        bankId: nextBankId,
        type: draft.type,
        stem: draft.stem,
        optionsJson: draft.options,
        answerJson: draft.answer,
        analysis: draft.analysis,
        tagsJson: draft.tags,
        familiarity: draft.familiarity ?? current.familiarity,
        starred: draft.starred ?? current.starred,
      })
      .where(eq(question.id, id))
      .run()

    if (nextBankId !== current.bankId) {
      syncBankCounts(tx, [current.bankId, nextBankId])
    }
  })

  return toQuestionDto(getQuestionRow(id))
}

/** starred 不传就是切换 */
export function setStar(id: string, starred?: boolean): boolean {
  const current = getQuestionRow(id)
  const next = starred ?? !current.starred
  db.update(question).set({ starred: next }).where(eq(question.id, id)).run()
  return next
}

export function deleteQuestions(ids: string[]): number {
  if (ids.length === 0) return 0
  const rows = db
    .select({ id: question.id, bankId: question.bankId })
    .from(question)
    .where(inArray(question.id, ids))
    .all()
  if (rows.length === 0) return 0

  db.transaction((tx) => {
    tx.delete(question).where(inArray(question.id, rows.map((r) => r.id))).run()
    syncBankCounts(tx, rows.map((r) => r.bankId))
  })
  return rows.length
}

/** 交卷时更新熟练度与累计作答次数 */
export function recordReview(tx: Tx, row: QuestionRow, correct: boolean) {
  tx.update(question)
    .set({
      reviewCount: row.reviewCount + 1,
      familiarity: nextFamiliarity(row.familiarity, correct),
    })
    .where(eq(question.id, row.id))
    .run()
}

const typeOf = (v: string): QuestionType => v as QuestionType

const emptyTypeCounts = (): Record<QuestionType, number> => ({
  single: 0,
  multiple: 0,
  judge: 0,
  blank: 0,
})

const buildPage = (
  rows: QuestionRow[],
  total: number,
  grouped: { type: QuestionType; n: number }[],
  query: QuestionListQuery,
) => {
  const typeCounts = emptyTypeCounts()
  for (const g of grouped) typeCounts[g.type] = g.n

  return {
    items: rows.map(toQuestionDto),
    page: query.page,
    size: query.size,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / query.size),
    typeCounts,
  }
}

/**
 * 分页查询。page / size 必填。
 * 顺序：带 sheetId 时按题表内 sort_order；否则按加入时间倒序，并用 id 兜底保证翻页稳定
 * （批量导入的题目 createdAt 同毫秒，只按时间排序会漏题/重复）。
 */
export function listQuestions(query: QuestionListQuery) {
  const filters = []
  if (query.bankId) filters.push(eq(question.bankId, query.bankId))
  if (query.q) filters.push(like(question.stem, `%${query.q}%`))
  if (query.tag) filters.push(like(question.tagsJson, `%${query.tag}%`))
  if (query.starred) {
    filters.push(eq(question.starred, query.starred === '1' || query.starred === 'true'))
  }

  const types = query.types
    .map(typeOf)
    .filter((t): t is QuestionType => ['single', 'multiple', 'judge', 'blank'].includes(t))
  const where = filters.length ? and(...filters) : undefined
  const whereWithTypes = types.length ? and(...filters, inArray(question.type, types)) : where
  const offset = (query.page - 1) * query.size

  // 题表筛选要走关联表：既能过滤，也能按题表内顺序分页
  if (query.sheetId) {
    const sheetJoin = and(
      eq(questionSheetItem.questionId, question.id),
      eq(questionSheetItem.sheetId, query.sheetId),
    )

    const total =
      db
        .select({ n: count() })
        .from(question)
        .innerJoin(questionSheetItem, sheetJoin)
        .where(whereWithTypes)
        .get()?.n ?? 0

    const rows = db
      .select({ row: question })
      .from(question)
      .innerJoin(questionSheetItem, sheetJoin)
      .where(whereWithTypes)
      .orderBy(asc(questionSheetItem.sortOrder))
      .limit(query.size)
      .offset(offset)
      .all()
      .map((r) => r.row)

    const grouped = db
      .select({ type: question.type, n: count() })
      .from(question)
      .innerJoin(questionSheetItem, sheetJoin)
      .where(where)
      .groupBy(question.type)
      .all()

    return buildPage(rows, total, grouped, query)
  }

  const total = db.select({ n: count() }).from(question).where(whereWithTypes).get()?.n ?? 0

  const rows = db
    .select()
    .from(question)
    .where(whereWithTypes)
    .orderBy(desc(question.createdAt), asc(question.id))
    .limit(query.size)
    .offset(offset)
    .all()

  // 题型角标只受「非题型」筛选影响，前端用它渲染题型 tab 的角标
  const grouped = db
    .select({ type: question.type, n: count() })
    .from(question)
    .where(where)
    .groupBy(question.type)
    .all()

  return buildPage(rows, total, grouped, query)
}

/** 随机抽题：只返回 id 顺序，避免把答案带进候选集 */
export function drawQuestionIds(input: {
  bankId?: string
  types: QuestionType[]
  scope: 'all' | 'starred' | 'unpracticed'
  count: number
}): string[] {
  const filters = []
  if (input.bankId) filters.push(eq(question.bankId, input.bankId))
  if (input.types.length) filters.push(inArray(question.type, input.types))
  if (input.scope === 'starred') filters.push(eq(question.starred, true))
  // 「仅未练习过」直接用冗余字段判断，不再回查明细
  if (input.scope === 'unpracticed') filters.push(eq(question.reviewCount, 0))

  const ids = db
    .select({ id: question.id })
    .from(question)
    .where(filters.length ? and(...filters) : undefined)
    .all()
    .map((r) => r.id)

  return shuffle(ids).slice(0, input.count)
}
