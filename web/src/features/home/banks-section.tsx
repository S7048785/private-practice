import { Link } from "@tanstack/react-router";
import { Button } from "../../components/ui/button";
import type { Bank } from "../../api/client";
import { DrawDialog } from "../../components/draw-dialog";
import { EmptyState } from "../../components/empty-state";
import { SectionHead } from "../../components/section-head";
import { typeParts } from "../../lib/format";
import { ghostSmClass, ghostXsClass, linkItemClass } from "./shared";

/** 题库区块（原型 workbench 的 #bank-list） */
export function BanksSection({ banks }: { banks: Bank[] }) {
  return (
    <section aria-labelledby="bank-h">
      <SectionHead
        id="bank-h"
        title="题库"
        count={banks.length}
        action={
          <div className="flex items-center gap-3">
            <Link to="/banks" className={linkItemClass}>
              管理 →
            </Link>
            <Link to="/questions" className={linkItemClass}>
              全部题目 →
            </Link>
          </div>
        }
      />
      {banks.length ? (
        <div className="flex flex-col gap-2">
          {banks.map((bank) => (
            <article
              key={bank.id}
              className="grid grid-cols-1 items-center gap-3 border border-border bg-card px-3.5 py-2.5 transition-[border-color,box-shadow] hover:border-border-strong hover:[box-shadow:var(--pb-shadow-2)] sm:grid-cols-[minmax(0,1fr)_auto] rounded-md"
            >
              <div className="min-w-0">
                <h3 className="truncate text-sm text-foreground" title={bank.name}>
                  {bank.name}
                </h3>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-1.5 font-mono text-xs text-muted-foreground">
                  <span className="text-foreground-soft">{bank.questionCount} 题</span>
                  {typeParts(bank.typeCounts).map((part) => (
                    <span key={part.type} className="flex items-baseline gap-1.5">
                      <span className="text-line-strong">·</span>
                      <span>
                        {part.label} {part.count}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex gap-1.5">
                <Button
                  variant="ghost"
                  className={ghostXsClass}
                  render={<Link to="/questions" search={{ bank: bank.id }} />}
                >
                  管理 / 选题
                </Button>
                <DrawDialog bank={bank} />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="还没有题库"
          desc="题库是题目的容器。先导入一批 JSON，题目会自动归入所选题库。"
          action={
            <Button variant="ghost" className={ghostSmClass} render={<Link to="/import" />}>
              导入第一批题目
            </Button>
          }
        />
      )}
    </section>
  );
}
