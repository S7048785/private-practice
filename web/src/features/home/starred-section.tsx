import { Link } from "@tanstack/react-router";
import { Button } from "../../components/ui/button";
import type { Question } from "../../api/client";
import { EmptyState } from "../../components/empty-state";
import { SectionHead } from "../../components/section-head";
import { TypeTag } from "../../components/type-tag";
import { ghostSmClass, linkClass } from "./shared";

type StarredSectionProps = {
  /** 收藏列表（首页只拉前 5 条） */
  questions: Question[];
  /** 计数用 stats 的全量收藏数，不等于列表长度 */
  total: number;
  bankNames: Map<string, string>;
};

/** 我的收藏区块（原型 workbench 的 #star-list） */
export function StarredSection({ questions, total, bankNames }: StarredSectionProps) {
  return (
    <section aria-labelledby="star-h">
      <SectionHead
        id="star-h"
        title="我的收藏"
        count={total}
        action={
          <Link to="/questions" search={{ star: "1" }} className={linkClass}>
            查看全部 →
          </Link>
        }
      />
      {questions.length ? (
        <div className="flex flex-col">
          {questions.map((question) => (
            <Link
              key={question.id}
              to="/questions"
              search={{ star: "1", focus: question.id }}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-border py-2 transition-colors last:border-b-0 hover:bg-card/60"
            >
              <TypeTag type={question.type} />
              <span
                className="truncate text-sm text-foreground-soft transition-colors hover:text-foreground"
                title={question.stem}
              >
                {question.stem}
              </span>
              <span className="hidden whitespace-nowrap font-mono text-[11px] text-faint sm:inline">
                {bankNames.get(question.bankId) ?? ""}
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          title="还没有收藏"
          desc="在题目详情右上角点「收藏」，常错的题就会堆在这里。"
          action={
            <Button variant="ghost" className={ghostSmClass} render={<Link to="/questions" />}>
              去挑几道题
            </Button>
          }
        />
      )}
    </section>
  );
}
