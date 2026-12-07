import { Link, createFileRoute } from '@tanstack/react-router'
import { Button } from '../components/ui/button'
import { PracticeRunner } from '../features/practice/practice-runner'
import { loadPracticeSession } from '../lib/practice-session'
import { usePageTitle } from '../lib/use-page-title'

/**
 * 答题页：组卷结果不落库，只能从 sessionStorage 里取（抽题弹窗 / 题库页
 * 「立即练习」组卷成功后写入）。没有会话就直接给出回工作台的出口。
 */
export const Route = createFileRoute('/practice')({
  loader: () => loadPracticeSession(),
  component: PracticePage,
})

function PracticePage() {
  const session = Route.useLoaderData()
  usePageTitle(session?.name ?? '答题')

  if (!session) return <NoSession />

  return <PracticeRunner session={session} />
}

function NoSession() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-3 px-6">
      <h1 className="font-heading text-lg font-semibold tracking-wide">
        没有进行中的练习
      </h1>
      <p className="text-sm leading-relaxed text-muted-foreground">
        组卷结果只存在当前标签页里，刷新或关闭标签页就会丢失。回工作台重新抽题即可。
      </p>
      <div>
        <Button variant="outline" render={<Link to="/" />}>
          回工作台
        </Button>
      </div>
    </div>
  )
}
