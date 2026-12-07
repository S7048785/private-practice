import { Link } from "@tanstack/react-router";
import { Button } from "../../components/ui/button";
import type { SheetSummary } from "../../api/client";
import { EmptyState } from "../../components/empty-state";
import { SectionHead } from "../../components/section-head";
import { ghostSmClass, linkItemClass } from "./shared";

/** 题表区块（原型 workbench 的 #set-list） */
export function SheetsSection({ sheets }: { sheets: SheetSummary[] }) {
  return (
    <section aria-labelledby="sheet-h">
      <SectionHead
        id="sheet-h"
        title="题表"
        count={sheets.length}
        action={
          <div className="flex items-center gap-3">
            <Link
              to="/questions"
              className={linkItemClass}
              title="去选题页勾选题目，再点「加入题表」"
            >
              ＋ 新建
            </Link>
            <Link
              to="/sheets"
              className={linkItemClass}
            >
              管理 →
            </Link>
          </div>
        }
      />
      {sheets.length ? (
        <div className="flex flex-col">
          {sheets.map((sheet) => (
            <Link
              key={sheet.id}
              to="/questions"
              search={{ sheet: sheet.id }}
              className="group grid grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-2 border-b border-border py-2.5 transition-colors last:border-b-0 hover:bg-card/60"
            >
              <span className="grid h-5.5 w-7 place-items-center border border-border-strong bg-background font-mono text-[11px] tabular-nums text-foreground-soft rounded-[2px]">
                {sheet.questionCount}
              </span>
              <span className="truncate text-sm text-foreground">
                {sheet.name}
              </span>
              <span className="font-mono text-[11px] tracking-wider text-faint group-hover:text-brand">
                刷 →
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          title="还没有题表"
          desc="在题库里勾选题目，点「加入题表」就能把一组题打包，之后整表复刷。"
          action={
            <Button
              variant="ghost"
              className={ghostSmClass}
              render={<Link to="/questions" />}
            >
              去选题建表
            </Button>
          }
        />
      )}
    </section>
  );
}
