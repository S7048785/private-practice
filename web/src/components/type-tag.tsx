import { TYPE_LABEL, type QuestionType } from '../lib/format'

/** 题型标签（对应原型 .tag）；多选强调成烧橙，其余走弱化色 */
export function TypeTag({ type }: { type: QuestionType }) {
  return (
    <span
      data-type={type}
      className="inline-flex h-[22px] shrink-0 items-center rounded-[2px] border border-line px-1.5 font-mono text-[11px] tracking-wider text-muted-foreground data-[type=multiple]:border-accent/40 data-[type=multiple]:text-accent"
    >
      {TYPE_LABEL[type]}
    </span>
  )
}
