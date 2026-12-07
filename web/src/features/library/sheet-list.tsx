import { Link } from '@tanstack/react-router'
import type { SheetSummary } from '../../api/client'
import { Button } from '../../components/ui/button'
import { relTime } from '../../lib/format'
import { dangerXsClass, ghostXsClass, rowClass } from './shared'

/** 题表列表：名称/描述/题量/创建时间 + 查看题目 / 删除 */
export function SheetList({
  sheets,
  onDelete,
}: {
  sheets: SheetSummary[]
  onDelete: (sheet: SheetSummary) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      {sheets.map((sheet) => (
        <article key={sheet.id} className={rowClass}>
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <Link
                to="/questions"
                search={{ sheet: sheet.id }}
                className="truncate font-heading text-base font-semibold tracking-wide text-foreground transition-colors hover:text-brand"
              >
                {sheet.name}
              </Link>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {sheet.questionCount} 题
              </span>
              <span className="font-mono text-[11px] text-faint">
                · 创建于 {relTime(sheet.createdAt)}
              </span>
            </div>

            <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
              {sheet.desc ?? '—'}
            </p>
          </div>

          <div className="flex gap-1.5 sm:justify-end">
            <Button
              variant="ghost"
              className={ghostXsClass}
              render={<Link to="/questions" search={{ sheet: sheet.id }} />}
            >
              查看题目
            </Button>
            <Button
              variant="ghost"
              className={dangerXsClass}
              onClick={() => onDelete(sheet)}
            >
              删除
            </Button>
          </div>
        </article>
      ))}
    </div>
  )
}
