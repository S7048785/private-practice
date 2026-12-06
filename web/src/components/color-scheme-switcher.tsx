import type { ColorSchemeValue } from '@ui-sdk/core'
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@ui-sdk/react/segmented-control'
import { usePreference } from '@ui-sdk/react/preferences'
import { colorScheme } from '../lib/color-scheme'

const itemClass =
  'relative z-10 flex h-7 items-center px-2 text-xs text-muted-foreground transition-colors delay-0 hover:text-ink aria-checked:text-raise'

/**
 * 切主题时先关掉全站过渡，换完色再打开。
 *
 * 不关的话，带 transition-colors 的按钮/标签会在主题变化时做一次 150ms 补间，
 * 而页面其它元素是瞬间换色 —— 看起来就是「按钮文字慢半拍」。
 */
function applyColorScheme(next: ColorSchemeValue) {
  const root = document.documentElement
  root.setAttribute('data-switching-theme', '')

  colorScheme.set(next)

  // 等 React 把 data-color-scheme 写到 <html>（下一帧的 effect）后再恢复过渡
  window.setTimeout(() => root.removeAttribute('data-switching-theme'), 100)
}

/**
 * 配色切换：ui-sdk 的 SegmentedControl 只给行为与 ARIA，
 * 指示条的位置/尺寸由组件写进 --segmented-control-indicator-* 变量，这里只负责画出来。
 */
export function ColorSchemeSwitcher() {
  const { value } = usePreference(colorScheme)

  return (
    <SegmentedControl
      aria-label="配色方案"
      value={value}
      onValueChange={(next) => next && applyColorScheme(next)}
      className="relative flex items-center rounded-ui border border-line-strong p-0.5"
    >
      <SegmentedControlIndicator className="pointer-events-none absolute top-[var(--segmented-control-indicator-top)] left-[var(--segmented-control-indicator-left)] h-[var(--segmented-control-indicator-height)] w-[var(--segmented-control-indicator-width)] rounded-[2px] bg-ink opacity-0 transition-[left,width] duration-200 data-[visible]:opacity-100" />
      <SegmentedControlItem value="light" className={itemClass}>
        浅色
      </SegmentedControlItem>
      <SegmentedControlItem value="dark" className={itemClass}>
        深色
      </SegmentedControlItem>
      <SegmentedControlItem value="system" className={itemClass}>
        跟随
      </SegmentedControlItem>
    </SegmentedControl>
  )
}
