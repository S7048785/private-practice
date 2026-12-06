import { count } from 'drizzle-orm'
import raw from './seed-data.json'
import { db, migrateDb } from './client'
import {
  practiceAnswerLog,
  practiceRecord,
  question,
  questionBank,
  questionSheet,
  questionSheetItem,
} from './schema'
import { isAnswerCorrect, nextFamiliarity } from '../lib/grading'
import type { AnswerValue, Familiarity, QuestionSnapshot, QuestionType } from '../types'

/**
 * 灌入示例数据：3 个题库 / 26 道题（含 2 道填空）/ 3 张题表 / 3 条练习记录。
 * 熟练度与累计作答次数由记录回放算出，保证 seed 数据自洽。
 * 默认只在库为空时执行；`bun run seed:reset` 先清空再灌。
 */

type SeedQuestion = {
  id: string
  bankId: string
  type: QuestionType
  stem: string
  options: { key: string; text: string }[]
  answer: AnswerValue
  analysis: string | null
  tags: string[] | null
  hoursAgo: number
}

type SeedData = {
  banks: { id: string; name: string; desc: string | null; hoursAgo: number }[]
  questions: SeedQuestion[]
  sheets: { id: string; name: string; desc: string | null; hoursAgo: number }[]
  sheetItems: { id: string; sheetId: string; questionId: string; sortOrder: number }[]
  records: {
    publicId: string
    name: string
    hoursAgo: number
    answers: { questionId: string; answer: AnswerValue | null }[]
  }[]
}

const data = raw as unknown as SeedData
const reset = process.argv.includes('--reset')

migrateDb()

const existing = db.select({ n: count() }).from(questionBank).get()?.n ?? 0
if (existing > 0 && !reset) {
  console.log(`库里已有 ${existing} 个题库，跳过种子数据。需要重灌请用 bun run seed:reset`)
  process.exit(0)
}

const NOW = Date.now()
const ago = (hours: number) => new Date(NOW - hours * 3_600_000)

const questionById = new Map(data.questions.map((q) => [q.id, q]))

/* ——— 回放历史记录：算出每道题的熟练度与累计作答次数 ——— */
const stats = new Map<string, { reviewCount: number; familiarity: Familiarity }>()

// hoursAgo 越大越早：按时间正序回放，熟练度才是「逐步推进」的结果
const chronological = [...data.records].sort((a, b) => b.hoursAgo - a.hoursAgo)
for (const record of chronological) {
  for (const item of record.answers) {
    if (!item.answer) continue
    const q = questionById.get(item.questionId)
    if (!q) continue
    const correct = isAnswerCorrect(q.type, q.answer, item.answer)
    const prev = stats.get(q.id) ?? { reviewCount: 0, familiarity: 0 as Familiarity }
    stats.set(q.id, {
      reviewCount: prev.reviewCount + 1,
      familiarity: nextFamiliarity(prev.familiarity, correct),
    })
  }
}

db.transaction((tx) => {
  if (reset) {
    tx.delete(practiceAnswerLog).run()
    tx.delete(practiceRecord).run()
    tx.delete(questionSheetItem).run()
    tx.delete(questionSheet).run()
    tx.delete(question).run()
    tx.delete(questionBank).run()
  }

  tx.insert(questionBank)
    .values(
      data.banks.map((b) => ({
        id: b.id,
        name: b.name,
        desc: b.desc,
        questionCount: data.questions.filter((q) => q.bankId === b.id).length,
        createdAt: ago(b.hoursAgo),
      })),
    )
    .run()

  for (const q of data.questions) {
    const s = stats.get(q.id)
    tx.insert(question)
      .values({
        id: q.id,
        bankId: q.bankId,
        type: q.type,
        stem: q.stem,
        optionsJson: q.options,
        answerJson: q.answer,
        analysis: q.analysis,
        tagsJson: q.tags,
        familiarity: s?.familiarity ?? 0,
        reviewCount: s?.reviewCount ?? 0,
        createdAt: ago(q.hoursAgo),
        updatedAt: ago(q.hoursAgo),
      })
      .run()
  }

  tx.insert(questionSheet)
    .values(
      data.sheets.map((s) => ({
        id: s.id,
        name: s.name,
        desc: s.desc,
        createdAt: ago(s.hoursAgo),
      })),
    )
    .run()
  if (data.sheetItems.length > 0) tx.insert(questionSheetItem).values(data.sheetItems).run()

  for (const record of data.records) {
    const recordId = `pr-${record.publicId.slice(0, 8)}`
    const logs = record.answers.flatMap((item, sortOrder) => {
      const q = questionById.get(item.questionId)
      if (!q) return []
      const snapshot: QuestionSnapshot = {
        type: q.type,
        stem: q.stem,
        options: q.options,
        answer: q.answer,
        analysis: q.analysis,
      }
      return [
        {
          id: `log-${recordId}-${sortOrder}`,
          practiceRecordId: recordId,
          questionId: q.id,
          answerJson: item.answer,
          isCorrect: item.answer ? isAnswerCorrect(q.type, q.answer, item.answer) : false,
          questionSnapshotJson: snapshot,
          sortOrder,
        },
      ]
    })

    const correctCount = logs.filter((l) => l.isCorrect).length
    tx.insert(practiceRecord)
      .values({
        id: recordId,
        publicId: record.publicId,
        name: record.name,
        totalCount: logs.length,
        correctCount,
        errorCount: logs.length - correctCount,
        createdAt: ago(record.hoursAgo),
      })
      .run()
    if (logs.length > 0) tx.insert(practiceAnswerLog).values(logs).run()
  }
})

console.log(
  `种子数据完成：${data.banks.length} 个题库 / ${data.questions.length} 道题 / ${data.sheets.length} 张题表 / ${data.records.length} 条练习`,
)
