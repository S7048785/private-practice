import { useEffect, useRef, useState } from "react";
import { StarIcon } from "lucide-react";
import type { Bank, SheetSummary } from "../../api/client";
import { TYPE_LABEL, type QuestionType } from "../../lib/format";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { Button } from "../../components/ui/button";
import { chipXsClass, quietSmClass } from "./shared";

type SelectEntry = { value: string; label: string };

const TYPE_ITEMS: SelectEntry[] = (
  ["", "single", "multiple", "judge", "blank"] as const
).map((value) => ({
  value,
  label: value === "" ? "全部题型" : TYPE_LABEL[value as QuestionType],
}));

export interface FilterBarProps {
  banks: Bank[];
  sheets: SheetSummary[];
  bank: string;
  sheet: string;
  type: string;
  /** URL 里的关键字（q 参数），组件内部做 160ms 防抖后再上报 */
  keyword: string;
  starOnly: boolean;
  total: number;
  pickedCount: number;
  starredCount: number;
  /** 是否有任何筛选条件生效（题库/题表/题型/关键词/仅收藏） */
  hasFilters: boolean;
  onResetFilters: () => void;
  onBankChange: (value: string) => void;
  onSheetChange: (value: string) => void;
  onTypeChange: (value: string) => void;
  onKeywordChange: (value: string) => void;
  onStarToggle: () => void;
  onSelectAll: () => void;
  onClearPicked: () => void;
}

function FilterSelect({
  label,
  items,
  value,
  onValueChange,
}: {
  label: string;
  items: SelectEntry[];
  value: string;
  onValueChange: (value: string) => void;
}) {
  const current = items.find((item) => item.value === value) ?? items[0];
  if (!current) return null;

  return (
    <label className="flex flex-col gap-1.5">
      {/* 原型 .select：44px 高、paper-raise 底、发丝线、3px 圆角；压掉 coss 默认阴影与白边 */}
      <Select
        items={items}
        value={value}
        onValueChange={(next) =>
          onValueChange(typeof next === "string" ? next : "")
        }
      >
        <SelectTrigger
          aria-label={label}
          className="min-h-8 sm:min-h-10 rounded-lg border-border bg-card text-[13px]! text-foreground shadow-none! hover:border-border-strong! hover:bg-card! data-pressed:shadow-none!"
        >
          <SelectValue>{current.label}</SelectValue>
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
  );
}

/** 筛选栏（原型 .filterbar）：四个筛选项 + 汇总行（全选/清空/仅看收藏） */
export function FilterBar(props: FilterBarProps) {
  const { keyword, onKeywordChange } = props;

  const bankItems: SelectEntry[] = [
    { value: "all", label: "全部题库" },
    ...props.banks.map((bank) => ({ value: bank.id, label: bank.name })),
  ];
  const sheetItems: SelectEntry[] = [
    { value: "", label: "全部题表" },
    ...props.sheets.map((sheet) => ({ value: sheet.id, label: sheet.name })),
  ];

  // 关键词输入框维护本地值，停顿 160ms 后才写 URL，避免每敲一个字打一次接口
  const [keywordDraft, setKeywordDraft] = useState(keyword);
  const timer = useRef<number | undefined>(undefined);

  // URL 里的 q 变化（比如清空筛选）时同步回输入框
  useEffect(() => {
    setKeywordDraft(keyword);
  }, [keyword]);

  useEffect(() => {
    return () => window.clearTimeout(timer.current);
  }, []);

  return (
    <div className="sticky top-13.5 z-30 border-b border-border bg-background/92 backdrop-blur-[10px] lg:static lg:flex-none">
      <div className="mx-auto w-full max-w-310 px-5 pt-4 pb-3 sm:px-8">
        <div className="grid grid-cols-1 gap-3 min-[900px]:grid-cols-2 min-[1200px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.6fr)]">
          <FilterSelect
            label="题库"
            items={bankItems}
            value={props.bank}
            onValueChange={props.onBankChange}
          />
          <FilterSelect
            label="所属题表"
            items={sheetItems}
            value={props.sheet}
            onValueChange={props.onSheetChange}
          />
          <FilterSelect
            label="题型"
            items={TYPE_ITEMS}
            value={props.type}
            onValueChange={props.onTypeChange}
          />
          <label className="flex flex-col gap-1.5">
            <input
              type="search"
              autoComplete="off"
              placeholder="搜索题干、解析…"
              aria-label="关键词"
              value={keywordDraft}
              onChange={(event) => {
                const value = event.target.value;
                setKeywordDraft(value);
                window.clearTimeout(timer.current);
                timer.current = window.setTimeout(() => {
                  onKeywordChange(value.trim());
                }, 160);
              }}
              className="min-h-10 rounded-lg border border-border bg-card px-3 text-[13px] text-foreground outline-none transition-colors placeholder:text-faint hover:border-border-strong focus:border-brand focus:ring-[3px] focus:ring-brand/10"
            />
          </label>
        </div>

        {/* 原型 .filter-summary */}
        <div className="mt-3 flex flex-wrap items-center gap-4 text-[13px] text-muted-foreground">
          <span>
            共{" "}
            <b className="font-mono font-medium text-foreground">
              {props.total}
            </b>{" "}
            题，已选{" "}
            <b className="font-mono font-medium text-foreground">
              {props.pickedCount}
            </b>{" "}
            题
          </span>
          <Button
            variant="ghost"
            className={quietSmClass}
            onClick={props.onSelectAll}
            disabled={!props.total}
          >
            全选当前结果
          </Button>
          <Button
            variant="ghost"
            className={quietSmClass}
            onClick={props.onClearPicked}
            disabled={!props.pickedCount}
          >
            清空选择
          </Button>
          <Button
            variant="ghost"
            className={quietSmClass}
            onClick={props.onResetFilters}
            disabled={!props.hasFilters}
          >
            清空筛选
          </Button>
          <Button
            variant="ghost"
            aria-pressed={props.starOnly}
            className={`${chipXsClass} gap-1.25`}
            onClick={props.onStarToggle}
          >
            <StarIcon className="size-3" />
            仅看收藏
            <span className="font-mono text-[10px] opacity-55">
              {props.starredCount}
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}
