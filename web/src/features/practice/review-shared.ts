/**
 * 回看页（/practices/$publicId）的状态计算与展示口径。
 *
 * 对错以服务端落库的 isCorrect 为准（交卷时按当时题目判定），
 * 但「未作答」要单独成一档：answer 为 null / 空数组时即使 isCorrect=false 也不叫错。
 */
import type { PracticeItem } from '../../api/client'
import { TYPE_ORDER } from '../../lib/format'

export type ReviewStatus = 'right' | 'wrong' | 'blank'

export const STATUS_LABEL: Record<ReviewStatus, string> = {
  right: '正确',
  wrong: '错误',
  blank: '未作答',
}

/** 与答题页同一口径：按题型分段，题号连续；同题型内保留交卷时的顺序 */
export function sortReviewItems(items: PracticeItem[]): PracticeItem[] {
  const rank = new Map(TYPE_ORDER.map((type, i) => [type, i]))
  return [...items].sort(
    (a, b) => (rank.get(a.type) ?? TYPE_ORDER.length) - (rank.get(b.type) ?? TYPE_ORDER.length),
  )
}

export function statusOf(item: PracticeItem): ReviewStatus {
  const picked = item.answer ?? []
  if (picked.length === 0) return 'blank'
  return item.isCorrect ? 'right' : 'wrong'
}

/** 判断题为布尔数组，选项键 T/F；选择/多选直接比选项键 */
export function isAnswerOption(item: PracticeItem, key: string): boolean {
  if (item.type === 'judge') return item.correctAnswer[0] === (key === 'T')
  return item.correctAnswer.some((value) => value === key)
}

export function isPickedOption(item: PracticeItem, key: string): boolean {
  const picked = item.answer ?? []
  if (item.type === 'judge') return picked[0] === (key === 'T')
  return picked.some((value) => value === key)
}

/** 题头提示里的标准答案：判断 true/false → 正确/错误，填空按空顺序连接 */
export function correctAnswerText(item: PracticeItem): string {
  if (item.type === 'judge') return item.correctAnswer[0] === true ? '正确' : '错误'
  return item.correctAnswer.map((value) => String(value)).join(' · ')
}

export function pickedAnswerText(item: PracticeItem): string {
  const picked = item.answer ?? []
  return picked.map((value) => String(value)).join(' · ')
}

/** 交卷时间（后端只存 createdAt，没有用时字段） */
export function submittedAt(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('zh-CN', { hour12: false }).slice(5, 16)
}
