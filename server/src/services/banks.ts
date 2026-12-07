import { count, desc, eq, inArray, sql } from 'drizzle-orm'
import { db, type Tx } from '../db/client'
import { question, questionBank } from '../db/schema'
import { conflict, notFound } from '../lib/http-error'
import { newId } from '../lib/ids'
import type { QuestionType } from '../types'

export type BankDto = {
  id: string
  name: string
  desc: string | null
  questionCount: number
  createdAt: Date
  typeCounts: Record<QuestionType, number>
}

const emptyCounts = (): Record<QuestionType, number> => ({
  single: 0,
  multiple: 0,
  judge: 0,
  blank: 0,
})

/**
 * question_count 是冗余字段，不靠触发器维护 —— 每次题目增删/迁移库后，
 * 在同一个事务里对本表重算一次，逻辑简单且不会漂移。
 */
export function syncBankCounts(tx: Tx, bankIds: Iterable<string>) {
  for (const id of new Set(bankIds)) {
    tx.update(questionBank)
      .set({
        questionCount: sql`(select count(*) from ${question} where ${question.bankId} = ${id})`,
      })
      .where(eq(questionBank.id, id))
      .run()
  }
}

export function listBanks(): BankDto[] {
  const rows = db.select().from(questionBank).orderBy(desc(questionBank.createdAt)).all()

  const grouped = db
    .select({ bankId: question.bankId, type: question.type, n: count() })
    .from(question)
    .groupBy(question.bankId, question.type)
    .all()

  const counts = new Map<string, Record<QuestionType, number>>()
  for (const g of grouped) {
    const target = counts.get(g.bankId) ?? emptyCounts()
    target[g.type] = g.n
    counts.set(g.bankId, target)
  }

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    desc: r.desc,
    questionCount: r.questionCount,
    createdAt: r.createdAt,
    typeCounts: counts.get(r.id) ?? emptyCounts(),
  }))
}

export function getBank(id: string): BankDto {
  const found = listBanks().find((b) => b.id === id)
  if (!found) throw notFound('题库')
  return found
}

export function createBank(input: { name: string; desc?: string }): BankDto {
  const id = newId('bank')
  db.insert(questionBank).values({ id, name: input.name, desc: input.desc ?? null }).run()
  return getBank(id)
}

export function updateBank(id: string, patch: { name?: string; desc?: string }): BankDto {
  getBank(id)
  db.update(questionBank)
    .set({
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.desc !== undefined ? { desc: patch.desc || null } : {}),
    })
    .where(eq(questionBank.id, id))
    .run()
  return getBank(id)
}

/** 有题就不给删，避免一次误操作连带删掉整库题目 */
export function deleteBank(id: string): void {
  const bank = getBank(id)
  if (bank.questionCount > 0) {
    throw conflict('题库里还有题目，先把题目清空再删库')
  }
  db.delete(questionBank).where(eq(questionBank.id, id)).run()
}

export function assertBanksExist(ids: string[]) {
  if (ids.length === 0) return
  const found = db
    .select({ id: questionBank.id })
    .from(questionBank)
    .where(inArray(questionBank.id, ids))
    .all()
  const existing = new Set(found.map((r) => r.id))
  const missing = ids.filter((id) => !existing.has(id))
  if (missing.length) throw notFound(`题库 ${missing.join('、')}`)
}
