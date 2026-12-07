import type { PracticeItem } from "../../api/client";
import { cn } from "../../lib/utils";
import { TYPE_LABEL } from "../../lib/format";
import { PRACTICE_TYPE_ORDER, pad2 } from "./shared";
import { STATUS_LABEL, type ReviewStatus } from "./review-shared";

type ResultSheetProps = {
  items: PracticeItem[];
  statuses: ReviewStatus[];
  index: number;
  accuracy: number;
  correct: number;
  wrong: number;
  blank: number;
  submitted: string;
  onJump: (index: number) => void;
};

function cellClass(status: ReviewStatus, current: boolean): string {
  const base =
    "grid aspect-square place-items-center rounded-[2px] border font-mono text-xs tabular-nums transition-colors";

  const state =
    status === "right"
      ? "border-success bg-success/10 text-success"
      : status === "wrong"
        ? "border-destructive bg-destructive/10 text-destructive"
        : "border-dashed border-border bg-background text-faint";

  return cn(base, state, current && "outline-2 outline-offset-2 outline-brand");
}

/** 左侧结果答题卡：分数 + 按题型分组的对错格 + 三档统计 */
export function ResultSheet({
  items,
  statuses,
  index,
  accuracy,
  correct,
  wrong,
  blank,
  submitted,
  onJump,
}: ResultSheetProps) {
  const groups = PRACTICE_TYPE_ORDER.map((type) => ({
    type,
    entries: items
      .map((item, i) => ({ item, i }))
      .filter((entry) => entry.item.type === type),
  })).filter((group) => group.entries.length > 0);

  return (
    <aside
      aria-label="题号结果"
      className="rounded-[6px] border border-border bg-card p-4 min-[960px]:sticky min-[960px]:top-21"
    >
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-mono text-[11px] font-normal tracking-[.18em] text-muted-foreground uppercase">
          Result
        </h2>
        <div className="flex gap-2.5 font-mono text-[10px] tracking-[.06em] text-faint">
          <span className="inline-flex items-center gap-1">
            <i className="size-1.5 rounded-full bg-success" />
            正确
          </span>
          <span className="inline-flex items-center gap-1">
            <i className="size-1.5 rounded-full bg-destructive" />
            错误
          </span>
          <span className="inline-flex items-center gap-1">
            <i className="size-1.5 rounded-full border border-border-strong" />
            未答
          </span>
        </div>
      </div>

      <div className="mb-4 flex items-baseline gap-2">
        <span className="font-mono text-[3rem] leading-[.9] tracking-[-.02em] tabular-nums text-foreground">
          {accuracy}
        </span>
        <span className="font-mono text-base text-muted-foreground">
          % 正确
        </span>
      </div>

      <div className="flex flex-col gap-3.25">
        {groups.map((group) => (
          <div key={group.type}>
            <div className="mb-1.5 flex items-baseline justify-between font-mono text-[10px] tracking-widest text-muted-foreground">
              <span>{TYPE_LABEL[group.type]}</span>
              <span className="tabular-nums text-faint">
                {group.entries.length}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {group.entries.map((entry) => {
                const status = statuses[entry.i] ?? "blank";
                const current = entry.i === index;
                return (
                  <button
                    key={entry.item.questionId}
                    type="button"
                    aria-label={`第 ${entry.i + 1} 题 · ${STATUS_LABEL[status]}`}
                    aria-current={current ? "true" : undefined}
                    className={cellClass(status, current)}
                    onClick={() => onJump(entry.i)}
                  >
                    {pad2(entry.i + 1)}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex justify-between border-t border-dashed border-border pt-3 font-mono text-[11px] text-muted-foreground">
        <span>
          正确 <b className="font-medium text-success">{correct}</b>
        </span>
        <span>
          错误 <b className="font-medium text-destructive">{wrong}</b>
        </span>
        <span>
          未答 <b className="font-medium text-foreground">{blank}</b>
        </span>
      </div>

      <p className="mt-3.5 font-mono text-[11px] tracking-[.04em] text-muted-foreground">
        {submitted ? `交卷时间 ${submitted}` : ""}
      </p>
    </aside>
  );
}
