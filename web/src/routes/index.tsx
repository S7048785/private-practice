import { Link, createFileRoute } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getApiBanks,
  getApiQuestions,
  getApiSheets,
  getApiStats,
} from "../api/client";
import { unwrap } from "../api/helpers";
import { ColorSchemeSwitcher } from "../components/color-scheme-switcher";
import { BanksSection } from "../features/home/banks-section";
import { RecentPracticesSection } from "../features/home/recent-practices-section";
import { RecentQuestionsSection } from "../features/home/recent-questions-section";
import { SheetsSection } from "../features/home/sheets-section";
import { StarredSection } from "../features/home/starred-section";
import { usePageTitle } from "../lib/use-page-title";

export const Route = createFileRoute("/")({
  // 首页五区来自一次并发请求：顶栏计数、题库、最近加入、最近练习、收藏
  loader: async () => {
    const [stats, banks, sheets, starred] = await Promise.all([
      getApiStats(),
      getApiBanks(),
      getApiSheets(),
      getApiQuestions({ query: { page: 1, size: 5, starred: "1" } }),
    ]);

    return {
      stats: unwrap(stats),
      banks: unwrap(banks),
      sheets: unwrap(sheets),
      starred: unwrap(starred).items,
    };
  },
  component: HomePage,
  pendingComponent: PendingPage,
  errorComponent: ErrorPage,
});

function HomePage() {
  usePageTitle("工作台");
  const { stats, banks, sheets, starred } = Route.useLoaderData();
  const bankNames = new Map(banks.map((bank) => [bank.id, bank.name]));
  const { counts, recentQuestions, recentPractices } = stats;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex min-h-13.5 w-full max-w-310 flex-wrap items-center gap-3.5 px-5 py-1.5 sm:px-8">
          <Link
            to="/"
            className="flex flex-none items-center gap-2.5"
          >
            <span
              aria-hidden
              className="grid grid-cols-2 gap-0.75 border border-border-strong p-1.25 rounded-md"
            >
              <i className="size-1.5 rounded-full bg-primary" />
              <i className="size-1.5 rounded-full border border-border-strong" />
              <i className="size-1.5 rounded-full border border-border-strong" />
              <i className="size-1.5 rounded-full border border-border-strong" />
            </span>
            <span className="font-heading text-base font-semibold tracking-[.06em]">
              练习簿
            </span>
          </Link>

          <span
            aria-hidden
            className="hidden h-4.5 w-px bg-line sm:block"
          />

          <dl
            aria-label="数据概览"
            className="order-3 flex basis-full flex-wrap items-center gap-1.75 font-mono text-xs text-muted-foreground sm:order-0 sm:basis-auto sm:gap-2.25"
          >
            {(
              [
                ["题库", counts.banks],
                ["题目", counts.questions],
                ["题表", counts.sheets],
                ["收藏", counts.starred],
              ] as const
            ).map(([label, value], index) => (
              <div
                key={label}
                className="flex items-baseline gap-1.25"
              >
                {index ? <span className="text-line-strong">·</span> : null}
                <dt className="text-[11px] tracking-widest text-faint">
                  {label}
                </dt>
                <dd className="font-medium tabular-nums text-foreground">
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          {/* 原型 .btn.btn-solid.btn-sm：36px 高、13px 字、墨底纸字、hover 变烧橙、左侧 13px 加号；导入在主题切换之前 */}
          <div className="ml-auto flex items-center gap-2">
            {/* 原型 .btn 是 border: 1px solid transparent 且无阴影；压掉 coss 默认的 border-primary
                （暗色下是近白 #F3ECDF，就是那条白边）和顶部白色 inset 高光 */}
            <Button
              render={<Link to="/import" />}
              className="h-9 sm:h-9 px-3.5 text-xs! tracking-[.04em] bg-foreground text-card hover:bg-brand border-transparent! inset-shadow-none! shadow-none!"
            >
              <PlusIcon className="mx-0 size-3.25" />
              导入
            </Button>
            <ColorSchemeSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-310 gap-6.5 px-5 pb-8 pt-4 sm:px-8 lg:grid-cols-[minmax(0,1.75fr)_minmax(330px,0.95fr)]">
        <h1 className="sr-only">练习簿 · 工作台</h1>

        <div className="flex min-w-0 flex-col gap-5.5">
          <BanksSection banks={banks} />
          <RecentQuestionsSection
            questions={recentQuestions}
            bankNames={bankNames}
          />
        </div>

        <aside className="flex flex-col gap-4.5 lg:sticky lg:top-17 lg:self-start">
          <RecentPracticesSection practices={recentPractices} />
          <SheetsSection sheets={sheets} />
          <StarredSection
            questions={starred}
            total={counts.starred}
            bankNames={bankNames}
          />
        </aside>
      </main>
    </>
  );
}

function PendingPage() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <p className="font-mono text-xs text-muted-foreground">载入工作台…</p>
    </div>
  );
}

function ErrorPage({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : String(error);

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-2 px-6">
      <h1 className="font-heading text-lg font-semibold">工作台没能载入</h1>
      <p className="text-sm text-muted-foreground">{message}</p>
      <p className="font-mono text-[11px] text-faint">
        确认后端在跑：cd server && bun run dev（默认 9901）
      </p>
    </div>
  );
}
