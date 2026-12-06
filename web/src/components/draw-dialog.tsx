import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Slider, SliderValue } from '@/components/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { XIcon } from 'lucide-react'
import { useState } from 'react'
import type { Bank } from '../api/client'
import { postApiPracticesPrepare } from '../api/client'
import { unwrap } from '../api/helpers'
import { typeParts } from '../lib/format'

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

type Result = { status: 'idle' } | { status: 'pending' } | { status: 'done'; total: number } | { status: 'error'; message: string }

// 对齐原型 .chip：胶囊 + 透明底 + 发丝线，hover 加深线，选中墨底纸字
const chipClass =
  'h-9 rounded-full border border-border bg-transparent px-3.5 text-xs text-foreground transition-colors data-checked:border-foreground data-checked:bg-foreground data-checked:text-background data-pressed:border-foreground data-pressed:bg-foreground data-pressed:text-background'

const fieldLabelClass = 'mb-2.5 block font-mono text-xs tracking-[.16em] text-muted-foreground'

/** 抽题弹窗：参数交给 POST /api/practices/prepare 去算，前端不重复实现筛题逻辑 */
export function DrawDialog({ bank }: { bank: Bank }) {
  const parts = typeParts(bank.typeCounts)
  const [types, setTypes] = useState<string[]>(() => parts.map((part) => part.type))
  const [scope, setScope] = useState<Scope>('all')
  const [count, setCount] = useState('10')
  const [result, setResult] = useState<Result>({ status: 'idle' })

  const pending = result.status === 'pending'
  const countNum = count === 'all' ? bank.questionCount : Number(count)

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
      <DialogTrigger render={<Button />}>抽题</DialogTrigger>
      <DialogPopup className="rounded-xl [box-shadow:var(--pb-shadow-3)]" showCloseButton={false}>
        <DialogHeader className="flex-row items-start justify-between border-b border-border pb-4">
          <div className="flex flex-col gap-0.5">
            <DialogTitle className="font-heading text-lg font-semibold tracking-wide">抽题练习</DialogTitle>
            <DialogDescription className="font-mono text-xs text-muted-foreground">
              {bank.name} · 共 {bank.questionCount} 题
            </DialogDescription>
          </div>
          <DialogClose render={<Button variant="ghost" size="icon" aria-label="关闭" />}>
            <XIcon />
          </DialogClose>
        </DialogHeader>

        <div className="space-y-5 px-6 py-5">
          <div>
            <span className={fieldLabelClass}>题型</span>
            <ToggleGroup multiple value={types} onValueChange={setTypes} className="flex flex-wrap gap-2">
              {parts.map((part) => (
                <ToggleGroupItem key={part.type} value={part.type} className={chipClass}>
                  {part.label}
                  <span className="font-mono text-[11px] opacity-60">{part.count}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div>
            <span className={fieldLabelClass}>范围</span>
            <ToggleGroup
              value={[scope]}
              onValueChange={(next) => setScope((next[0] ?? 'all') as Scope)}
              className="flex flex-wrap gap-2"
            >
              {SCOPES.map((item) => (
                <ToggleGroupItem key={item.value} value={item.value} className={chipClass}>
                  {item.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div>
            <span className={fieldLabelClass}>题量</span>
            <ToggleGroup
              value={[count]}
              onValueChange={(next) => setCount(next[0] ?? '10')}
              className="flex flex-wrap gap-2"
            >
              {COUNTS.map((item) => (
                <ToggleGroupItem key={item.value} value={item.value} className={chipClass}>
                  {item.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <div className="mt-4 flex items-center gap-4">
              <Slider
                value={[Math.min(countNum, bank.questionCount)]}
                onValueChange={(next) => {
                  const value = Array.isArray(next) ? next[0] : next
                  setCount(String(Math.max(1, Math.round(value ?? 1))))
                }}
                min={1}
                max={Math.max(1, bank.questionCount)}
                getAriaLabel={() => '抽取题量'}
                className="flex-1"
              >
                <SliderValue className="font-mono text-xs tabular-nums text-muted-foreground" />
              </Slider>
            </div>
          </div>

          {result.status === 'done' ? (
            <p className="rounded-md border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
              已组卷 {result.total} 题。答题页还没做，这次组卷结果不落库。
            </p>
          ) : (
            <p className="font-mono text-[11px] text-muted-foreground">
              候选 {bank.questionCount} 题 · 将随机抽取 {countNum} 题
            </p>
          )}
          {result.status === 'error' ? (
            <p className="text-xs text-destructive">{result.message}</p>
          ) : null}
        </div>

        <DialogFooter>
          <span className="font-mono text-[11px] text-muted-foreground">随机打乱顺序</span>
          <DialogClose render={<Button variant="ghost" />}>取消</DialogClose>
          <Button
            className="bg-brand text-brand-foreground hover:bg-brand/90"
            disabled={!types.length || pending}
            loading={pending}
            onClick={submit}
          >
            开始练习
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  )
}
