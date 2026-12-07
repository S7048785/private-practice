import type { AnswerValue, PracticeBrief } from '../../api/client'
import { Button } from '../../components/ui/button'
import { cn } from '../../lib/utils'
import { TYPE_LABEL } from '../../lib/format'
import { PRACTICE_TYPE_ORDER, lineClass, pad2 } from './shared'

type AnswerSheetProps = {
  items: PracticeBrief[]
  answers: Record<string, AnswerValue>
  index: number
  onJump: (index: number) => void
  onSubmit: () => void
}

function isAnswered(answer: AnswerValue | undefined): boolean {
  return Boolean(answer && answer.length > 0)
}

function cellClass(answered: boolean, current: boolean): string {
  const base =
    'grid aspect-square place-items-center rounded-[2px] border font-mono text-xs tabular-nums transition-[background-color,color,border-color,transform] duration-150'

  if (current && answered) {
    return cn(base, 'border-brand bg-brand text-brand-foreground')
  }
  if (current) {
    return cn(
      base,
      'border-brand bg-background text-foreground-soft shadow-[0_0_0_1px_var(--brand)]',
    )
  }
  if (answered) {
    return cn(base, 'border-foreground bg-foreground text-card')
  }
  return cn(
    base,
    'border-border bg-background text-foreground-soft hover:-translate-y-px hover:border-border-strong',
  )
}

/** 左侧答题卡：按题型分层，格子里只标已答 / 当前，交卷在卡底 */
export function AnswerSheet({
  items,
  answers,
  index,
  onJump,
  onSubmit,
}: AnswerSheetProps) {
  const done = items.filter((item) => isAnswered(answers[item.id])).length

  const groups = PRACTICE_TYPE_ORDER.map((type) => ({
    type,
    entries: items
      .map((question, i) => ({ question, i }))
      .filter((entry) => entry.question.type === type),
  })).filter((group) => group.entries.length > 0)

  return (
    <aside
      aria-label="题号列表"
      className="rounded-[6px] border border-border bg-card p-4 min-[960px]:sticky min-[960px]:top-[84px]"
    >
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-mono text-[11px] font-normal tracking-[.18em] text-muted-foreground uppercase">
          Answer sheet
        </h2>
        <div className="flex gap-2.5 font-mono text-[10px] tracking-[.06em] text-faint">
          <span className="inline-flex items-center gap-1">
            <i className="size-1.5 rounded-full bg-foreground" />
            已答
          </span>
          <span className="inline-flex items-center gap-1">
            <i className="size-1.5 rounded-full border border-border-strong" />
            未答
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-[13px]">
        {groups.map((group) => (
          <div key={group.type}>
            <div className="mb-1.5 flex items-baseline justify-between font-mono text-[10px] tracking-[.1em] text-muted-foreground">
              <span>{TYPE_LABEL[group.type]}</span>
              <span className="tabular-nums text-faint">
                {group.entries.length}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {group.entries.map((entry) => {
                const answered = isAnswered(answers[entry.question.id])
                const current = entry.i === index
                return (
                  <button
                    key={entry.question.id}
                    type="button"
                    aria-label={`第 ${entry.i + 1} 题，${answered ? '已答' : '未答'}`}
                    aria-current={current ? 'true' : undefined}
                    className={cellClass(answered, current)}
                    onClick={() => onJump(entry.i)}
                  >
                    {pad2(entry.i + 1)}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex justify-between border-t border-dashed border-border pt-3 font-mono text-[11px] text-muted-foreground">
        <span>
          已答 <b className="font-medium text-foreground">{done}</b>
        </span>
        <span>
          未答{' '}
          <b className="font-medium text-foreground">{items.length - done}</b>
        </span>
      </div>

      <Button
        variant="outline"
        className={cn('mt-[18px] w-full', lineClass)}
        onClick={onSubmit}
      >
        交卷
      </Button>
    </aside>
  )
}
