import { useEffect, useState } from 'react'
import { applyTheme, readTheme, resolveTheme, saveTheme, type Theme } from './theme'

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(readTheme)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  // 跟随系统时，系统切换要实时反映
  useEffect(() => {
    if (theme !== 'system') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme('system')
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [theme])

  return {
    theme,
    // 实际生效的明暗（跟随系统时解析成具体值），供图标切换器用
    resolvedTheme: resolveTheme(theme),
    setTheme(next: Theme) {
      saveTheme(next)
      setThemeState(next)
    },
  }
}
