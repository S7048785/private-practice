import type { TypeCounts } from '../api/client'

export type QuestionType = 'single' | 'multiple' | 'judge' | 'blank'

export const TYPE_LABEL: Record<QuestionType, string> = {
  single: '单选',
  multiple: '多选',
  judge: '判断',
  blank: '填空',
}

export const TYPE_ORDER: QuestionType[] = ['single', 'multiple', 'judge', 'blank']

/** 题型分布，按固定顺序、只留数量大于 0 的 */
export function typeParts(counts: TypeCounts) {
  return TYPE_ORDER.map((type) => ({ type, label: TYPE_LABEL[type], count: counts[type] })).filter(
    (part) => part.count > 0,
  )
}

/** 相对时间：刚刚 / N 小时前 / 昨天 / N 天前 / N 个月前 */
export function relTime(iso: string): string {
  const hours = (Date.now() - new Date(iso).getTime()) / 3_600_000
  if (hours < 0.5) return '刚刚'
  if (hours < 24) return `${Math.round(hours)} 小时前`

  const days = Math.floor(hours / 24)
  if (days === 1) return '昨天'
  if (days < 30) return `${days} 天前`
  return `${Math.round(days / 30)} 个月前`
}
