import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { ColorSchemeSwitcher } from './color-scheme-switcher'

describe('ColorSchemeSwitcher', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.classList.remove('dark')
  })

  it('浅色时显示「切换到深色」，点击后加 .dark', () => {
    render(<ColorSchemeSwitcher />)
    const button = screen.getByRole('button', { name: '切换到深色' })
    fireEvent.click(button)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(localStorage.getItem('pb.theme')).toBe('dark')
  })

  it('深色时显示「切换到浅色」，点击后移除 .dark', () => {
    document.documentElement.classList.add('dark')
    localStorage.setItem('pb.theme', 'dark')
    render(<ColorSchemeSwitcher />)
    const button = screen.getByRole('button', { name: '切换到浅色' })
    fireEvent.click(button)
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(localStorage.getItem('pb.theme')).toBe('light')
  })
})
