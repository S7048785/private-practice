import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  getApiBanks,
  getApiQuestions,
  getApiSheets,
  getApiStats,
} from "../api/client";
import { unwrap } from "../api/helpers";
import { ColorSchemeSwitcher } from "../components/color-scheme-switcher";
import { DrawDialog } from "../components/draw-dialog";
import { EmptyState } from "../components/empty-state";
import { SectionHead } from "../components/section-head";
import { TypeTag } from "../components/type-tag";
import { relTime, typeParts } from "../lib/format";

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

const linkClass =
  "ml-auto font-mono text-[11px] tracking-wide text-muted-foreground transition-colors hover:text-brand";

function HomePage() {
  const { stats, banks, sheets, starred } = Route.useLoaderData();
  const navigate = useNavigate();
  const bankName = new Map(banks.map((bank) => [bank.id, bank.name]));
  const { counts, recentQuestions, recentPractices } = stats;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex min-h-[54px] w-full max-w-[1240px] flex-wrap items-center gap-3.5 px-5 py-1.5 sm:px-8">
          <Link
            to="/"
            className="flex flex-none items-center gap-2.5"
          >
            <span
              aria-hidden
              className="grid grid-cols-2 gap-[3px] border border-border-strong p-[5px] rounded-md"
            >
              <i className="size-[6px] rounded-full bg-primary" />
              <i className="size-[6px] rounded-full border border-border-strong" />
              <i className="size-[6px] rounded-full border border-border-strong" />
              <i className="size-[6px] rounded-full border border-border-strong" />
            </span>
            <span className="font-heading text-base font-semibold tracking-[.06em]">
              练习簿
            </span>
          </Link>

          <span
            aria-hidden
            className="hidden h-[18px] w-px bg-line sm:block"
          />

          <dl
            aria-label="数据概览"
            className="order-3 flex basis-full flex-wrap items-center gap-[7px] font-mono text-xs text-muted-foreground sm:order-none sm:basis-auto sm:gap-[9px]"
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
                className="flex items-baseline gap-[5px]"
              >
                {index ? <span className="text-line-strong">·</span> : null}
                <dt className="text-[11px] tracking-[.1em] text-faint">
                  {label}
                </dt>
                <dd className="font-medium tabular-nums text-foreground">
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="ml-auto flex items-center gap-2">
            <ColorSchemeSwitcher />
            <Button
              size="sm"
              onClick={() => navigate({ to: "/import" })}
            >
              导入
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1240px] gap-[26px] px-5 pb-8 pt-4 sm:px-8 lg:grid-cols-[minmax(0,1.75fr)_minmax(330px,0.95fr)]">
        <h1 className="sr-only">练习簿 · 工作台</h1>

        <div className="flex min-w-0 flex-col gap-[22px]">
          <section aria-labelledby="bank-h">
            <SectionHead
              id="bank-h"
              title="题库"
              count={banks.length}
              action={
                <Link
                  to="/questions"
                  className={linkClass}
                >
                  全部题目 →
                </Link>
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
                      <h3
                        className="truncate text-sm text-foreground"
                        title={bank.name}
                      >
                        {bank.name}
                      </h3>
                      <div className="mt-0.5 flex flex-wrap items-baseline gap-1.5 font-mono text-xs text-muted-foreground">
                        <span className="text-foreground-soft">
                          {bank.questionCount} 题
                        </span>
                        {typeParts(bank.typeCounts).map((part) => (
                          <span
                            key={part.type}
                            className="flex items-baseline gap-1.5"
                          >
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
                        variant="outline"
                        onClick={() => navigate({ to: "/questions" })}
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
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate({ to: "/import" })}
                  >
                    导入第一批题目
                  </Button>
                }
              />
            )}
          </section>

          <section aria-labelledby="recent-h">
            <SectionHead
              id="recent-h"
              title="最近加入试题"
              count={recentQuestions.length}
              action={
                <Link
                  to="/questions"
                  className={linkClass}
                >
                  查看全部 →
                </Link>
              }
            />
            {recentQuestions.length ? (
              <div className="flex flex-col">
                {recentQuestions.map((question) => (
                  <Link
                    key={question.id}
                    to="/questions"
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
                        {question.bankName ??
                          bankName.get(question.bankId ?? "") ??
                          ""}{" "}
                        ·{" "}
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
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate({ to: "/import" })}
                  >
                    去导入
                  </Button>
                }
              />
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-[18px] lg:sticky lg:top-[68px] lg:self-start">
          <section aria-labelledby="history-h">
            <SectionHead
              id="history-h"
              title="最近练习"
              hint="点一行回看"
            />
            {recentPractices.length ? (
              <div className="flex flex-col">
                {recentPractices.map((practice) => (
                  <Link
                    key={practice.publicId}
                    to="/practices/$publicId"
                    params={{ publicId: practice.publicId }}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border py-2.5 transition-colors last:border-b-0 hover:bg-card/60"
                  >
                    <span className="truncate text-sm text-foreground">
                      {practice.name ?? "未命名练习"}
                    </span>
                    <span className="flex items-baseline gap-2 whitespace-nowrap font-mono">
                      <span className="text-[11px] text-muted-foreground">
                        {practice.correctCount}/{practice.totalCount}
                      </span>
                      <span className="text-xs tabular-nums text-foreground">
                        {practice.accuracy}%
                      </span>
                      <span className="hidden text-[11px] tracking-wider text-faint sm:inline">
                        回看
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                title="还没有练习记录"
                desc="抽几道题或整表刷一遍，完成后这里会留下答题卡与正确率。"
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate({ to: "/questions" })}
                  >
                    去挑几道题
                  </Button>
                }
              />
            )}
          </section>

          <section aria-labelledby="sheet-h">
            <SectionHead
              id="sheet-h"
              title="题表"
              count={sheets.length}
              action={
                <Link
                  to="/questions"
                  className={linkClass}
                  title="去选题页勾选题目，再点「加入题表」"
                >
                  ＋ 新建
                </Link>
              }
            />
            {sheets.length ? (
              <div className="flex flex-col">
                {sheets.map((sheet) => (
                  <Link
                    key={sheet.id}
                    to="/questions"
                    className="grid grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-2 border-b border-border py-2.5 transition-colors last:border-b-0 hover:bg-card/60"
                  >
                    <span className="grid h-[22px] w-7 place-items-center border border-border-strong bg-background font-mono text-[11px] tabular-nums text-foreground-soft rounded-[2px]">
                      {sheet.questionCount}
                    </span>
                    <span className="truncate text-sm text-foreground">
                      {sheet.name}
                    </span>
                    <span className="font-mono text-[11px] tracking-wider text-faint">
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
                    variant="outline"
                    size="sm"
                    onClick={() => navigate({ to: "/questions" })}
                  >
                    去选题建表
                  </Button>
                }
              />
            )}
          </section>

          <section aria-labelledby="star-h">
            <SectionHead
              id="star-h"
              title="我的收藏"
              count={counts.starred}
              action={
                <Link
                  to="/questions"
                  className={linkClass}
                >
                  查看全部 →
                </Link>
              }
            />
            {starred.length ? (
              <div className="flex flex-col">
                {starred.map((question) => (
                  <Link
                    key={question.id}
                    to="/questions"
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
                      {bankName.get(question.bankId) ?? ""}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                title="还没有收藏"
                desc="在题目详情右上角点「收藏」，常错的题就会堆在这里。"
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate({ to: "/questions" })}
                  >
                    去挑几道题
                  </Button>
                }
              />
            )}
          </section>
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
        确认后端在跑：cd server && bun run dev（默认 3000）
      </p>
    </div>
  );
}
