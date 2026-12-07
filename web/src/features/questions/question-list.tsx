import { StarIcon } from 'lucide-react';
import type { Question } from '../../api/client';
import { Checkbox } from '../../components/ui/checkbox';
import { TypeTag } from '../../components/type-tag';
import { pad2, tagClass } from './shared';

export interface QuestionListProps {
  items: Question[];
  /** 全局序号起点（当前页第一题在筛选结果里的序号，从 0 起） */
  startIndex: number;
  bankNames: Map<string, string>;
  picked: Set<string>;
  activeId: string | null;
  onTogglePick: (id: string) => void;
  onToggleStar: (id: string) => void;
  onSelect: (id: string) => void;
}

/** 题目列表（原型 .qlist / .qrow）：勾选 + 序号 + 题干 + 题型/题库标签 + 收藏 */
export function QuestionList({
  items,
  startIndex,
  bankNames,
  picked,
  activeId,
  onTogglePick,
  onToggleStar,
  onSelect,
}: QuestionListProps) {
  return (
    <div className="border-t border-border">
      {items.map((question, index) => {
        const idx = startIndex + index + 1;
        const isSelected = activeId === question.id;
        const bankName = bankNames.get(question.bankId) ?? question.bankId;

        return (
          // 原型 .qrow：4 列 grid，选中时 paper-raise 底 + 左侧 3px 烧橙 inset 线
          <div
            key={question.id}
            id={`qrow-${question.id}`}
            role="button"
            tabIndex={0}
            aria-selected={isSelected}
            data-id={question.id}
            onClick={() => onSelect(question.id)}
            onKeyDown={(event) => {
              // 只有 Enter 选中行；Space 交给页面级快捷键去勾选
              if (event.key === 'Enter') {
                event.preventDefault();
                onSelect(question.id);
              }
            }}
            className="grid grid-cols-[22px_46px_minmax(0,1fr)_auto] items-start gap-3 border-b border-border py-3.5 pr-3 pl-2 outline-none cursor-pointer transition-[background-color] hover:bg-card aria-selected:bg-card aria-selected:[box-shadow:inset_3px_0_var(--brand)] focus-visible:bg-card"
          >
            {/* 勾选框：点了不触发行选中 */}
            <span
              className="mt-[3px] flex"
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
            >
              <Checkbox
                aria-label={`选择第 ${idx} 题`}
                checked={picked.has(question.id)}
                onCheckedChange={() => onTogglePick(question.id)}
              />
            </span>

            <span className="pt-1 font-mono text-[11px] text-faint tabular-nums">
              {pad2(idx)}
            </span>

            <div className="min-w-0">
              {/* 原型 .qrow-stem：两行截断 */}
              <p className="line-clamp-2 text-sm/relaxed text-foreground">
                {question.stem}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <TypeTag type={question.type} />
                <span className={tagClass}>{bankName}</span>
              </div>
            </div>

            {/* 收藏按钮：原型 .qrow-star，点亮为烧橙 */}
            <button
              type="button"
              aria-pressed={question.starred}
              aria-label="收藏此题"
              onClick={(event) => {
                event.stopPropagation();
                onToggleStar(question.id);
              }}
              className="grid size-8 place-items-center rounded-sm text-faint transition-colors hover:bg-muted hover:text-brand aria-pressed:text-brand"
            >
              <StarIcon
                className={`size-4 ${question.starred ? 'fill-current' : ''}`}
              />
            </button>
          </div>
        );
      })}
    </div>
  );
}
