import { useEffect, useState } from 'react'
import { XIcon } from 'lucide-react'
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from '../../components/ui/dialog'
import { Button } from '../../components/ui/button'

type BankCreateDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  creating: boolean
  onCreate: (input: { name: string; desc?: string }) => void
}

const fieldLabelClass =
  'mb-1.5 block font-mono text-[11px] tracking-[.16em] text-muted-foreground'

const inputClass =
  'min-h-11 w-full rounded-lg border border-border bg-card px-3 text-[13px] text-foreground outline-none transition-colors placeholder:text-faint hover:border-border-strong focus:border-brand focus:ring-[3px] focus:ring-brand/10'

/** 新建题库：只有名字与描述，题目后续通过导入或选题进入 */
export function BankCreateDialog({
  open,
  onOpenChange,
  creating,
  onCreate,
}: BankCreateDialogProps) {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')

  useEffect(() => {
    if (open) {
      setName('')
      setDesc('')
    }
  }, [open])

  const valid = name.trim().length > 0

  const submit = () => {
    if (!valid || creating) return
    const trimmedDesc = desc.trim()
    onCreate({ name: name.trim(), desc: trimmedDesc || undefined })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup
        className="max-w-[520px] rounded-[12px] border-input [box-shadow:var(--pb-shadow-3)]"
        showCloseButton={false}
      >
        <DialogHeader className="flex-row items-start justify-between border-b border-border pb-4">
          <div className="flex flex-col gap-0.5">
            <DialogTitle className="font-heading text-lg font-semibold tracking-wide">
              新建题库
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              题库是题目的容器，新建后可以导入题目或从已有题目里挑。
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                variant="ghost"
                size="icon"
                aria-label="关闭"
                className="size-9 sm:size-9"
              />
            }
          >
            <XIcon />
          </DialogClose>
        </DialogHeader>

        <div className="space-y-5 p-6">
          <label className="flex flex-col">
            <span className={fieldLabelClass}>题库名称</span>
            <input
              maxLength={60}
              placeholder="例如：计算机网络"
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') submit()
              }}
              className={inputClass}
            />
          </label>

          <label className="flex flex-col">
            <span className={fieldLabelClass}>描述（可选）</span>
            <textarea
              maxLength={200}
              rows={3}
              placeholder="一句话说明这个题库的范围"
              value={desc}
              onChange={(event) => setDesc(event.target.value)}
              className="min-h-[84px] w-full resize-y rounded-lg border border-border bg-card px-3 py-2.5 text-[13px] leading-relaxed text-foreground outline-none transition-colors placeholder:text-faint hover:border-border-strong focus:border-brand focus:ring-[3px] focus:ring-brand/10"
            />
          </label>
        </div>

        <DialogFooter className="bg-muted/40 sm:items-center">
          <DialogClose
            render={<Button variant="ghost" className="h-11 sm:h-11 px-4.5" />}
          >
            取消
          </DialogClose>
          <Button
            className="h-11 sm:h-11 px-4.5"
            disabled={!valid || creating}
            loading={creating}
            onClick={submit}
          >
            创建题库
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  )
}
