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

const pad2 = (n: number) => String(n).padStart(2, '0')

/**
 * 练习记录日期：今天 / 昨天带时分，同年只给月日，跨年补年份。
 * 与原型 summary 的「今天 16:20 / 昨天 21:40 / 12 月 4 日」口径一致。
 */
export function practiceTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''

  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const time = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
  const stamp = date.getTime()

  if (stamp >= startOfToday) return `今天 ${time}`
  if (stamp >= startOfToday - 86_400_000) return `昨天 ${time}`
  if (date.getFullYear() === now.getFullYear()) {
    return `${date.getMonth() + 1} 月 ${date.getDate()} 日`
  }
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日`
}
