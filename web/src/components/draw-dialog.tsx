import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { XIcon } from "lucide-react";
import { useState } from "react";
import type { Bank } from "../api/client";
import { postApiPracticesPrepare } from "../api/client";
import { unwrap } from "../api/helpers";
import { typeParts } from "../lib/format";

type Scope = "all" | "starred" | "unpracticed";

const SCOPES: { value: Scope; label: string }[] = [
  { value: "all", label: "全部题目" },
  { value: "starred", label: "仅收藏" },
  { value: "unpracticed", label: "仅未练习过" },
];

const COUNTS: { value: string; label: string }[] = [
  { value: "5", label: "5 道" },
  { value: "10", label: "10 道" },
  { value: "20", label: "20 道" },
  { value: "all", label: "全部" },
];

type Result =
  | { status: "idle" }
  | { status: "pending" }
  | { status: "done"; total: number }
  | { status: "error"; message: string };

// 对齐原型 .chip：36px 胶囊 + 透明底 + 发丝线，hover 只加深线与字色（不加底色），选中墨底纸字。
// 选中态样式加 ! ：data-* 与 hover 变体在样式表里的先后顺序不可控，选中态必须稳赢 hover。
const chipClass =
  "h-9 sm:h-9 rounded-full border border-border bg-transparent px-3.5 font-normal text-xs sm:text-xs text-foreground-soft transition-colors hover:bg-transparent not-data-checked:hover:border-input not-data-checked:hover:text-foreground data-checked:border-foreground! data-checked:bg-foreground! data-checked:text-card! data-pressed:border-foreground! data-pressed:bg-foreground! data-pressed:text-card!";

const fieldLabelClass =
  "mb-2.5 block font-mono text-xs tracking-[.16em] text-muted-foreground";

// 对齐原型 .range-row：2px 细轨道、无填充指示，thumb 为烧橙圆点 + 纸色描边 + 橙色外圈
const sliderClass =
  "flex-1 [&_[data-slot=slider-track]]:h-0.5! [&_[data-slot=slider-indicator]]:bg-transparent! [&_[data-slot=slider-thumb]]:size-[15px]! [&_[data-slot=slider-thumb]]:border-2! [&_[data-slot=slider-thumb]]:border-card! [&_[data-slot=slider-thumb]]:bg-brand! [&_[data-slot=slider-thumb]]:shadow-[0_0_0_1px_var(--brand)]! [&_[data-slot=slider-thumb]]:before:hidden!";

