import { useState } from 'react'
import { PlusIcon } from 'lucide-react'
import { ToggleGroup, ToggleGroupItem } from '../../components/ui/toggle-group'
import { Button } from '../../components/ui/button'
import { TYPE_LABEL, type QuestionType } from '../../lib/format'
import { chipClass, fieldLabelClass, quietSmClass } from '../questions/shared'
import type { PendingQuestion } from './parse'

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

type ManualOption = { key: string; text: string }

type ManualState = {
  type: QuestionType
  stem: string
  analysis: string
  /** 选择题的选项（判断题固定 正确/错误 两项、填空题为空） */
  options: ManualOption[]
  /** 以选项键表达的正确答案（判断题为 T/F，提交时转布尔；填空题存答案文本） */
  answerKeys: Set<string>
  /** 填空题的参考答案 */
  textAnswer: string
}

function initialState(type: QuestionType): ManualState {
  return {
    type,
    stem: '',
    analysis: '',
    options:
      type === 'judge'
        ? [
            { key: 'T', text: '正确' },
            { key: 'F', text: '错误' },
          ]
        : LETTERS.slice(0, 4).map((key) => ({ key, text: '' })),
    answerKeys: new Set(),
    textAnswer: '',
  }
}

export interface ManualFormProps {
  pendingCount: number
  onAdd: (question: PendingQuestion) => void
}

/**
 * 手动录入单题（原型 #pane-manual）。填一张加一题进待导入，
 * 校验口径与服务端 normalizeQuestion 对齐。
 */
