import { useEffect, useRef, useState } from 'react'
import { Link, useRouter } from '@tanstack/react-router'
import type { AnswerValue } from '../../api/client'
import { postApiPractices, putApiQuestionsByIdStar } from '../../api/client'
import { unwrap } from '../../api/helpers'
import { Button } from '../../components/ui/button'
import { toastManager } from '../../components/ui/toast'
import { clearPracticeSession, savePracticeSession, type PracticeSession } from '../../lib/practice-session'
import { AnswerSheet } from './answer-sheet'
import { ConfirmDialog } from '../../components/confirm-dialog'
import { QuestionPanel } from './question-panel'
import { ghostSmClass, optionsOf } from './shared'

/** 答题页主体：答题卡 + 题目面板 + 进度，状态全部落在 sessionStorage 里 */
export function PracticeRunner({ session }: { session: PracticeSession }) {
  const router = useRouter()
  const items = session.items
  const total = items.length

  const [answers, setAnswers] = useState<Record<string, AnswerValue>>(session.answers)
  const [index, setIndex] = useState(session.index)
  const [starredIds, setStarredIds] = useState(
    () => new Set(items.filter((item) => item.starred).map((item) => item.id)),
  )
  const [confirm, setConfirm] = useState<'submit' | 'exit' | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const panelRef = useRef<HTMLElement>(null)

  const current = items[index] ?? items[0]
  const done = items.filter((item) => (answers[item.id]?.length ?? 0) > 0).length

  function updateAnswer(id: string, next: AnswerValue) {
    setAnswers((prev) => {
      const map = { ...prev, [id]: next }
      savePracticeSession({ ...session, answers: map, index })
      return map
    })
  }

  function goto(nextIndex: number) {
    if (nextIndex < 0 || nextIndex >= total) return
    setIndex(nextIndex)
    savePracticeSession({ ...session, answers, index: nextIndex })
    if (window.innerWidth < 960) {
      panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  function pick(key: string) {
    if (!current) return
    const picked = answers[current.id] ?? []

    if (current.type === 'judge') {
      const value = key === 'T'
      updateAnswer(current.id, picked[0] === value ? [] : [value])
      return
    }
    if (current.type === 'multiple') {
      updateAnswer(
        current.id,
        picked.some((value) => value === key)
          ? picked.filter((value) => value !== key)
          : [...picked, key],
      )
      return
    }
    // 单选再点一次取消，便于改主意
    updateAnswer(current.id, picked.some((value) => value === key) ? [] : [key])
  }

  function changeBlank(value: string) {
    if (!current) return
    updateAnswer(current.id, value.trim() ? [value] : [])
  }

  async function toggleStar() {
    if (!current) return
    try {
      const result = unwrap(
        await putApiQuestionsByIdStar({ path: { id: current.id } }),
      )
      const starred = Boolean(result.starred)
      setStarredIds((prev) => {
        const next = new Set(prev)
        if (starred) next.add(current.id)
        else next.delete(current.id)
        return next
      })
    } catch (error) {
      toastManager.add({
        title: '收藏操作失败',
        description: error instanceof Error ? error.message : undefined,
        type: 'error',
      })
    }
  }

  function requestSubmit() {
    if (submitting) return
    if (done < total) {
      setConfirm('submit')
      return
    }
    void doSubmit()
  }

  async function doSubmit() {
    if (submitting) return
    setSubmitting(true)
    try {
      const detail = unwrap(
        await postApiPractices({
          body: {
            name: session.name ?? undefined,
            answers: items.map((item) => ({
              questionId: item.id,
              answer: answers[item.id] ?? [],
            })),
          },
        }),
      )
      clearPracticeSession()
      toastManager.add({
        title: `已交卷：${detail.correctCount} / ${detail.totalCount} 题正确`,
        description: `正确率 ${detail.accuracy}%`,
        type: 'success',
      })
      await router.navigate({
        to: '/practices/$publicId',
        params: { publicId: detail.publicId },
      })
    } catch (error) {
      setSubmitting(false)
      toastManager.add({
        title: '交卷失败',
        description: error instanceof Error ? error.message : undefined,
        type: 'error',
      })
    }
  }

  function doExit() {
    clearPracticeSession()
    void router.navigate({ to: '/' })
  }

  // 键盘：← → 切题，1-9 选项；输入框里不劫持（填空的 Enter 由输入框自己处理）
  useEffect(() => {
    if (confirm || submitting) return

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
          target.isContentEditable)
      ) {
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return

      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        goto(index - 1)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        goto(index + 1)
      } else if (/^[1-9]$/.test(event.key)) {
        if (!current) return
        const option = optionsOf(current)[Number(event.key) - 1]
        if (option) {
          event.preventDefault()
          pick(option.key)
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    // 闭包里要用最新的 answers / current：答题、切题、开关弹窗都重新挂一次
  }, [answers, index, current, confirm, submitting, total])

  if (!current) return null

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex min-h-13.5 w-full max-w-310 items-center gap-3 px-5 py-1.5 sm:gap-5 sm:px-8">
          <Link to="/" className="flex flex-none items-center gap-2.5">
            <span
              aria-hidden
              className="grid grid-cols-2 gap-0.75 rounded-md border border-border-strong p-1.25"
            >
              <i className="size-1.5 rounded-full bg-primary" />
              <i className="size-1.5 rounded-full border border-border-strong" />
              <i className="size-1.5 rounded-full border border-border-strong" />
              <i className="size-1.5 rounded-full border border-border-strong" />
            </span>
            <span className="font-heading text-base font-semibold tracking-[.06em]">
              练习簿
            </span>
          </Link>

          <h1 className="hidden max-w-[32ch] truncate font-heading text-sm font-semibold tracking-[.04em] min-[720px]:block">
            {session.name ?? '练习中'}
          </h1>

          <div className="ml-auto flex min-w-[120px] max-w-[260px] flex-1 flex-col gap-1.5">
            <div className="font-mono text-xs tracking-[.06em] tabular-nums text-foreground">
              <b className="text-lg font-semibold">{index + 1}</b>
              <span className="text-faint"> / {total}</span>
              <span className="ml-3.5 text-faint">
                已答{' '}
                <b className="text-sm font-medium text-foreground">{done}</b>
              </span>
            </div>
            <div className="h-[3px] overflow-hidden rounded-full bg-muted">
              <i
                className="block h-full bg-brand transition-[width] duration-300 ease-out"
                style={{ width: `${total ? (done / total) * 100 : 0}%` }}
              />
            </div>
          </div>

          <Button
            variant="ghost"
            className={ghostSmClass}
            onClick={() => setConfirm('exit')}
          >
            退出练习
          </Button>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-310 grid-cols-1 items-start gap-4 px-5 pt-5 pb-16 sm:px-8 min-[960px]:grid-cols-[268px_minmax(0,1fr)] min-[960px]:gap-12 min-[960px]:pt-6">
        <AnswerSheet
          items={items}
          answers={answers}
          index={index}
          onJump={goto}
          onSubmit={requestSubmit}
        />

        <QuestionPanel
          question={current}
          index={index}
          total={total}
          picked={answers[current.id] ?? []}
          starred={starredIds.has(current.id)}
          onPick={pick}
          onToggleStar={() => void toggleStar()}
          onBlankChange={changeBlank}
          onPrev={() => goto(index - 1)}
          onNext={() =>
            index === total - 1 ? requestSubmit() : goto(index + 1)
          }
          panelRef={panelRef}
        />
      </main>

      <ConfirmDialog
        open={confirm === 'submit'}
        onOpenChange={(open) => setConfirm(open ? 'submit' : null)}
        title={`还有 ${total - done} 题未作答`}
        description="未作答的题目会记为错误。确定现在交卷吗？"
        confirmText="仍然交卷"
        cancelText="回去继续"
        onConfirm={() => void doSubmit()}
      />

      <ConfirmDialog
        open={confirm === 'exit'}
        onOpenChange={(open) => setConfirm(open ? 'exit' : null)}
        title="退出本次练习？"
        description="已作答的内容会保留到关闭标签页为止，但本次练习不会计入记录。"
        confirmText="退出"
        cancelText="继续练习"
        danger
        onConfirm={doExit}
      />
    </>
  )
}
