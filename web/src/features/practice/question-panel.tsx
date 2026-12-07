import { StarIcon } from 'lucide-react'
import type { Ref } from 'react'
import type { AnswerValue, PracticeBrief } from '../../api/client'
import { Button } from '../../components/ui/button'
import { cn } from '../../lib/utils'
import { TYPE_LABEL } from '../../lib/format'
import {
  TYPE_HINT,
  ghostSmClass,
  optionsOf,
  pad2,
  solidClass,
} from './shared'

type QuestionPanelProps = {
  question: PracticeBrief
  index: number
  total: number
  picked: AnswerValue
  starred: boolean
  onPick: (key: string) => void
  onToggleStar: () => void
  onBlankChange: (value: string) => void
  onPrev: () => void
  onNext: () => void
  panelRef: Ref<HTMLElement>
}

/** 右侧题目面板：题头（序号/题型/收藏）+ 题干与作答区 + 上一题/下一题 */
export function QuestionPanel({
  question,
  index,
  total,
  picked,
  starred,
  onPick,
  onToggleStar,
  onBlankChange,
  onPrev,
  onNext,
  panelRef,
}: QuestionPanelProps) {
  const isBlank = question.type === 'blank'
  const options = optionsOf(question)
  const blankValue = typeof picked[0] === 'string' ? picked[0] : ''
  const last = index === total - 1

  return (
    <section
      ref={panelRef}
      aria-live="polite"
      className="flex min-h-[460px] scroll-mt-[74px] flex-col rounded-[6px] border border-border bg-card shadow-[var(--pb-shadow-2)]"
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-4 sm:px-6">
        <span className="flex-none font-mono text-[13px] tracking-[.08em] whitespace-nowrap text-muted-foreground">
          第 {pad2(index + 1)} 题 / 共 {total}
        </span>
        <span className="inline-flex h-[22px] shrink-0 items-center rounded-[3px] border border-border px-2 font-mono text-[10px] tracking-[.08em] text-muted-foreground">
          {TYPE_LABEL[question.type]}
        </span>
        <span className="ml-auto" />
        <button
          type="button"
          aria-pressed={starred}
          onClick={onToggleStar}
          className={cn(
            'inline-flex h-9 items-center gap-1.5 rounded-[3px] border px-3 font-mono text-[11px] tracking-[.08em] whitespace-nowrap transition-colors',
            starred
              ? 'border-brand/45 bg-brand/10 text-brand'
              : 'border-border text-muted-foreground hover:border-border-strong hover:text-foreground',
          )}
        >
          <StarIcon
            className="size-3.5"
            fill={starred ? 'currentColor' : 'none'}
          />
          {starred ? '已收藏' : '收藏'}
        </button>
      </div>

      <div className="flex-1 px-4 py-6 sm:px-6">
        <p className="font-heading text-[clamp(1.0625rem,0.95rem+0.4vw,1.25rem)] leading-[1.75] tracking-[.02em] text-foreground">
          {question.stem}
        </p>
        <p className="mt-1.5 font-mono text-xs tracking-[.08em] text-faint">
          {TYPE_HINT[question.type]}
        </p>

        {isBlank ? (
          <label className="mt-5 flex items-center gap-3">
            <input
              type="text"
              value={blankValue}
              onChange={(event) => onBlankChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  onNext()
                }
              }}
              placeholder="在这里填写答案"
              autoComplete="off"
              className="h-12 min-w-0 flex-1 rounded-[3px] border border-border bg-card px-3 text-base text-foreground outline-none transition-colors placeholder:text-faint hover:border-border-strong focus:border-brand"
            />
            <span className="font-mono text-[10px] tracking-[.08em] whitespace-nowrap text-faint">
              {blankValue ? '已作答' : '未作答'}
            </span>
          </label>
        ) : (
          <div
            role={question.type === 'multiple' ? 'group' : 'radiogroup'}
            aria-label="选项"
            className="mt-6 grid grid-cols-1 gap-2.5 min-[720px]:grid-cols-2"
          >
            {options.map((option) => {
              const checked =
                question.type === 'judge'
                  ? picked[0] === (option.key === 'T')
                  : picked.some((value) => value === option.key)

              return (
                <button
                  key={option.key}
                  type="button"
                  role={question.type === 'multiple' ? 'checkbox' : 'radio'}
                  aria-checked={checked}
                  onClick={() => onPick(option.key)}
                  className={cn(
                    'grid grid-cols-[28px_minmax(0,1fr)] items-start gap-3 rounded-[6px] border bg-background px-4 py-3.5 text-left text-sm leading-relaxed text-foreground-soft transition-[background-color,border-color,transform] duration-150',
                    checked
                      ? 'border-foreground bg-card text-foreground shadow-[inset_0_0_0_1px_var(--foreground)]'
                      : 'border-border hover:-translate-y-px hover:border-border-strong hover:bg-card',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-7 place-items-center rounded-full border font-mono text-xs transition-colors',
                      checked
                        ? 'border-foreground bg-foreground text-card'
                        : 'border-border-strong text-muted-foreground',
                    )}
                  >
                    {option.key}
                  </span>
                  <span className="min-w-0">{option.text}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-border bg-muted/30 px-4 py-4 sm:px-6">
        <Button
          variant="ghost"
          className={ghostSmClass}
          onClick={onPrev}
          disabled={index === 0}
        >
          上一题
        </Button>
        <span className="mx-auto hidden font-mono text-[10px] tracking-[.14em] text-faint min-[860px]:inline">
          {isBlank ? '← → 切题 · Enter 下一题' : '← → 切题 · 1-9 选项'}
        </span>
        <Button className={solidClass} onClick={onNext}>
          {last ? '完成并交卷' : '下一题'}
        </Button>
      </div>
    </section>
  )
}
