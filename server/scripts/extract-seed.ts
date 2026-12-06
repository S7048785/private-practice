/**
 * 把 design/assets/js/data.js 的原型 mock 数据转成 seed-data.json（新表结构）。
 * answer 归一化：判断题 ['T']→[true]、['F']→[false]，选项清空；选择题保留选项键。
 * 用法：bun scripts/extract-seed.ts
 */
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { AnswerValue, QuestionType } from '../src/types'

const DATA_JS = resolve(import.meta.dir, '../../design/assets/js/data.js')
const OUT = resolve(import.meta.dir, '../src/db/seed-data.json')

type ProtoOption = { k: string; t: string }
type ProtoQuestion = {
  id: string
  bank: string
  type: 'single' | 'multiple' | 'judge'
  stem: string
  options: ProtoOption[]
  answer: string[]
  analysis: string
  addedAt: number
}
type ProtoBank = { id: string; name: string; desc: string }
type ProtoSet = { id: string; name: string; note: string; qids: string[] }
type ProtoHistory = {
  id: string
  name: string
  kind: 'set' | 'draw'
  ref: string
  done: number
  total: number
  correct: number
}

const source = await Bun.file(DATA_JS).text()
const sandbox: Record<string, unknown> = {}
new Function('window', source)(sandbox)
const PB_DATA = sandbox.PB_DATA as {
  BANKS: ProtoBank[]
  QUESTIONS: ProtoQuestion[]
  SETS: ProtoSet[]
  HISTORY: ProtoHistory[]
}

const NOW = Date.now()
const hoursAgo = (ms: number) => Math.max(0, Math.round(((NOW - ms) / 3_600_000) * 10) / 10)

const TAG_RULES: [RegExp, string[]][] = [
  [/HTTP|TCP|UDP|DNS|IP|子网|拥塞|握手|OSI/, ['网络协议']],
  [/排序|复杂度|树|栈|哈希|链表|遍历|图/, ['数据结构']],
  [/进程|线程|内存|页面|死锁|内核|地址空间/, ['操作系统']],
]
const tagsFor = (stem: string): string[] | null =>
  TAG_RULES.find(([re]) => re.test(stem))?.[1] ?? null

const banks = PB_DATA.BANKS.map((b, i) => ({
  id: b.id,
  name: b.name,
  desc: b.desc,
  // hoursAgo 越大越早：倒着给，保证列表按原型顺序输出
  hoursAgo: 720 + (PB_DATA.BANKS.length - 1 - i),
}))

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

const questions: SeedQuestion[] = PB_DATA.QUESTIONS.map((q) => {
  const judge = q.type === 'judge'
  return {
    id: q.id,
    bankId: q.bank,
    type: q.type,
    stem: q.stem,
    options: judge ? [] : q.options.map((o) => ({ key: o.k, text: o.t })),
    answer: judge ? [q.answer[0] === 'T'] : [...q.answer],
    analysis: q.analysis ? q.analysis : null,
    tags: tagsFor(q.stem),
    hoursAgo: hoursAgo(q.addedAt),
  }
})

// 原型里没有填空题：补两道示例，用来验收新题型的录入、判分与回看
questions.push(
  {
    id: 'net-11',
    bankId: 'net',
    type: 'blank',
    stem: 'OSI 七层模型中，自下而上第三层是 ________ 层。',
    options: [],
    answer: ['网络'],
    analysis: '自下而上：物理、数据链路、网络、传输、会话、表示、应用。',
    tags: ['网络协议', 'OSI'],
    hoursAgo: 1.5,
  },
  {
    id: 'ds-09',
    bankId: 'ds',
    type: 'blank',
    stem: 'O(n log n) 且稳定的排序算法中，最常用的是 ________ 排序。',
    options: [],
    answer: ['归并'],
    analysis: '归并排序稳定且稳定在 O(n log n)，代价是需要 O(n) 额外空间。',
    tags: ['数据结构', '排序'],
    hoursAgo: 0.5,
  },
)

const byId = new Map(questions.map((q) => [q.id, q]))

const sheets = PB_DATA.SETS.map((s) => ({
  id: s.id,
  name: s.name,
  desc: s.note || null,
  hoursAgo: 480,
}))

const sheetItems = PB_DATA.SETS.flatMap((s) =>
  s.qids.map((questionId, sortOrder) => ({
    id: `item-${s.id}-${sortOrder}`,
    sheetId: s.id,
    questionId,
    sortOrder,
  })),
)

/** 造一个错误答案：选择题挑一个不在答案里的键；判断题取反；填空题给个明显错的文本 */
function wrongAnswer(q: SeedQuestion): AnswerValue {
  if (q.type === 'judge') return [!(q.answer as boolean[])[0]]
  if (q.type === 'blank') return ['（未作答）']
  const keys = q.options.map((o) => o.key)
  const wrong = keys.find((k) => !(q.answer as string[]).includes(k))
  return [wrong ?? (keys[0] as string)]
}

const records = PB_DATA.HISTORY.map((h, index) => {
  const ids =
    h.kind === 'set'
      ? (PB_DATA.SETS.find((s) => s.id === h.ref)?.qids ?? [])
      : PB_DATA.QUESTIONS.filter((q) => q.bank === h.ref)
          .slice(0, h.total)
          .map((q) => q.id)

  const answers = ids.map((questionId, i) => {
    const q = byId.get(questionId)
    if (!q) return { questionId, answer: null as AnswerValue | null }
    if (i < h.correct) return { questionId, answer: q.answer }
    if (i < h.done) return { questionId, answer: wrongAnswer(q) }
    return { questionId, answer: null }
  })

  return {
    publicId: crypto.randomUUID(),
    name: h.name,
    hoursAgo: [4, 28, 48][index] ?? 72,
    answers,
  }
})

const seed = { banks, questions, sheets, sheetItems, records }
writeFileSync(OUT, `${JSON.stringify(seed, null, 2)}\n`, 'utf8')

console.log(
  `写入 ${OUT}\n  banks=${banks.length} questions=${questions.length} sheets=${sheets.length} records=${records.length}`,
)
