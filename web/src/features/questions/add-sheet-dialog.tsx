import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from '../../components/ui/dialog';
import { Button } from '../../components/ui/button';
import { XIcon } from 'lucide-react';
import { fieldLabelClass } from './shared';

export interface AddSheetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  questionCount: number;
  creating: boolean;
  onCreate: (name: string) => void;
  /** 覆盖默认说明（回看页把「选中的」换成「本次练习的」） */
  description?: ReactNode;
}

/** 加入题表弹窗（原型 #modal-set）：把勾选的题打包成一张新题表 */
export function AddSheetDialog({
  open,
  onOpenChange,
  questionCount,
  creating,
  onCreate,
  description,
}: AddSheetDialogProps) {
  const [name, setName] = useState('');

  // 每次打开重置输入（原型打开时 value='' 且按钮禁用）
  useEffect(() => {
    if (open) setName('');
  }, [open]);

  const valid = name.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup
        className="max-w-[520px] rounded-[12px] border-input [box-shadow:var(--pb-shadow-3)]"
        showCloseButton={false}
      >
        <DialogHeader className="flex-row items-start justify-between border-b border-border pb-4">
          <div className="flex flex-col gap-0.5">
            <DialogTitle className="font-heading text-lg font-semibold tracking-wide">
              加入题表
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {description ?? (
                <>
                  把选中的{' '}
                  <b className="font-medium text-foreground">{questionCount}</b>{' '}
                  道题打包成一张新题表。
                </>
              )}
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

        <div className="space-y-6 p-6">
          <label className="flex flex-col gap-1.5">
            <span className={fieldLabelClass}>题表名称</span>
            {/* 原型 .input：44px 高、paper-raise 底、发丝线 */}
            <input
              maxLength={60}
              placeholder="例如：网络协议 · 考前速刷"
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && valid && !creating) {
                  onCreate(name.trim());
                }
              }}
              className="min-h-11 rounded-lg border border-border bg-card px-3 text-[13px] text-foreground outline-none transition-colors placeholder:text-faint hover:border-border-strong focus:border-brand focus:ring-[3px] focus:ring-brand/10"
            />
          </label>
          <p className="font-mono text-[11px] text-muted-foreground">
            同名题表不会合并；题表会出现在首页「题表」区，点一下即可整表开刷。
          </p>
        </div>

        <DialogFooter className="bg-muted/40 sm:items-center">
          <DialogClose render={<Button variant="ghost" className="h-11 sm:h-11 px-4.5" />}>
            取消
          </DialogClose>
          <Button
            className="h-11 sm:h-11 px-4.5"
            disabled={!valid || creating}
            loading={creating}
            onClick={() => onCreate(name.trim())}
          >
            创建题表
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
