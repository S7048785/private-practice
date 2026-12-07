/**
 * 练习会话：组卷结果在 prepare 接口里不落库，交卷前只能放在浏览器里。
 *
 * 用 sessionStorage（不是 localStorage）：同一标签页刷新能续答、关掉标签页即丢，
 * 与原型 design/assets/js/store.js 的 PB.session 行为一致。
 */
import type { AnswerValue, PracticeBrief } from '../api/client'
import { TYPE_ORDER } from './format'

export type PracticeSession = {
  name: string | null
  items: PracticeBrief[]
  answers: Record<string, AnswerValue>
  index: number
  startedAt: number
}

const KEY = 'pb.practice'

/**
 * 题号按题型分段：单选 → 多选 → 判断 → 填空，同题型内保留组卷原顺序。
 * 这样答题卡上的 01、02、03… 连续，右侧「第 N 题」与左右切换也跟题号一致，
 * 不会出现「单选 01、05，多选 02、06」那种跳号。
 * sort 是稳定排序，同类题目的相对次序不变。
 */
function groupByType(items: PracticeBrief[]): PracticeBrief[] {
  const rank = new Map(TYPE_ORDER.map((type, i) => [type, i]))
  return [...items].sort(
    (a, b) => (rank.get(a.type) ?? TYPE_ORDER.length) - (rank.get(b.type) ?? TYPE_ORDER.length),
  )
}

export function savePracticeSession(session: PracticeSession): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(session))
  } catch {
    // 隐私模式 / 配额满：会话只在内存里存活，不影响答题
  }
}

export function clearPracticeSession(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}

export function loadPracticeSession(): PracticeSession | null {
  let raw: string | null = null
  try {
    raw = sessionStorage.getItem(KEY)
  } catch {
    return null
  }
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw) as Partial<PracticeSession> | null
    if (!parsed || !Array.isArray(parsed.items) || parsed.items.length === 0) return null

    const items = groupByType(parsed.items)
    const total = items.length
    const index =
      typeof parsed.index === 'number' && Number.isFinite(parsed.index)
        ? Math.min(Math.max(Math.trunc(parsed.index), 0), total - 1)
        : 0

    return {
      name: typeof parsed.name === 'string' ? parsed.name : null,
      items,
      answers:
        parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
      index,
      startedAt:
        typeof parsed.startedAt === 'number' ? parsed.startedAt : Date.now(),
    }
  } catch {
    return null
  }
}

/** 组卷成功后调用：清掉旧作答，从第一题开始 */
export function startPracticeSession(
  name: string | null,
  items: PracticeBrief[],
): PracticeSession {
  const session: PracticeSession = {
    name,
    items: groupByType(items),
    answers: {},
    index: 0,
    startedAt: Date.now(),
  }
  savePracticeSession(session)
  return session
}