/** 抽题弹窗：参数交给 POST /api/practices/prepare 去算，前端不重复实现筛题逻辑 */
export function DrawDialog({ bank }: { bank: Bank }) {
  const parts = typeParts(bank.typeCounts);
  const [types, setTypes] = useState<string[]>(() =>
    parts.map((part) => part.type),
  );
  const [scope, setScope] = useState<Scope>("all");
  const [count, setCount] = useState("10");
  const [result, setResult] = useState<Result>({ status: "idle" });

  const pending = result.status === "pending";
  const countNum = count === "all" ? bank.questionCount : Number(count);

  async function submit() {
    if (!types.length || pending) return;
    setResult({ status: "pending" });

    const size =
      count === "all" ? Math.min(bank.questionCount, 100) : Number(count);

    try {
      const prepared = unwrap(
        await postApiPracticesPrepare({
          body: {
            bankId: bank.id,
            types: types.join(","),
            scope,
            count: size,
            name: `${bank.name} · 随机抽题`,
          },
        }),
      );
      setResult({ status: "done", total: prepared.total });
    } catch (error) {
      setResult({
        status: "error",
        message:
          error instanceof Error ? error.message : "组卷失败，请稍后再试",
      });
    }
  }

  return (
    <Dialog>
      {/* 触发按钮对齐原型 .btn-solid.btn-xs（32px、12px 字、hover 变烧橙） */}
      <DialogTrigger render={<Button className="h-8 sm:h-8 px-[11px] text-[12px]! tracking-[.04em] border-transparent! hover:bg-brand! inset-shadow-none! shadow-none!" />}>
        抽题
      </DialogTrigger>
      {/* 原型 .modal-card：宽 min(560px,100%)、圆角 --r-3=12px、边框 --line-strong（暗色 #4B4238，
          不能让它吃 currentColor 变成纯白线） */}
      <DialogPopup
        className="max-w-[560px] rounded-[12px] border-input [box-shadow:var(--pb-shadow-3)]"
        showCloseButton={false}
      >
        <DialogHeader className="flex-row items-start justify-between border-b border-border pb-4">
          <div className="flex flex-col gap-0.5">
            <DialogTitle className="font-heading text-lg font-semibold tracking-wide">
              抽题练习
            </DialogTitle>
            <DialogDescription className="font-mono text-xs text-muted-foreground">
              {bank.name} · 共 {bank.questionCount} 题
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

        {/* 原型 .modal-body：padding 24px、纵向 gap 24px */}
        <div className="space-y-6 p-6">
          <div>
            <span className={fieldLabelClass}>题型</span>
            <ToggleGroup
              multiple
              value={types}
              onValueChange={setTypes}
              className="flex flex-wrap gap-2"
            >
              {parts.map((part) => (
                <ToggleGroupItem
                  key={part.type}
                  value={part.type}
                  className={chipClass}
                >
                  {part.label}
                  <span className="font-mono text-[11px] opacity-60">
                    {part.count}
                  </span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div>
            <span className={fieldLabelClass}>范围</span>
            <ToggleGroup
              value={[scope]}
              onValueChange={(next) => setScope((next[0] ?? "all") as Scope)}
              className="flex flex-wrap gap-2"
            >
              {SCOPES.map((item) => (
                <ToggleGroupItem
                  key={item.value}
                  value={item.value}
                  className={chipClass}
                >
                  {item.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div>
            <span className={fieldLabelClass}>题量</span>
            <ToggleGroup
              value={[count]}
              onValueChange={(next) => setCount(next[0] ?? "10")}
              className="flex flex-wrap gap-2"
            >
              {COUNTS.map((item) => (
                <ToggleGroupItem
                  key={item.value}
                  value={item.value}
                  className={chipClass}
                >
                  {item.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {/* 原型 .range-row：滑杆 flex-1，右侧 output 大号 mono 数字（1.25rem / tabular） */}
            <div className="mt-4 flex items-center gap-4">
              <Slider
                value={[Math.min(countNum, bank.questionCount)]}
                onValueChange={(next) => {
                  const value = Array.isArray(next) ? next[0] : next;
                  setCount(String(Math.max(1, Math.round(value ?? 1))));
                }}
                min={1}
                max={Math.max(1, bank.questionCount)}
                getAriaLabel={() => "抽取题量"}
                className={sliderClass}
              />
              <output className="min-w-[3ch] text-right font-mono text-xl leading-none tabular-nums">
                {countNum}
              </output>
            </div>
          </div>

          {result.status === "done" ? (
            <p className="rounded-md border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
              已组卷 {result.total} 题。答题页还没做，这次组卷结果不落库。
            </p>
          ) : (
            <p className="font-mono text-[11px] text-muted-foreground">
              候选 {bank.questionCount} 题 · 将随机抽取 {countNum} 题
            </p>
          )}
          {result.status === "error" ? (
            <p className="text-xs text-destructive">{result.message}</p>
          ) : null}
        </div>

        {/* 原型 .modal-foot：note 贴左（spacer auto）+ 垂直居中，按钮贴右，44px 高；底色 paper-sink 40% */}
        <DialogFooter className="bg-muted/40 sm:items-center">
          <span className="font-mono text-[11px] text-faint sm:mr-auto">
            随机打乱顺序
          </span>
          <DialogClose
            render={
              <Button
                variant="outline"
                className="h-11 sm:h-11 px-4.5"
              />
            }
          >
            取消
          </DialogClose>
          <Button
            className="h-11 sm:h-11 px-4.5 bg-brand border-none text-brand-foreground hover:bg-brand-ink inset-shadow-none! shadow-none!"
            disabled={!types.length || pending}
            loading={pending}
            onClick={submit}
          >
            开始练习（{countNum} 题）
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
