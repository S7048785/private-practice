/**
 * 题库页（/questions）各区块共用的样式常量，全部对齐 design/ 原型的
 * components.css 对应类名（注释里标了出处），别处不要复用。
 */
import type { QuestionType } from '../../lib/format'

/** 查看所选弹窗的分组顺序（原型 question.js 的 TYPE_ORDER，补上填空） */
export const TYPE_ORDER: QuestionType[] = ['single', 'multiple', 'judge', 'blank']

/** 原型 .chip：36px 胶囊、透明底 + 发丝线，选中墨底纸字（data-pressed 稳赢 hover） */
export const chipClass =
  'h-9 sm:h-9 rounded-full border border-border bg-transparent px-3.5 font-normal text-xs sm:text-xs text-foreground-soft transition-colors not-data-pressed:hover:border-border-strong not-data-pressed:hover:text-foreground data-pressed:border-foreground! data-pressed:bg-foreground! data-pressed:text-card!'

/** 原型 .chip.chip--xs：30px 高的小号变体（仅看收藏开关） */
export const chipXsClass =
  'h-[30px] rounded-full border border-border bg-transparent px-2.5 font-normal text-xs text-foreground-soft transition-colors not-data-pressed:hover:border-border-strong not-data-pressed:hover:text-foreground data-pressed:border-foreground! data-pressed:bg-foreground! data-pressed:text-card!'

/** 原型 .field-label：mono 小字 + 宽字距 */
export const fieldLabelClass =
  'mb-1.5 block font-mono text-[11px] tracking-[.16em] text-muted-foreground'

/** 原型 .btn-ghost.btn-sm：36px 透明底发丝线按钮，hover 边框变墨 + 底色 paper-raise */
export const ghostSmClass =
  'h-9 sm:h-9 px-3.5 text-xs! tracking-[.04em] border-input! bg-transparent! hover:bg-card! hover:border-foreground!'

/** 原型 .btn-quiet：无框纯文字按钮 */
export const quietSmClass =
  'h-9 sm:h-9 px-2.5 text-xs! border-transparent! bg-transparent! text-foreground-soft shadow-none! inset-shadow-none! hover:bg-transparent! hover:text-foreground'

/** 原型 .btn-accent：烧橙实底，hover 深化 */
export const accentClass =
  'h-9 sm:h-9 px-3.5 text-xs! tracking-[.04em] bg-brand border-none text-brand-foreground hover:bg-brand-ink inset-shadow-none! shadow-none!'

/** 原型 .btn-danger：安静的红（ghost 基础上换红字红线） */
export const dangerSmClass =
  'h-9 sm:h-9 px-3.5 text-xs! tracking-[.04em] border-destructive/38! bg-transparent! text-destructive hover:bg-destructive/10! hover:border-destructive! hover:text-destructive'

/** 原型 .tag：22px 发丝线小标签（题库名用） */
export const tagClass =
  'inline-flex h-[22px] shrink-0 items-center rounded-[2px] border border-border px-1.75 font-mono text-[11px] tracking-wider text-muted-foreground'

/** 原型 .tag--ok：题表名绿色标签 */
export const tagOkClass =
  'inline-flex h-[22px] shrink-0 items-center rounded-[2px] border border-success/35 px-1.75 font-mono text-[11px] tracking-wider text-success'

/** 序号补零（原型 PBUI.pad2） */
export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}
