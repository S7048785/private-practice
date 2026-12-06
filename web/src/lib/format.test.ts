import { describe, expect, it, vi } from 'vitest'
import { relTime, typeParts } from './format'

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
