import { describe, expect, it, vi } from 'vitest'
import { practiceTime, relTime, typeParts } from './format'

describe('typeParts', () => {
  it('按固定顺序返回，只留数量大于 0 的题型', () => {
    const parts = typeParts({ single: 5, multiple: 0, judge: 2, blank: 1 })
    expect(parts).toEqual([
      { type: 'single', label: '单选', count: 5 },
      { type: 'judge', label: '判断', count: 2 },
      { type: 'blank', label: '填空', count: 1 },
    ])
  })

  it('全部为 0 时返回空数组', () => {
    expect(typeParts({ single: 0, multiple: 0, judge: 0, blank: 0 })).toEqual([])
  })
})

describe('relTime', () => {
  it('半小时内显示「刚刚」', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-07T12:00:00Z'))
    expect(relTime('2026-12-07T11:45:00Z')).toBe('刚刚')
    vi.useRealTimers()
  })

  it('24 小时内显示「N 小时前」', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-07T12:00:00Z'))
    expect(relTime('2026-12-07T05:00:00Z')).toBe('7 小时前')
    vi.useRealTimers()
  })

  it('一天前显示「昨天」', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-07T12:00:00Z'))
    expect(relTime('2026-12-06T10:00:00Z')).toBe('昨天')
    vi.useRealTimers()
  })
})

describe('practiceTime', () => {
  it('今天显示「今天 HH:mm」', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 7, 12, 0))
    expect(practiceTime(new Date(2026, 11, 7, 9, 5).toISOString())).toBe('今天 09:05')
    vi.useRealTimers()
  })

  it('昨天显示「昨天 HH:mm」', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 7, 12, 0))
    expect(practiceTime(new Date(2026, 11, 6, 21, 40).toISOString())).toBe('昨天 21:40')
    vi.useRealTimers()
  })

  it('同年更早只给月日', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 7, 12, 0))
    expect(practiceTime(new Date(2026, 11, 4, 10, 0).toISOString())).toBe('12 月 4 日')
    vi.useRealTimers()
  })

  it('跨年补年份；非法时间返回空串', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 7, 12, 0))
    expect(practiceTime(new Date(2025, 11, 31, 10, 0).toISOString())).toBe('2025 年 12 月 31 日')
    expect(practiceTime('not-a-date')).toBe('')
    vi.useRealTimers()
  })
})
