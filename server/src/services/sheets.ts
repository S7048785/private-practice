import { asc, count, desc, eq, inArray } from 'drizzle-orm'
import { db } from '../db/client'
import { question, questionSheet, questionSheetItem } from '../db/schema'
import { notFound, unprocessable } from '../lib/http-error'
import { newId } from '../lib/ids'
import { getQuestionsByIds, type QuestionDto } from './questions'

export type SheetSummary = {
  id: string
  name: string
  desc: string | null
  questionCount: number
  createdAt: Date
}

export type SheetDetail = SheetSummary & { questions: QuestionDto[] }

export function listSheets(): SheetSummary[] {
  return db
    .select({
      id: questionSheet.id,
      name: questionSheet.name,
      desc: questionSheet.desc,
      createdAt: questionSheet.createdAt,
      questionCount: count(questionSheetItem.id),
    })
    .from(questionSheet)
    .leftJoin(questionSheetItem, eq(questionSheetItem.sheetId, questionSheet.id))
    .groupBy(questionSheet.id)
    .orderBy(desc(questionSheet.createdAt))
    .all()
}

/** 题表明细只存 (sheet_id, question_id, sort_order)，题目内容现取 */
export function getSheet(id: string): SheetDetail {
  const row = db.select().from(questionSheet).where(eq(questionSheet.id, id)).get()
  if (!row) throw notFound('题表')

  const ordered = db
    .select({ questionId: questionSheetItem.questionId })
    .from(questionSheetItem)
    .where(eq(questionSheetItem.sheetId, id))
    .orderBy(asc(questionSheetItem.sortOrder))
    .all()
    .map((r) => r.questionId)

  const questions = getQuestionsByIds(ordered)

  return {
    id: row.id,
    name: row.name,
    desc: row.desc,
    createdAt: row.createdAt,
    questionCount: questions.length,
    questions,
  }
}

/** 去重并保持顺序；任何一个 id 不存在就整体拒绝，而不是悄悄丢掉 */
function normalizeQuestionIds(ids: string[]): string[] {
  const unique = [...new Set(ids)]
  if (unique.length === 0) throw unprocessable('题表至少要有一道题')

  const existing = new Set(
    db
      .select({ id: question.id })
      .from(question)
      .where(inArray(question.id, unique))
      .all()
      .map((r) => r.id),
  )
  const missing = unique.filter((id) => !existing.has(id))
  if (missing.length) throw unprocessable(`这些题目不存在：${missing.join('、')}`)
  return unique
}

export function createSheet(input: { name: string; desc?: string; questionIds: string[] }): SheetDetail {
  const ids = normalizeQuestionIds(input.questionIds)
  const id = newId('sheet')

  db.transaction((tx) => {
    tx.insert(questionSheet)
      .values({ id, name: input.name, desc: input.desc ?? null })
      .run()
    tx.insert(questionSheetItem)
      .values(
        ids.map((questionId, sortOrder) => ({
          id: newId('item'),
          sheetId: id,
          questionId,
          sortOrder,
        })),
      )
      .run()
  })

  return getSheet(id)
}

export function updateSheet(
  id: string,
  patch: { name?: string; desc?: string; questionIds?: string[] },
): SheetDetail {
  getSheet(id)
  const ids = patch.questionIds ? normalizeQuestionIds(patch.questionIds) : null

  db.transaction((tx) => {
    const fields = {
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.desc !== undefined ? { desc: patch.desc || null } : {}),
    }
    if (Object.keys(fields).length > 0) {
      tx.update(questionSheet).set(fields).where(eq(questionSheet.id, id)).run()
    }
    if (ids) {
      // 整体替换：先清空再按新顺序插入，避免 sort_order 唯一性/顺序残留问题
      tx.delete(questionSheetItem).where(eq(questionSheetItem.sheetId, id)).run()
      tx.insert(questionSheetItem)
        .values(
          ids.map((questionId, sortOrder) => ({
            id: newId('item'),
            sheetId: id,
            questionId,
            sortOrder,
          })),
        )
        .run()
    }
  })

  return getSheet(id)
}

export function deleteSheet(id: string): void {
  getSheet(id)
  db.delete(questionSheet).where(eq(questionSheet.id, id)).run()
}
