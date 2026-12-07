import { beforeEach, describe, expect, it } from 'vitest'
import { renderHook } from '@testing-library/react'
import { usePageTitle } from './use-page-title'

beforeEach(() => {
  document.title = '练习簿'
})

describe('usePageTitle', () => {
  it('挂载后写入「页面名 · 练习簿」', () => {
    renderHook(() => usePageTitle('工作台'))
    expect(document.title).toBe('工作台 · 练习簿')
  })

  it('路由切换时随标题更新', () => {
    const { rerender } = renderHook(({ title }) => usePageTitle(title), {
      initialProps: { title: '工作台' },
    })
    expect(document.title).toBe('工作台 · 练习簿')

    rerender({ title: '题库' })
    expect(document.title).toBe('题库 · 练习簿')
  })

  it('没有页面名时回落到站点名', () => {
    renderHook(() => usePageTitle(null))
    expect(document.title).toBe('练习簿')
  })
})
