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
import type { Question } from '../../api/client';
import { TYPE_LABEL } from '../../lib/format';
import { TYPE_ORDER } from './shared';

export interface SelectedDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 已选且已加载的题（跨页勾选但没在本页出现过的，此处显示不了题干） */
  questions: Question[];
  onJump: (id: string) => void;
  onPractice: () => void;
}

/** 已选试题弹窗（原型 #modal-selected）：按题型分组，点行跳回列表定位 */
export function SelectedDialog({
  open,
  onOpenChange,
  questions,
  onJump,
  onPractice,
}: SelectedDialogProps) {
  const groups = TYPE_ORDER.map((type) => ({
    type,
    items: questions.filter((q) => q.type === type),
  })).filter((group) => group.items.length > 0);

  const summary =
    `共 ${questions.length} 题 · ` +
    groups.map((g) => `${TYPE_LABEL[g.type]} ${g.items.length}`).join(' / ');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup
        className="max-w-[640px] rounded-[12px] border-input [box-shadow:var(--pb-shadow-3)]"
        showCloseButton={false}
      >
        <DialogHeader className="flex-row items-start justify-between border-b border-border pb-4">
          <div className="flex flex-col gap-0.5">
            <DialogTitle className="font-heading text-lg font-semibold tracking-wide">
              已选试题
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              按题型分组，点任意一行可跳回列表定位。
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

        {/* 原型 .modal-body + .sel-group / .sel-row */}
        <div className="max-h-[60dvh] space-y-1 overflow-y-auto p-6">
          {groups.map((group) => (
            <section key={group.type} className="mb-1">
              <div className="flex items-center gap-2 border-b border-border pt-2.5 pb-[7px] font-mono text-[11px] tracking-[.06em] text-muted-foreground">
                <span>{TYPE_LABEL[group.type]}</span>
                <span className="text-brand tabular-nums">
                  {group.items.length}
                </span>
              </div>
              {group.items.map((question) => (
                <button
                  key={question.id}
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    onJump(question.id);
                  }}
                  className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-dashed border-border py-2.25 px-0.5 text-left transition-colors last:border-none hover:bg-muted/45"
                >
                  <span
                    title={question.stem}
                    className="truncate text-sm text-foreground-soft hover:text-foreground"
                  >
                    {question.stem}
                  </span>
                  <span className="font-mono text-xs text-faint">
                    {question.bankId}
                  </span>
                </button>
              ))}
            </section>
          ))}
        </div>

        {/* 原型 .modal-foot：摘要贴左 + 直接练习贴右 */}
        <DialogFooter className="bg-muted/40 sm:items-center">
          <span className="font-mono text-[11px] text-faint sm:mr-auto">
            {summary}
          </span>
          <DialogClose render={<Button variant="ghost" className="h-11 sm:h-11 px-4.5" />}>
            关闭
          </DialogClose>
          <Button
            className="h-11 sm:h-11 px-4.5 bg-brand border-none text-brand-foreground hover:bg-brand-ink inset-shadow-none! shadow-none!"
            disabled={!questions.length}
            onClick={() => {
              onOpenChange(false);
              onPractice();
            }}
          >
            直接练习
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
