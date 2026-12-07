import { useEffect, useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";

export interface ListFootProps {
  page: number;
  size: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
}

const SIZE_ITEMS = ["10", "20", "50"].map((value) => ({ value, label: value }));

/** 列表底部（原型 .list-foot）：范围信息 + 每页条数 + 页码跳转 */
export function ListFoot({
  page,
  size,
  total,
  totalPages,
  onPageChange,
  onSizeChange,
}: ListFootProps) {
  const start = (page - 1) * size + 1;
  const end = Math.min(page * size, total);

  // 页码输入框：本地草稿，Enter/失焦才提交；页码属性变化时同步（输入中除外）
  const [pageDraft, setPageDraft] = useState(String(page));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setPageDraft(String(page));
    }
  }, [page]);

  const commit = () => {
    const parsed = Number.parseInt(pageDraft.replace(/\D/g, ""), 10);
    if (!parsed) {
      setPageDraft(String(page));
      return;
    }
    onPageChange(Math.min(Math.max(parsed, 1), totalPages));
  };

  return (
    <div className="mt-0.5 flex flex-wrap items-center gap-3 border-t border-border pt-3.5">
      <span className="font-mono text-[11px] tracking-[.04em] text-muted-foreground">
        {start}–{end} / 共 {total} 题
      </span>
      <span className="ml-auto" />

      <label className="flex items-center gap-1.5 font-mono text-[11px] tracking-[.04em] text-muted-foreground">
        每页
        <Select
          items={SIZE_ITEMS}
          value={String(size)}
          onValueChange={(next) => {
            const value = Number(next);
            if (value) onSizeChange(value);
          }}
        >
          <SelectTrigger
            aria-label="每页显示条目数"
            className="min-h-8 sm:min-h-8 w-16! min-w-16! gap-1 rounded-lg border-border bg-card px-2 text-xs! shadow-none! hover:border-border-strong! hover:bg-card! data-pressed:shadow-none!"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {SIZE_ITEMS.map((item) => (
              <SelectItem
                key={item.value}
                value={item.value}
              >
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        条
      </label>

      <nav
        aria-label="题目分页"
        className="flex items-center gap-1.5"
      >
        <button
          type="button"
          aria-label="上一页"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="grid size-8 place-items-center rounded-sm text-muted-foreground transition-colors disabled:pointer-events-none disabled:opacity-30 hover:not-disabled:bg-muted hover:not-disabled:text-foreground"
        >
          <ChevronLeftIcon className="size-3.5" />
        </button>
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label="当前页码"
          value={pageDraft}
          onChange={(event) => setPageDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit();
              inputRef.current?.blur();
            }
          }}
          className="h-8 w-13 rounded-lg border border-border bg-card px-1 text-center font-mono text-[13px] text-foreground tabular-nums outline-none transition-colors hover:border-border-strong focus:border-brand focus:ring-[3px] focus:ring-brand/10"
        />
        <span className="font-mono text-[13px] tracking-[.08em] text-muted-foreground">
          / {totalPages}
        </span>
        <button
          type="button"
          aria-label="下一页"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="grid size-8 place-items-center rounded-sm text-muted-foreground transition-colors disabled:pointer-events-none disabled:opacity-30 hover:not-disabled:bg-muted hover:not-disabled:text-foreground"
        >
          <ChevronRightIcon className="size-3.5" />
        </button>
      </nav>
    </div>
  );
}
