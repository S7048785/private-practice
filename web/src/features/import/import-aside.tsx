import { useState } from "react";
import { Link } from "@tanstack/react-router";
import type { Bank } from "../../api/client";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { Button } from "../../components/ui/button";
import { TYPE_LABEL } from "../../lib/format";
import {
  accentClass,
  ghostSmClass,
  quietSmClass,
  tagClass,
} from "../questions/shared";
import type { PendingQuestion } from "./parse";

export interface ImportAsideProps {
  banks: Bank[];
  /** 当前选中的目标题库 id */
  target: string | null;
  onTargetChange: (id: string) => void;
  pending: PendingQuestion[];
  onRemove: (index: number) => void;
  onClear: () => void;
  committing: boolean;
  onCommit: () => void;
  /** 创建题库，成功返回新题库 id，失败返回 null（toast 由调用方负责） */
  onCreateBank: (name: string) => Promise<string | null>;
  done: { count: number; bankName: string; bankId: string } | null;
}

/** 多选题的标签用橙色变体（原型 .tag--accent） */
const tagAccentClass =
  "inline-flex h-[22px] shrink-0 items-center rounded-[2px] border border-brand/40 px-1.75 font-mono text-[11px] tracking-wider text-brand";

/**
 * 右栏（原型 .imp-side）：目标题库 + 待导入清单 + 一次性入库。
 * 两个区块收成卡片，宽屏下 sticky 跟随。
 */
export function ImportAside({
  banks,
  target,
  onTargetChange,
  pending,
  onRemove,
  onClear,
  committing,
  onCommit,
  onCreateBank,
  done,
}: ImportAsideProps) {
  const [newBankOpen, setNewBankOpen] = useState(false);
  const [newBankName, setNewBankName] = useState("");
  const [creating, setCreating] = useState(false);

  const targetBank = banks.find((bank) => bank.id === target) ?? null;
  const items = banks.map((bank) => ({ value: bank.id, label: bank.name }));

  const createBank = async () => {
    const name = newBankName.trim();
    if (!name || creating) return;
    setCreating(true);
    try {
      const id = await onCreateBank(name);
      if (id) {
        setNewBankName("");
        setNewBankOpen(false);
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <aside className="flex flex-col gap-3.5 lg:sticky lg:top-20">
      {/* —— 目标题库 —— */}
      <section className="rounded-lg border border-border bg-card p-3.5 pb-4">
        <h2 className="font-heading text-sm font-semibold tracking-wide">
          目标题库
        </h2>

        {banks.length ? (
          <label className="mt-3 flex flex-col gap-1.5">
            <span className="sr-only">选择目标题库</span>
            <Select
              items={items}
              value={target ?? undefined}
              onValueChange={(next) =>
                onTargetChange(typeof next === "string" ? next : "")
              }
            >
              <SelectTrigger
                aria-label="选择目标题库"
                className="min-h-10 rounded-lg border-border bg-card text-[13px]! text-foreground shadow-none! hover:border-border-strong! hover:bg-card! data-pressed:shadow-none!"
              >
                <SelectValue>{targetBank?.name ?? items[0]?.label}</SelectValue>
              </SelectTrigger>
              <SelectPopup alignItemWithTrigger={false}>
                {items.map((item) => (
                  <SelectItem
                    key={item.value}
                    value={item.value}
                    className="text-[13px]! text-foreground"
                  >
                    {item.label}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
          </label>
        ) : null}

        <p className="mt-2 font-mono text-[11px] tracking-[.04em] text-faint">
          {targetBank
            ? `该题库现有 ${targetBank.questionCount} 题`
            : "还没有题库，先新建一个"}
        </p>

        <Button
          variant="ghost"
          className={`${quietSmClass} mt-2.5 self-start`}
          aria-expanded={newBankOpen}
          onClick={() => setNewBankOpen((open) => !open)}
        >
          ＋ 新建题库
        </Button>

        {newBankOpen ? (
          <div className="mt-2 flex gap-1.5">
            <input
              value={newBankName}
              maxLength={60}
              placeholder="题库名称，如：网络协议自测"
              autoFocus
              onChange={(event) => setNewBankName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void createBank();
                }
              }}
              className="min-h-9 flex-1 min-w-0 rounded-lg border border-border bg-card px-3 text-[13px] text-foreground outline-none transition-colors placeholder:text-faint hover:border-border-strong focus:border-brand focus:ring-[3px] focus:ring-brand/10"
            />
            <Button
              onClick={() => void createBank()}
              loading={creating}
              className="h-9 sm:h-9 px-3.5 text-xs!"
            >
              创建
            </Button>
          </div>
        ) : null}
      </section>

      {/* —— 待导入 —— */}
      <section className="rounded-lg border border-border bg-card p-3.5 pb-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-sm font-semibold tracking-wide pb-2">
            待导入{" "}
            <span className="ml-0.5 inline-grid size-4.5 place-items-center rounded-full bg-foreground font-mono text-[11px] text-card">
              {pending.length}
            </span>
          </h2>
          {!pending.length ? null : (
            <Button
              variant="ghost"
              className={quietSmClass}
              onClick={onClear}
            >
              清空
            </Button>
          )}
        </div>

        <div className="mt-1 flex max-h-80 flex-col overflow-y-auto">
          {pending.length ? (
            pending.map((question, index) => (
              <div
                key={`${question.type}-${index}-${question.stem.slice(0, 24)}`}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-border py-2 last:border-b-0"
              >
                <span
                  className={
                    question.type === "multiple" ? tagAccentClass : tagClass
                  }
                >
                  {TYPE_LABEL[question.type]}
                </span>
                <span
                  className="truncate text-[13px] text-foreground-soft"
                  title={question.stem}
                >
                  {question.stem}
                </span>
                <button
                  type="button"
                  aria-label={`移出第 ${index + 1} 题`}
                  onClick={() => onRemove(index)}
                  className="grid size-6.5 place-items-center rounded-md text-faint transition-colors hover:bg-destructive/10 hover:text-destructive"
                >
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    aria-hidden="true"
                  >
                    <path
                      d="M5 5l14 14M19 5L5 19"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>
            ))
          ) : (
            <div className="rounded-md border border-dashed border-border-strong px-4 py-5 text-center">
              <strong className="block font-heading text-sm font-semibold text-foreground">
                待导入为空
              </strong>
              <p className="mx-auto mt-1 max-w-[32em] text-xs leading-relaxed text-muted-foreground">
                用左侧任一方式加入题目，确认无误后再点导入。
              </p>
            </div>
          )}
        </div>

        {!pending.length ? null : (
          <Button
            className={`${accentClass} mt-3.5 w-full`}
            loading={committing}
            onClick={onCommit}
          >
            导入 {pending.length} 题
          </Button>
        )}

        {done ? (
          <div className="mt-3 rounded-lg border border-success/35 bg-success/10 p-3">
            <p className="text-[13px]/relaxed text-foreground">
              已导入 {done.count} 题到「{done.bankName}」。
            </p>
            <div className="mt-2.5 flex gap-1.5">
              <Button
                variant="ghost"
                className={ghostSmClass}
                render={
                  <Link
                    to="/questions"
                    search={{ bank: done.bankId }}
                  />
                }
              >
                去题库查看
              </Button>
              <Button
                variant="ghost"
                className={quietSmClass}
                render={<Link to="/" />}
              >
                返回工作台
              </Button>
            </div>
          </div>
        ) : null}
      </section>
    </aside>
  );
}
