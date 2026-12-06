import { Button } from '@/components/ui/button'
import { MoonIcon, SunIcon } from 'lucide-react'
import { useTheme } from '@/lib/use-theme'

/**
 * 主题切换：对齐原型 .icon-btn —— 单个图标按钮，点一下在浅色/深色间切换。
 * 图标反映「将要切到的目标」：浅色时显示月亮，深色时显示太阳。
 *
 * 切主题时先关掉颜色过渡：按钮带 transition-colors，不关会做一次 150ms 补间，
 * 而页面其它元素是瞬间换色，看起来像「按钮慢半拍」。
 */
export function ColorSchemeSwitcher() {
  const { resolvedTheme, setTheme } = useTheme()

  function toggle() {
    const root = document.documentElement
    root.setAttribute('data-switching-theme', '')
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
    window.setTimeout(() => root.removeAttribute('data-switching-theme'), 100)
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={resolvedTheme === 'dark' ? '切换到浅色' : '切换到深色'}
      className="size-11 sm:size-11 hover:bg-muted!"
      onClick={toggle}
    >
      {resolvedTheme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </Button>
  )
}
