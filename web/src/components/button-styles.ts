/**
 * ui-sdk 的 Button 是 unstyled 的，只提供行为与 ARIA。
 * 这里放两套共用的外观，避免每个调用点重复一长串 class。
 * 颜色全部来自 ui-sdk 的默认 token（--ui-*），没有自定义调色板。
 */
export const solidButton =
  'h-8 border-foreground bg-foreground px-3 text-xs font-medium text-background transition-colors hover:bg-foreground/85'

export const ghostButton =
  'h-8 border-input bg-transparent px-3 text-xs text-foreground transition-colors hover:bg-muted'
