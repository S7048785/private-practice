import { StarIcon } from "lucide-react";
import type { Ref } from "react";
import type { PracticeItem } from "../../api/client";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/utils";
import { TYPE_LABEL } from "../../lib/format";
import {
  correctAnswerText,
  isAnswerOption,
  isPickedOption,
  pickedAnswerText,
  STATUS_LABEL,
  type ReviewStatus,
} from "./review-shared";
import { ghostSmClass, optionsOf, pad2, solidClass } from "./shared";

type ReviewPanelProps = {
  item: PracticeItem;
  index: number;
  total: number;
  status: ReviewStatus;
  starred: boolean | null;
  onToggleStar: () => void;
  onPrev: () => void;
  onNext: () => void;
  panelRef: Ref<HTMLElement>;
};

const badgeClass: Record<ReviewStatus, string> = {
  right: "border-success/55 bg-success/10 text-success",
  wrong: "border-destructive/55 bg-destructive/10 text-destructive",
  blank: "border-border bg-muted text-muted-foreground",
};

/** 右侧逐题回看：选项标正确/错误/你的答案，填空题补文字徽标与作答框，最后附解析 */
export function ReviewPanel({
  item,
  index,
  total,
  status,
  starred,
  onToggleStar,
  onPrev,
  onNext,
  panelRef,
}: ReviewPanelProps) {
  const options = optionsOf(item);
  const isBlank = item.type === "blank";
  const last = index === total - 1;

  return (
    <section
      ref={panelRef}
      aria-live="polite"
      className="flex min-h-115 scroll-mt-18.5 flex-col rounded-[6px] border border-border bg-card shadow-(--pb-shadow-2)"
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-4 sm:px-6">
        <span className="flex-none font-mono text-[13px] tracking-[.08em] whitespace-nowrap text-muted-foreground">
          第 {pad2(index + 1)} 题 / 共 {total}
        </span>
        <span className="inline-flex h-5.5 shrink-0 items-center rounded-md border border-border px-2 font-mono text-[10px] tracking-[.08em] text-muted-foreground">
          {TYPE_LABEL[item.type]}
        </span>
        {isBlank ? (
          <span
            className={cn(
              "inline-flex h-5.75 shrink-0 items-center gap-1.5 rounded-md border px-2.5 font-mono text-[11px] font-medium tracking-[.04em]",
              badgeClass[status],
            )}
          >
            <i
              className={cn(
                "size-1.25 rounded-full",
                status === "blank"
                  ? "border border-current bg-transparent"
                  : "bg-current",
              )}
            />
            {STATUS_LABEL[status]}
          </span>
        ) : null}
        <span className="ml-auto" />
        {starred !== null ? (
          <button
            type="button"
            aria-pressed={starred}
            onClick={onToggleStar}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-md border px-3 font-mono text-[11px] tracking-[.08em] whitespace-nowrap transition-colors",
              starred
                ? "border-brand/45 bg-brand/10 text-brand"
                : "border-border text-muted-foreground hover:border-border-strong hover:text-foreground",
            )}
          >
            <StarIcon
              className="size-3.5"
              fill={starred ? "currentColor" : "none"}
            />
            {starred ? "已收藏" : "收藏"}
          </button>
        ) : (
          <span className="font-mono text-[10px] tracking-[.08em] text-faint">
            题目已删除
          </span>
        )}
      </div>

      <div className="flex-1 px-4 py-2 sm:px-6">
        <p className="font-heading text-[clamp(1.0625rem,0.95rem+0.4vw,1.25rem)] leading-[1.75] tracking-[.02em] text-foreground">
          {item.stem}
        </p>
        <p className="mt-1.5 font-mono text-xs tracking-[.08em] text-faint">
          {TYPE_LABEL[item.type]} · 答案 {correctAnswerText(item)}
        </p>

        {isBlank ? (
          <div
            className={cn(
              "mt-5 rounded-[6px] border border-border bg-background px-4 py-3.5",
              item.answer?.length
                ? "outline-2 outline-offset-2 outline-warning"
                : "",
            )}
          >
            <span className="mb-1.5 block font-mono text-[11px] tracking-[.14em] text-muted-foreground">
              你的作答
            </span>
            <p
              className={cn(
                "text-sm leading-relaxed",
                item.answer?.length ? "text-foreground" : "text-faint",
              )}
            >
              {item.answer?.length ? pickedAnswerText(item) : "未作答"}
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-3.5 min-[720px]:grid-cols-2">
            {options.map((option) => {
              const isAnswer = isAnswerOption(item, option.key);
              const isPicked = isPickedOption(item, option.key);
              return (
                <div
                  key={option.key}
                  className={cn(
                    "grid grid-cols-[28px_minmax(0,1fr)_auto] items-start gap-3 rounded-[6px] border bg-background px-4 py-3.5 text-sm leading-relaxed text-foreground-soft",
                    isAnswer
                      ? "border-success bg-success/10 text-foreground"
                      : isPicked
                        ? "border-destructive bg-destructive/10 text-foreground"
                        : "border-border",
                    isPicked && "outline-2 outline-offset-2 outline-warning",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-7 place-items-center rounded-full border font-mono text-xs",
                      isAnswer
                        ? "border-success bg-success text-background"
                        : isPicked
                          ? "border-destructive bg-destructive text-background"
                          : "border-border-strong text-muted-foreground",
                    )}
                  >
                    {option.key}
                  </span>
                  <span className="min-w-0">{option.text}</span>
                </div>
              );
            })}
          </div>
        )}

        {item.analysis ? (
          <div className="mt-6 border-t border-dashed border-border pt-4">
            <h4 className="mb-2 font-mono text-[11px] font-normal tracking-[.16em] text-muted-foreground uppercase">
              解析
            </h4>
            <p className="text-sm leading-[1.8] text-foreground-soft break-all">
              {item.analysis}
            </p>
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-2 border-t border-border bg-muted/30 px-4 py-4 sm:px-6">
        <Button
          variant="ghost"
          className={ghostSmClass}
          onClick={onPrev}
          disabled={index === 0}
        >
          上一题
        </Button>
        <span className="ml-auto" />
        <Button
          className={solidClass}
          onClick={onNext}
        >
          {last ? "回到第一题" : "下一题"}
        </Button>
      </div>
    </section>
  );
}
