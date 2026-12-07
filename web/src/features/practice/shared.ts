/**
 * 练习页（/practice）共用常量与小工具，样式对齐 design/practice.html。
 * 题目类型用服务端的 single / multiple / judge / blank（原型里的 text 已并入 blank）。
 */
import type { Option } from '../../api/client'
import type { QuestionType } from '../../lib/format'

export const PRACTICE_TYPE_ORDER: QuestionType[] = [
  'single',
  'multiple',
  'judge',
  'blank',
]

export const TYPE_HINT: Record<QuestionType, string> = {
  single: '单选 · 选择 1 项',
  multiple: '多选 · 可选多项，全部选对才得分',
  judge: '判断 · 正确或错误',
  blank: '填空 · 在下方输入答案，忽略大小写与空格',
}

/** 判断题服务端不存 options，答题时合成 正确 / 错误 两项（key 仍用 T / F） */
export const JUDGE_OPTIONS: Option[] = [
  { key: 'T', text: '正确' },
  { key: 'F', text: '错误' },
]

export function optionsOf(question: {
  type: QuestionType
  options: Option[]
}): Option[] {
  return question.type === 'judge' ? JUDGE_OPTIONS : question.options
}

/** 序号补零（原型 PBUI.pad2） */
export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** 原型 .btn.btn-ghost.btn-sm：36px 透明底发丝线，hover 线加深 + 抬起底色 */
export const ghostSmClass =
  'h-9 sm:h-9 px-3.5 text-xs! tracking-[.04em] border-input! bg-transparent! hover:bg-card! hover:border-foreground!'

/** 原型 .btn.btn-line.btn-block：烧橙描边，hover 实心 */
export const lineClass =
  'h-11 sm:h-11 text-xs! tracking-[.04em] border-brand/55! bg-transparent! text-brand hover:bg-brand! hover:border-brand! hover:text-brand-foreground!'

/** 原型 .btn.btn-solid：墨底纸字，hover 变烧橙 */
export const solidClass =
  'h-11 sm:h-11 px-4.5 text-xs! tracking-[.04em] bg-foreground text-card border-transparent! hover:bg-brand! hover:text-brand-foreground! inset-shadow-none! shadow-none!'

/** 原型 .btn.btn-solid.btn-sm：36px 版，顶栏「重新刷题」用 */
export const solidSmClass =
  'h-9 sm:h-9 px-3.5 text-xs! tracking-[.04em] bg-foreground text-card border-transparent! hover:bg-brand! hover:text-brand-foreground! inset-shadow-none! shadow-none!'
