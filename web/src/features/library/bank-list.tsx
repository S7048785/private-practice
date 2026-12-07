import { Link } from '@tanstack/react-router'
import type { Bank } from '../../api/client'
import { Button } from '../../components/ui/button'
import { typeParts } from '../../lib/format'
import { dangerXsClass, ghostXsClass, rowClass } from './shared'

/** 题库列表：名称/描述/题量/题型分布 + 查看题目 / 删除 */
export function BankList({
  banks,
  onDelete,
}: {
  banks: Bank[]
  onDelete: (bank: Bank) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      {banks.map((bank) => {
        const parts = typeParts(bank.typeCounts)
        const locked = bank.questionCount > 0

        return (
          <article key={bank.id} className={rowClass}>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <Link
                  to="/questions"
                  search={{ bank: bank.id }}
                  className="truncate font-heading text-base font-semibold tracking-wide text-foreground transition-colors hover:text-brand"
                >
                  {bank.name}
                </Link>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {bank.questionCount} 题
                </span>
              </div>

              <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                {bank.desc ?? '—'}
              </p>

              <div className="mt-1.5 flex flex-wrap gap-x-2 font-mono text-[11px] text-faint">
                {parts.length ? (
                  parts.map((part, index) => (
                    <span key={part.type} className="flex items-center gap-2">
                      {index ? <span className="text-border-strong">·</span> : null}
                      <span>
                        {part.label} {part.count}
                      </span>
                    </span>
                  ))
                ) : (
                  <span>还没有题目</span>
                )}
              </div>
            </div>

            <div className="flex gap-1.5 sm:justify-end">
              <Button
                variant="ghost"
                className={ghostXsClass}
                render={<Link to="/questions" search={{ bank: bank.id }} />}
              >
                查看题目
              </Button>
              <Button
                variant="ghost"
                className={dangerXsClass}
                disabled={locked}
                title={locked ? '题库里还有题目，先把题目清空再删库' : '删除题库'}
                onClick={() => onDelete(bank)}
              >
                删除
              </Button>
            </div>
          </article>
        )
      })}
    </div>
  )
}
