/**
 * 题库 / 题表管理页共用样式。对齐原型的纸本按钮规格，
 * 与首页的 ghost/solid 类同源但刻意独立（首页注释要求别处不要复用）。
 */

export const navLinkClass =
  'font-mono text-xs tracking-wide text-muted-foreground transition-colors hover:text-foreground'

export const navLinkActiveClass =
  'font-mono text-xs tracking-wide text-foreground'

/** 原型 .btn.btn-ghost.btn-sm：36px 透明底发丝线 */
export const ghostSmClass =
  'h-9 sm:h-9 px-3.5 text-xs! tracking-[.04em] border-input! bg-transparent! hover:bg-card! hover:border-foreground!'

/** 原型 .btn.btn-ghost.btn-xs：32px 小号 */
export const ghostXsClass =
  'h-8 sm:h-8 px-[11px] text-[12px]! tracking-[.04em] border-input! bg-transparent! hover:bg-card! hover:border-foreground!'

/** 原型 .btn.btn-solid.btn-sm：36px 墨底纸字，hover 烧橙 */
export const solidSmClass =
  'h-9 sm:h-9 px-3.5 text-xs! tracking-[.04em] bg-foreground text-card border-transparent! hover:bg-brand! hover:text-brand-foreground! inset-shadow-none! shadow-none!'

/** 原型 .btn-danger.btn-xs：安静的红；禁用时退回中性色，让「有题不可删」一眼可见 */
export const dangerXsClass =
  'h-8 sm:h-8 px-[11px] text-[12px]! tracking-[.04em] border-destructive/38! bg-transparent! text-destructive hover:bg-destructive/10! hover:border-destructive! hover:text-destructive disabled:border-border! disabled:text-muted-foreground! disabled:opacity-50'

/** 列表行：发丝线卡片，与首页题库行同一套视觉 */
export const rowClass =
  'grid grid-cols-1 items-center gap-3 rounded-md border border-border bg-card px-4 py-3 transition-[border-color,box-shadow] hover:border-border-strong hover:[box-shadow:var(--pb-shadow-2)] sm:grid-cols-[minmax(0,1fr)_auto]'
