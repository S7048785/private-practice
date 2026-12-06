import { Link } from '@tanstack/react-router'

/** 占位页：其它页面还没做，先让工作台上的链接都有落点 */
export function Placeholder({ title, note }: { title: string; note?: string }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-3 px-6">
      <Link
        to="/"
        className="w-fit font-mono text-[11px] text-muted-foreground transition-colors hover:text-brand"
      >
        ← 回工作台
      </Link>
      <h1 className="font-heading text-xl font-semibold tracking-wide text-foreground">{title}</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {note ?? '这一页还没做，先把工作台的数据链路跑通。'}
      </p>
    </div>
  )
}