export function ManualForm({ pendingCount, onAdd }: ManualFormProps) {
  const [manual, setManual] = useState<ManualState>(() => initialState('single'))
  const [problems, setProblems] = useState<string[]>([])

  const isText = manual.type === 'blank'
  const isJudge = manual.type === 'judge'

  /** 选项键保持连续：A B C D E F（原型 rekey） */
  const rekey = (options: ManualOption[]): ManualOption[] =>
    options.map((option, index) => ({ key: LETTERS[index]!, text: option.text }))

  const setType = (next: QuestionType) => {
    if (next === manual.type) return
    setManual((prev) => {
      const oldKeys = prev.options.map((option) => option.key)
      const answerIndexes = [...prev.answerKeys]
        .map((key) => oldKeys.indexOf(key))
        .filter((index) => index > -1)

      if (next === 'blank') {
        // 切到填空：选项没意义，参考答案置空重填
        return { ...prev, type: next, options: [], answerKeys: new Set(), textAnswer: '' }
      }

      if (next === 'judge') {
        // 原答案落在第 2 个选项（B）上视为「错误」，否则「正确」
        const firstKey = answerIndexes.length ? oldKeys[answerIndexes[0]!] : null
        return {
          ...prev,
          type: next,
          options: [
            { key: 'T', text: '正确' },
            { key: 'F', text: '错误' },
          ],
          answerKeys: new Set([firstKey === 'B' ? 'F' : 'T']),
        }
      }

      // 切回选择题：没有选项（从填空/判断过来）先补四个空位
      const options = prev.options.length
        ? rekey(prev.options)
        : ['A', 'B', 'C', 'D'].map((key) => ({ key, text: '' }))
      const answerKeys = new Set(
        answerIndexes
          .map((index) => LETTERS[index]!)
          .filter(Boolean)
          .slice(0, next === 'single' ? 1 : 6),
      )
      return { ...prev, type: next, options, answerKeys }
    })
  }

  const toggleMark = (key: string) => {
    setManual((prev) => {
      if (prev.type === 'multiple') {
        const answerKeys = new Set(prev.answerKeys)
        if (answerKeys.has(key)) answerKeys.delete(key)
        else answerKeys.add(key)
        return { ...prev, answerKeys }
      }
      // 单选 / 判断：点亮一个即替换
      return { ...prev, answerKeys: new Set([key]) }
    })
  }

  const addOption = () => {
    setManual((prev) => {
      if (prev.type === 'judge' || prev.type === 'blank' || prev.options.length >= LETTERS.length) return prev
      const key = LETTERS[prev.options.length]!
      return { ...prev, options: [...prev.options, { key, text: '' }] }
    })
  }

  const removeOption = (key: string) => {
    setManual((prev) => {
      if (prev.type === 'judge' || prev.type === 'blank' || prev.options.length <= 2) return prev
      const index = prev.options.findIndex((option) => option.key === key)
      if (index < 0) return prev

      const oldKeys = prev.options.map((option) => option.key)
      // 正确答案按位置迁移：删除位之后的索引左移一位（原型 removeOption）
      const keptIndexes = [...prev.answerKeys]
        .map((answer) => oldKeys.indexOf(answer))
        .filter((i) => i > -1 && i !== index)
        .map((i) => (i > index ? i - 1 : i))

      const options = rekey(prev.options.filter((_, i) => i !== index))
      return {
        ...prev,
        options,
        answerKeys: new Set(keptIndexes.map((i) => LETTERS[i]!).filter(Boolean)),
      }
    })
  }

  const resetForm = () => {
    setManual(initialState(manual.type))
    setProblems([])
  }

  const add = () => {
    const stem = manual.stem.trim()
    const analysis = manual.analysis.trim()
    const textAnswer = manual.textAnswer.trim()
    const list: string[] = []

    if (!stem) list.push('题干不能为空')
    if (isText) {
      if (!textAnswer) list.push('填空题的参考答案不能为空')
    } else {
      const blankOption = manual.options.find((option) => !option.text.trim())
      if (blankOption) list.push(`选项 ${blankOption.key} 的内容为空`)
      if (manual.options.length < 2) list.push('选择题至少要有两个选项')
      if (!manual.answerKeys.size) list.push('至少要选一个正确答案')
      // 与服务端对齐：单选恰好 1 个、多选至少 2 个
      if (manual.type === 'single' && manual.answerKeys.size > 1) {
        list.push('单选题只能有一个正确答案')
      }
      if (manual.type === 'multiple' && manual.answerKeys.size < 2) {
        list.push('多选题至少要有两个正确答案')
      }
    }
    if (list.length) {
      setProblems(list)
      return
    }

    onAdd({
      type: manual.type,
      stem,
      analysis,
      options: isText
        ? []
        : manual.options.map((option) => ({ key: option.key, text: option.text.trim() })),
      answerKeys: isText ? [textAnswer] : manual.options.map((option) => option.key).filter((key) => manual.answerKeys.has(key)),
    })
    resetForm()
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <span className={fieldLabelClass}>题型</span>
        <ToggleGroup
          value={[manual.type]}
          onValueChange={(next) => {
            const value = next[0]
            if (typeof value === 'string') setType(value as QuestionType)
          }}
          className="flex flex-wrap gap-2"
        >
          {(Object.keys(TYPE_LABEL) as QuestionType[]).map((type) => (
            <ToggleGroupItem key={type} value={type} className={chipClass}>
              {TYPE_LABEL[type]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className={fieldLabelClass}>题干</span>
        <textarea
          value={manual.stem}
          placeholder="把题目写在这里"
          onChange={(event) => setManual((prev) => ({ ...prev, stem: event.target.value }))}
          className="min-h-[84px] rounded-lg border border-border bg-card p-3 text-[13px]/relaxed text-foreground outline-none transition-colors placeholder:text-faint hover:border-border-strong focus:border-brand focus:ring-[3px] focus:ring-brand/10"
        />
      </label>

      {!isText ? (
        <div>
          <span className={fieldLabelClass}>选项与正确答案（点亮左侧字母即为答案）</span>
          <div className="mt-0.5 flex flex-col gap-2">
            {manual.options.map((option) => {
              // 判断题选项固定，不允许删除；不足两项也不允许删
              const lock = isJudge || manual.options.length <= 2
              return (
                <div
                  key={option.key}
                  className="grid grid-cols-[34px_minmax(0,1fr)_30px] items-center gap-2"
                >
                  <button
                    type="button"
                    aria-pressed={manual.answerKeys.has(option.key)}
                    aria-label={`把 ${option.key} 设为正确答案`}
                    onClick={() => toggleMark(option.key)}
                    className="grid size-8 place-items-center rounded-full border font-mono text-xs transition-colors not-data-pressed:border-border-strong not-data-pressed:text-muted-foreground not-data-pressed:hover:border-success not-data-pressed:hover:text-success data-pressed:border-success data-pressed:bg-success data-pressed:text-card dark:data-pressed:text-background"
                  >
                    {option.key}
                  </button>
                  <input
                    value={option.text}
                    placeholder={isJudge ? undefined : '选项内容'}
                    disabled={isJudge}
                    onChange={(event) => {
                      const text = event.target.value
                      setManual((prev) => ({
                        ...prev,
                        options: prev.options.map((item) =>
                          item.key === option.key ? { ...item, text } : item,
                        ),
                      }))
                    }}
                    className="min-h-[38px] rounded-lg border border-border bg-card px-3 text-[13px] text-foreground outline-none transition-colors placeholder:text-faint hover:border-border-strong focus:border-brand focus:ring-[3px] focus:ring-brand/10 disabled:opacity-70"
                  />
                  <button
                    type="button"
                    aria-label={`删除选项 ${option.key}`}
                    hidden={lock}
                    onClick={() => removeOption(option.key)}
                    className="grid size-[30px] place-items-center rounded-sm text-faint transition-colors hover:bg-destructive/10 hover:text-destructive"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" strokeLinecap="round" /></svg>
                  </button>
                </div>
              )
            })}
          </div>
          {!isJudge ? (
            <Button
              variant="ghost"
              onClick={addOption}
              disabled={manual.options.length >= LETTERS.length}
              className={`${quietSmClass} mt-1 self-start`}
            >
              <PlusIcon className="size-3.5" />
              添加选项
            </Button>
          ) : null}
        </div>
      ) : (
        <label className="flex flex-col gap-1.5">
          <span className={fieldLabelClass}>正确答案（填空题）</span>
          <input
            value={manual.textAnswer}
            placeholder="填写标准答案，如 32"
            onChange={(event) => setManual((prev) => ({ ...prev, textAnswer: event.target.value }))}
            className="min-h-11 rounded-lg border border-border bg-card px-3 text-[13px] text-foreground outline-none transition-colors placeholder:text-faint hover:border-border-strong focus:border-brand focus:ring-[3px] focus:ring-brand/10"
          />
        </label>
      )}

      <label className="flex flex-col gap-1.5">
        <span className={fieldLabelClass}>解析（可留空）</span>
        <textarea
          value={manual.analysis}
          placeholder="为什么是这个答案"
          onChange={(event) => setManual((prev) => ({ ...prev, analysis: event.target.value }))}
          className="min-h-16 rounded-lg border border-border bg-card p-3 text-[13px]/relaxed text-foreground outline-none transition-colors placeholder:text-faint hover:border-border-strong focus:border-brand focus:ring-[3px] focus:ring-brand/10"
        />
      </label>

      {problems.length > 0 ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs/relaxed text-destructive">
          {problems.map((problem) => (
            <p key={problem}>· {problem}</p>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[11px] tracking-[.04em] text-muted-foreground">
          待导入 {pendingCount} 题
        </span>
        <span className="ml-auto flex gap-2">
          <Button variant="ghost" className="h-9 sm:h-9 px-3.5 text-xs! tracking-[.04em]" onClick={resetForm}>
            重置表单
          </Button>
          <Button onClick={add} className="h-9 sm:h-9 px-3.5 text-xs! tracking-[.04em]">
            加入待导入
          </Button>
        </span>
      </div>
    </div>
  )
}
