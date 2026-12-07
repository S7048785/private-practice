import { Link } from "@tanstack/react-router";
import { Button } from "../../components/ui/button";
import type { Stats } from "../../api/client";
import { EmptyState } from "../../components/empty-state";
import { SectionHead } from "../../components/section-head";
import { TypeTag } from "../../components/type-tag";
import { relTime } from "../../lib/format";
import { ghostSmClass, linkClass } from "./shared";

type RecentQuestionsSectionProps = {
  questions: Stats["recentQuestions"];
  /** bankName 快照缺失时用题库列表兜底 */
  bankNames: Map<string, string>;
};

/** 最近加入试题区块（原型 workbench 的 #recent-list） */
export function RecentQuestionsSection({ questions, bankNames }: RecentQuestionsSectionProps) {
  return (
    <section aria-labelledby="recent-h">
      <SectionHead
        id="recent-h"
        title="最近加入试题"
        count={questions.length}
        action={
          <Link to="/questions" className={linkClass}>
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
              search={{ bank: question.bankId, focus: question.id }}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-border py-2 transition-colors last:border-b-0 hover:bg-card/60"
            >
              {question.type ? <TypeTag type={question.type} /> : null}
              <span
                className="truncate text-sm text-foreground-soft transition-colors hover:text-foreground"
                title={question.stem}
              >
                {question.stem ?? "（无题干）"}
              </span>
              <span className="whitespace-nowrap font-mono text-[11px] text-faint">
                <span className="hidden sm:inline">
                  {question.bankName ?? bankNames.get(question.bankId ?? "") ?? ""} ·{" "}
                </span>
                {question.createdAt ? relTime(question.createdAt) : ""}
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          title="还没有新题加入"
          desc="用右上角的「导入」粘贴 JSON，新题会按时间排在最前面。"
          action={
            <Button variant="ghost" className={ghostSmClass} render={<Link to="/import" />}>
              去导入
            </Button>
          }
        />
      )}
    </section>
  );
}
