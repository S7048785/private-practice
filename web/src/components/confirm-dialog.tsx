import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from './ui/dialog'
import { Button } from './ui/button'

type ConfirmDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmText: string
  cancelText: string
  danger?: boolean
  onConfirm: () => void
}

/** 通用二次确认（原型 PBUI.confirm）：删除题库/题表、交卷、退出练习共用 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmText,
  cancelText,
  danger = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup
        className="max-w-[440px] rounded-[12px] border-input [box-shadow:var(--pb-shadow-3)]"
        showCloseButton={false}
      >
        <DialogHeader className="border-b border-border pb-4">
          <div className="flex flex-col gap-0.5">
            <DialogTitle className="font-heading text-lg font-semibold tracking-wide">
              {title}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {description}
            </DialogDescription>
          </div>
        </DialogHeader>
        <DialogFooter className="bg-muted/40 sm:items-center">
          <DialogClose
            render={
              <Button variant="outline" className="h-11 sm:h-11 px-4.5" />
            }
          >
            {cancelText}
          </DialogClose>
          <Button
            className="h-11 sm:h-11 px-4.5"
            variant={danger ? 'destructive' : 'default'}
            onClick={() => {
              onOpenChange(false)
              onConfirm()
            }}
          >
            {confirmText}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  )
}
