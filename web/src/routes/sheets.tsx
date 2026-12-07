import { useState } from 'react'
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import type { SheetSummary } from '../api/client'
import { deleteApiSheetsById, getApiSheets } from '../api/client'
import { unwrap } from '../api/helpers'
import { Button } from '../components/ui/button'
import { ConfirmDialog } from '../components/confirm-dialog'
import { EmptyState } from '../components/empty-state'
import { toastManager } from '../components/ui/toast'
import { LibraryHeader } from '../features/library/library-header'
import { SheetList } from '../features/library/sheet-list'
import { solidSmClass } from '../features/library/shared'
import { usePageTitle } from '../lib/use-page-title'

/** 题表管理：查看（跳题库页带 sheet 参数）、删除；新建题表要走题库页勾选 */
export const Route = createFileRoute('/sheets')({
  loader: async () => ({ sheets: unwrap(await getApiSheets()) }),
  component: SheetsPage,
  pendingComponent: PendingPage,
  errorComponent: ErrorPage,
})

function SheetsPage() {
  usePageTitle('题表管理')
  const { sheets } = Route.useLoaderData()
  const router = useRouter()

  const [pendingDelete, setPendingDelete] = useState<SheetSummary | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function deleteSheet() {
    if (!pendingDelete || deleting) return
    const target = pendingDelete
    setDeleting(true)
    try {
      unwrap(await deleteApiSheetsById({ path: { id: target.id } }))
      setPendingDelete(null)
      toastManager.add({ title: `已删除题表「${target.name}」`, type: 'success' })
      await router.invalidate()
    } catch (error) {
      setPendingDelete(null)
      toastManager.add({
        title: '删除题表失败',
        description: error instanceof Error ? error.message : undefined,
        type: 'error',
      })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <LibraryHeader title="题表管理" active="sheets" />

      <main className="mx-auto w-full max-w-310 px-5 pt-6 pb-16 sm:px-8">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <p className="font-mono text-xs text-muted-foreground">
            共 <b className="font-medium text-foreground">{sheets.length}</b> 张题表
          </p>
          <span className="ml-auto" />
          <Button
            className={solidSmClass}
            render={<Link to="/questions" />}
          >
            新建题表
          </Button>
        </div>
        <p className="mb-5 font-mono text-[11px] leading-relaxed text-faint">
          题表由题目组成：去题库页勾选题目后点「加入题表」即可新建。点题表名可查看表内题目。
        </p>

        {sheets.length ? (
          <SheetList sheets={sheets} onDelete={setPendingDelete} />
        ) : (
          <EmptyState
            title="还没有题表"
            desc="在题库页勾选题目，点「加入题表」就能把一组题打包，之后整表复刷。"
            action={
              <Button
                className={solidSmClass}
                render={<Link to="/questions" />}
              >
                去选题建表
              </Button>
            }
          />
        )}
      </main>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null)
        }}
        title={pendingDelete ? `删除题表「${pendingDelete.name}」？` : ''}
        description="只删除题表本身，表里的题目不会受影响，删除后不可恢复。"
        confirmText="删除题表"
        cancelText="取消"
        danger
        onConfirm={() => void deleteSheet()}
      />
    </>
  )
}

function PendingPage() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <p className="font-mono text-xs text-muted-foreground">载入题表…</p>
    </div>
  )
}

function ErrorPage({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : String(error)

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-3 px-6">
      <h1 className="font-heading text-lg font-semibold tracking-wide">题表没能载入</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">{message}</p>
    </div>
  )
}
