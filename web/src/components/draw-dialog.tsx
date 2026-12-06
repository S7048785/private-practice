import { Button } from '@ui-sdk/react/button'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@ui-sdk/react/dialog'
import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle'
import { useState } from 'react'
import type { Bank } from '../api/client'
import { postApiPracticesPrepare } from '../api/client'
import { unwrap } from '../api/helpers'
import { typeParts } from '../lib/format'
import { ghostButton, solidButton } from './button-styles'

type Scope = 'all' | 'starred' | 'unpracticed'

const SCOPES: { value: Scope; label: string }[] = [
  { value: 'all', label: '全部题目' },
  { value: 'starred', label: '仅收藏' },
  { value: 'unpracticed', label: '仅未练习过' },
]

const COUNTS: { value: string; label: string }[] = [
  { value: '5', label: '5 道' },
  { value: '10', label: '10 道' },
  { value: '20', label: '20 道' },
  { value: 'all', label: '全部' },
]

const chip =
  'h-8 border-border bg-transparent px-3 text-xs text-muted-foreground transition-colors hover:border-input hover:text-foreground data-pressed:border-foreground data-pressed:bg-foreground data-pressed:text-background'

type Result = { status: 'idle' } | { status: 'pending' } | { status: 'done'; total: number } | { status: 'error'; message: string }

/** 抽题弹窗：参数交给 POST /api/practices/prepare 去算，前端不重复实现筛题逻辑 */
export function DrawDialog({ bank }: { bank: Bank }) {
  const parts = typeParts(bank.typeCounts)
  const [types, setTypes] = useState<string[]>(() => parts.map((part) => part.type))
  const [scope, setScope] = useState<Scope>('all')
  const [count, setCount] = useState('10')
  const [result, setResult] = useState<Result>({ status: 'idle' })

  const pending = result.status === 'pending'

  async function submit() {
    if (!types.length || pending) return
    setResult({ status: 'pending' })

    const size = count === 'all' ? Math.min(bank.questionCount, 100) : Number(count)

    try {
      const prepared = unwrap(
        await postApiPracticesPrepare({
          body: {
            bankId: bank.id,
            types: types.join(','),
            scope,
            count: size,
            name: `${bank.name} · 随机抽题`,
          },
        }),
      )
      setResult({ status: 'done', total: prepared.total })
    } catch (error) {
      setResult({
        status: 'error',
        message: error instanceof Error ? error.message : '组卷失败，请稍后再试',
      })
    }
  }

  return (
    <Dialog>
      <DialogTrigger className={solidButton}>抽题</DialogTrigger>
      <DialogBackdrop />
      <DialogContent className="border border-border bg-background p-5 shadow-[0_28px_64px_-20px_rgba(0,0,0,.35)]">
        <div>
          <DialogTitle className="text-base font-semibold">抽题练习</DialogTitle>
          <DialogDescription className="mt-1 font-mono text-xs text-muted-foreground">
            {bank.name} · 共 {bank.questionCount} 题
          </DialogDescription>
        </div>

        <div className="space-y-4">
          <div>
            <span className="mb-2 block font-mono text-[11px] tracking-[.14em] text-muted-foreground">
              题型
            </span>
            <ToggleGroup multiple value={types} onValueChange={setTypes} className="flex flex-wrap gap-2">
              {parts.map((part) => (
                <Toggle key={part.type} value={part.type} className={chip}>
                  {part.label}
                  <span className="font-mono text-[11px] opacity-60">{part.count}</span>
                </Toggle>
              ))}
            </ToggleGroup>
          </div>

          <div>
            <span className="mb-2 block font-mono text-[11px] tracking-[.14em] text-muted-foreground">
              范围
            </span>
            <ToggleGroup
              value={[scope]}
              onValueChange={(next) => setScope((next[0] ?? 'all') as Scope)}
              className="flex flex-wrap gap-2"
            >
              {SCOPES.map((item) => (
                <Toggle key={item.value} value={item.value} className={chip}>
                  {item.label}
                </Toggle>
              ))}
            </ToggleGroup>
          </div>

          <div>
            <span className="mb-2 block font-mono text-[11px] tracking-[.14em] text-muted-foreground">
              题量
            </span>
            <ToggleGroup
              value={[count]}
              onValueChange={(next) => setCount(next[0] ?? '10')}
              className="flex flex-wrap gap-2"
            >
              {COUNTS.map((item) => (
                <Toggle key={item.value} value={item.value} className={chip}>
                  {item.label}
                </Toggle>
              ))}
            </ToggleGroup>
          </div>
        </div>

        {result.status === 'done' ? (
          <p className="border border-border bg-muted px-3 py-2 text-xs text-foreground">
            已组卷 {result.total} 题。答题页还没做，这次组卷结果不落库。
          </p>
        ) : null}
        {result.status === 'error' ? (
          <p className="text-xs text-destructive">{result.message}</p>
        ) : null}

        <div className="flex items-center justify-end gap-2">
          <DialogClose className={ghostButton}>关闭</DialogClose>
          <Button
            className={solidButton}
            disabled={!types.length || pending}
            onClick={submit}
          >
            {pending ? '组卷中…' : '开始练习'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
