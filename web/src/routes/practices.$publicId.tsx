import { Link, createFileRoute } from '@tanstack/react-router'
import { getApiPracticesByPublicId } from '../api/client'
import { unwrap } from '../api/helpers'
import { Button } from '../components/ui/button'
import { ReviewRunner } from '../features/practice/review-runner'
import { usePageTitle } from '../lib/use-page-title'

/**
 * 练习回看：用 publicId 取交卷时落库的记录与明细快照。
 * 题目被改/被删都不影响回看，收藏与重刷只对仍在的题生效。
 */
export const Route = createFileRoute('/practices/$publicId')({
  loader: async ({ params }) => ({
    record: unwrap(
      await getApiPracticesByPublicId({ path: { publicId: params.publicId } }),
    ),
  }),
  component: PracticeReviewPage,
  pendingComponent: PendingPage,
  errorComponent: ErrorPage,
})

function PracticeReviewPage() {
  const { record } = Route.useLoaderData()
  usePageTitle(record.name ?? '练习回看')
  return <ReviewRunner record={record} />
}

function PendingPage() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <p className="font-mono text-xs text-muted-foreground">载入练习记录…</p>
    </div>
  )
}

function ErrorPage({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : String(error)

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-3 px-6">
      <h1 className="font-heading text-lg font-semibold tracking-wide">练习记录没能载入</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">{message}</p>
      <div>
        <Button variant="outline" render={<Link to="/" />}>
          回工作台
        </Button>
      </div>
    </div>
  )
}
