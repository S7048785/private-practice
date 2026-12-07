import { Link } from "@tanstack/react-router";
import { Button } from "../../components/ui/button";
import type { Stats } from "../../api/client";
import { EmptyState } from "../../components/empty-state";
import { SectionHead } from "../../components/section-head";
import { practiceTime } from "../../lib/format";
import { ghostSmClass } from "./shared";

/** 最近练习区块（原型 workbench 的 #history-list），点一行回看 */
export function RecentPracticesSection({ practices }: { practices: Stats["recentPractices"] }) {
  return (
    <section aria-labelledby="history-h">
      <SectionHead id="history-h" title="最近练习" hint="点一行回看" />
      {practices.length ? (
        <div className="flex flex-col">
          {practices.map((practice) => (
            <Link
              key={practice.publicId}
              to="/practices/$publicId"
              params={{ publicId: practice.publicId }}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border py-2.5 transition-colors last:border-b-0 hover:bg-card/60"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm text-foreground">
                  {practice.name ?? "未命名练习"}
                </span>
                <span className="mt-0.5 block font-mono text-[11px] tracking-wide text-faint">
                  {practiceTime(practice.createdAt)}
                </span>
              </span>
              <span className="flex items-baseline gap-2 whitespace-nowrap font-mono">
                <span className="text-[11px] text-muted-foreground">
                  {practice.correctCount}/{practice.totalCount}
                </span>
                <span className="text-xs tabular-nums text-foreground">{practice.accuracy}%</span>
                <span className="hidden text-[11px] tracking-wider text-faint sm:inline">回看</span>
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          title="还没有练习记录"
          desc="抽几道题或整表刷一遍，完成后这里会留下答题卡与正确率。"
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
