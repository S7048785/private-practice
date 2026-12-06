import type { AnswerValue, Familiarity, QuestionType } from '../types'

/** 选择题选项键：去重、转大写、排序，避免 ['B','A'] 与 ['A','B'] 被判成不同答案 */
export const normalizeChoice = (keys: readonly string[]): string[] =>
  [...new Set(keys.map((k) => k.trim().toUpperCase()))].sort()

/** 填空题比较口径：去首尾空格、内部空白折叠、忽略大小写 */
const normalizeBlank = (text: string): string => text.trim().replace(/\s+/g, ' ').toLowerCase()

/** 把前端提交的作答收敛成规范形态（选择题大写、判断题布尔、填空题 trim） */
export function normalizePicked(type: QuestionType, raw: AnswerValue): AnswerValue {
  if (type === 'judge') {
    const first = (raw as unknown[])[0]
    if (typeof first === 'boolean') return [first]
    // 兼容前端暂时传 'T'/'F'、'true'/'false' 的写法
    if (typeof first === 'string') {
      const v = first.trim().toLowerCase()
      if (v === 'true' || v === 't') return [true]
      if (v === 'false' || v === 'f') return [false]
    }
    return []
  }
  if (type === 'blank') return (raw as string[]).map((s) => String(s).trim())
  return normalizeChoice(raw as string[])
}

/**
 * 判定规则（逐题型）：
 * - single / multiple：选项键集合完全相等
 * - judge：布尔值相等
 * - blank：空的数量一致，且每空按 normalizeBlank 后全等（顺序有意义）
 * 未作答（空数组）一律算错。
 */
export function isAnswerCorrect(
  type: QuestionType,
  correct: AnswerValue,
  picked: AnswerValue | null,
): boolean {
  if (!picked || picked.length === 0) return false

  switch (type) {
    case 'single':
    case 'multiple': {
      const expected = normalizeChoice(correct as string[])
      const actual = normalizeChoice(picked as string[])
      return expected.length === actual.length && expected.every((k, i) => k === actual[i])
    }
    case 'judge': {
      const expected = (correct as boolean[])[0]
      const actual = (picked as boolean[])[0]
      return typeof expected === 'boolean' && typeof actual === 'boolean' && expected === actual
    }
    case 'blank': {
      const expected = (correct as string[]).map(normalizeBlank)
      const actual = (picked as string[]).map(normalizeBlank)
      return expected.length === actual.length && expected.every((v, i) => v === actual[i])
    }
  }
}

/**
 * 熟练度推进策略（可调）：
 * 答错直接降到 1（生疏/常错）；答对 +1，上限 4。
 */
export function nextFamiliarity(current: Familiarity, correct: boolean): Familiarity {
  if (!correct) return 1
  return Math.min(4, current + 1) as Familiarity
}

/** Fisher–Yates 洗牌，返回新数组 */
export function shuffle<T>(input: readonly T[]): T[] {
  const arr = [...input]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const a = arr[i] as T
    arr[i] = arr[j] as T
    arr[j] = a
  }
  return arr
}
