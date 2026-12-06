import type { ReactNode } from 'react'

/** 空状态：虚线框 + 一句解释 + 一个出口（对应原型 .empty--compact） */
export function EmptyState({
  title,
  desc,
  action,
}: {
  title: string
  desc: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-ui border border-dashed border-line-strong px-4 py-5 text-center">
      <strong className="block font-display text-sm font-semibold text-ink">{title}</strong>
      <p className="mx-auto mt-1 max-w-[32em] text-xs leading-relaxed text-muted-foreground">{desc}</p>
      {action ? <div className="mt-3 flex justify-center">{action}</div> : null}
    </div>
  )
}
