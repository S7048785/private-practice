import type { ReactNode } from 'react'

/** 区块头：小标题 + 计数 + 右侧动作，发丝线收口（对应原型 .wb-head） */
export function SectionHead({
  id,
  title,
  count,
  action,
  hint,
}: {
  id?: string
  title: string
  count?: number
  action?: ReactNode
  hint?: string
}) {
  return (
    <div className="mb-2.5 flex items-baseline gap-2 border-b border-line pb-2">
      <h2
        id={id}
        className="flex items-baseline gap-1.5 font-display text-sm font-semibold tracking-[.08em] text-ink"
      >
        {title}
        {count !== undefined ? (
          <span className="font-mono text-[11px] font-normal tabular-nums text-accent">
            {count}
          </span>
        ) : null}
      </h2>
      {action ? <div className="ml-auto">{action}</div> : null}
      {hint ? (
        <span className="ml-auto font-mono text-[11px] tracking-wide text-faint">{hint}</span>
      ) : null}
    </div>
  )
}
