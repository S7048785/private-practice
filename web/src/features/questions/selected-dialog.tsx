import { useEffect, useState } from 'react';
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
import { TypeTag } from '../../components/type-tag';
import { QuestionCardContent } from './question-detail';
import { tagClass, TYPE_ORDER } from './shared';

export interface SelectedDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 已选且已加载的题（跨页勾选但没在本页出现过的，此处显示不了题干） */
  questions: Question[];
  /** 题库名映射，详情卡顶部标签用 */
  bankNames: Map<string, string>;
  onPractice: () => void;
}

/** 已选试题弹窗：左侧按题型分组，点题不关闭弹窗、右侧展开详情卡 */
export function SelectedDialog({
  open,
  onOpenChange,
  questions,
  bankNames,
  onPractice,
}: SelectedDialogProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  // 每次打开默认选中第一题；已选集合变化时若当前题不在了，回落到第一题
  useEffect(() => {
    if (open && !questions.some((q) => q.id === activeId)) {
      setActiveId(questions[0]?.id ?? null);
    }
  }, [open, questions, activeId]);

  const active = questions.find((q) => q.id === activeId) ?? null;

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
        className="max-w-[900px] rounded-[12px] border-input [box-shadow:var(--pb-shadow-3)]"
        showCloseButton={false}
      >
        <DialogHeader className="flex-row items-start justify-between border-b border-border pb-4">
          <div className="flex flex-col gap-0.5">
            <DialogTitle className="font-heading text-lg font-semibold tracking-wide">
              已选试题
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              按题型分组，点任意一行在右侧展开详情，不会关闭弹窗。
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

        {/* 双栏：左分组列表（独立滚动），右详情卡（独立滚动），点题不关弹窗 */}
        <div className="flex max-h-[60dvh] overflow-hidden">
          <div className="min-w-0 flex-1 overflow-y-auto p-6">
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
                    aria-pressed={question.id === activeId}
                    onClick={() => setActiveId(question.id)}
                    className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-dashed border-border py-2.25 px-0.5 text-left transition-colors last:border-none hover:bg-muted/45 aria-pressed:bg-muted/60 aria-pressed:hover:bg-muted/60"
                  >
                    <span
                      title={question.stem}
                      className="truncate text-sm text-foreground-soft aria-pressed:text-foreground"
                    >
                      {question.stem}
                    </span>
                    <span className="font-mono text-xs text-faint">
                      {bankNames.get(question.bankId) ?? question.bankId}
                    </span>
                  </button>
                ))}
              </section>
            ))}
          </div>

          <div className="w-[340px] shrink-0 overflow-y-auto border-l border-border bg-muted/30 px-4 py-4">
            {active ? (
              <article className="overflow-hidden rounded-lg border border-border bg-card [box-shadow:var(--pb-shadow-2)]">
                <div className="flex items-center gap-2 border-b border-border bg-muted/34 px-2 py-2">
                  <TypeTag type={active.type} />
                  <span className={tagClass}>
                    {bankNames.get(active.bankId) ?? active.bankId}
                  </span>
                </div>
                <div className="px-4 py-3">
                  <QuestionCardContent question={active} />
                </div>
              </article>
            ) : (
              <div className="grid h-full place-items-center text-center text-sm text-muted-foreground">
                从左侧点一道题，这里会显示题干、选项、答案与解析。
              </div>
            )}
          </div>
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
