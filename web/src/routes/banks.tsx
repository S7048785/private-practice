import { useState } from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import type { Bank } from '../api/client'
import { deleteApiBanksById, getApiBanks, postApiBanks } from '../api/client'
import { unwrap } from '../api/helpers'
import { Button } from '../components/ui/button'
import { ConfirmDialog } from '../components/confirm-dialog'
import { EmptyState } from '../components/empty-state'
import { toastManager } from '../components/ui/toast'
import { BankCreateDialog } from '../features/library/bank-create-dialog'
import { BankList } from '../features/library/bank-list'
import { LibraryHeader } from '../features/library/library-header'
import { solidSmClass } from '../features/library/shared'
import { usePageTitle } from '../lib/use-page-title'

/** 题库管理：新建、查看（跳题库页带 bank 参数）、删除（有题时禁止） */
export const Route = createFileRoute('/banks')({
  loader: async () => ({ banks: unwrap(await getApiBanks()) }),
  component: BanksPage,
  pendingComponent: PendingPage,
  errorComponent: ErrorPage,
})

function BanksPage() {
  usePageTitle('题库管理')
  const { banks } = Route.useLoaderData()
  const router = useRouter()

  const [createOpen, setCreateOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<Bank | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function createBank(input: { name: string; desc?: string }) {
    if (creating) return
    setCreating(true)
    try {
      unwrap(await postApiBanks({ body: input }))
      setCreateOpen(false)
      toastManager.add({ title: `已创建题库「${input.name}」`, type: 'success' })
      await router.invalidate()
    } catch (error) {
      toastManager.add({
        title: '创建题库失败',
        description: error instanceof Error ? error.message : undefined,
        type: 'error',
      })
    } finally {
      setCreating(false)
    }
  }

  async function deleteBank() {
    if (!pendingDelete || deleting) return
    const target = pendingDelete
    setDeleting(true)
    try {
      unwrap(await deleteApiBanksById({ path: { id: target.id } }))
      setPendingDelete(null)
      toastManager.add({ title: `已删除题库「${target.name}」`, type: 'success' })
      await router.invalidate()
    } catch (error) {
      setPendingDelete(null)
      toastManager.add({
        title: '删除题库失败',
        description: error instanceof Error ? error.message : undefined,
        type: 'error',
      })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <LibraryHeader title="题库管理" active="banks" />

      <main className="mx-auto w-full max-w-310 px-5 pt-6 pb-16 sm:px-8">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <p className="font-mono text-xs text-muted-foreground">
            共 <b className="font-medium text-foreground">{banks.length}</b> 个题库
          </p>
          <span className="ml-auto" />
          <Button className={solidSmClass} onClick={() => setCreateOpen(true)}>
            新建题库
          </Button>
        </div>
        <p className="mb-5 font-mono text-[11px] leading-relaxed text-faint">
          题库里还有题目时不能删除，先把题目清空再删库。
        </p>

        {banks.length ? (
          <BankList banks={banks} onDelete={setPendingDelete} />
        ) : (
          <EmptyState
            title="还没有题库"
            desc="题库是题目的容器。先建一个，再去导入题目或从已有题目里挑。"
            action={
              <Button className={solidSmClass} onClick={() => setCreateOpen(true)}>
                新建第一个题库
              </Button>
            }
          />
        )}
      </main>

      <BankCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        creating={creating}
        onCreate={(input) => void createBank(input)}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null)
        }}
        title={pendingDelete ? `删除题库「${pendingDelete.name}」？` : ''}
        description="删除后不可恢复。这个题库当前没有题目。"
        confirmText="删除题库"
        cancelText="取消"
        danger
        onConfirm={() => void deleteBank()}
      />
    </>
  )
}

function PendingPage() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <p className="font-mono text-xs text-muted-foreground">载入题库…</p>
    </div>
  )
}

function ErrorPage({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : String(error)

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-3 px-6">
      <h1 className="font-heading text-lg font-semibold tracking-wide">题库没能载入</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">{message}</p>
    </div>
  )
}
