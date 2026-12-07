import { useEffect, useMemo, useRef, useState } from "react";
import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import {
  deleteApiQuestions,
  getApiBanks,
  getApiQuestions,
  getApiQuestionsById,
  getApiSheets,
  getApiStats,
  postApiPracticesPrepare,
  postApiSheets,
  putApiQuestionsByIdStar,
  type GetApiQuestionsData,
  type Question,
} from "../api/client";
import { unwrap } from "../api/helpers";
import { Button } from "../components/ui/button";
import { ColorSchemeSwitcher } from "../components/color-scheme-switcher";
import { EmptyState } from "../components/empty-state";
import { toastManager } from "../components/ui/toast";
import { startPracticeSession } from "../lib/practice-session";
import { usePageTitle } from "../lib/use-page-title";
import { ActionBar } from "../features/questions/action-bar";
import { AddSheetDialog } from "../features/questions/add-sheet-dialog";
import { EditQuestionDialog } from "../features/questions/edit-question-dialog";
import { FilterBar } from "../features/questions/filter-bar";
import { ListFoot } from "../features/questions/list-foot";
import { QuestionDetail } from "../features/questions/question-detail";
import { QuestionList } from "../features/questions/question-list";
import { SelectedDialog } from "../features/questions/selected-dialog";
import { ghostSmClass } from "../features/questions/shared";

/**
 * 筛选状态全放 URL search params（原型是内存 state，但服务端分页必须让
 * page/size 可回放），刷新 / 分享链接都能还原同一页筛选结果。
 */
type QuestionsSearch = {
  /** 题库 id；'all' 或缺省 = 全部题库 */
  bank?: string;
  /** 题表 id */
  sheet?: string;
  /** 题型，single / multiple / judge / blank */
  type?: string;
  /** 题干关键字 */
  q?: string;
  /** '1' = 仅看收藏 */
  star?: "1";
  /** 深链定位：首页「最近加入试题 / 我的收藏」点某题时带过来，详情直接展开这一题 */
  focus?: string;
  /** 页码，从 1 起；缺省 = 1 */
  page?: number;
  /** 每页条数；缺省 = 10。设为可选是为了让首页的 <Link to="/questions"> 不必带 search */
  size?: number;
};

const TYPES = ["single", "multiple", "judge", "blank"] as const;
const SIZES = [10, 20, 50] as const;

function validateSearch(search: Record<string, unknown>): QuestionsSearch {
  const page = Number(search.page);
  const size = Number(search.size);
  const type = typeof search.type === "string" ? search.type : "";

  return {
    bank:
      typeof search.bank === "string" && search.bank !== "all"
        ? search.bank
        : undefined,
    sheet:
      typeof search.sheet === "string" && search.sheet
        ? search.sheet
        : undefined,
    type: (TYPES as readonly string[]).includes(type) ? type : undefined,
    q: typeof search.q === "string" && search.q ? search.q : undefined,
    star: search.star === "1" ? ("1" as const) : undefined,
    focus:
      typeof search.focus === "string" && search.focus
        ? search.focus
        : undefined,
    page: Number.isInteger(page) && page >= 1 ? page : undefined,
    size: (SIZES as readonly number[]).includes(size) ? size : undefined,
  };
}

export const Route = createFileRoute("/questions")({
  validateSearch,
  // search params 默认不是 loader 依赖——不声明这里，筛选/翻页只会改 URL，
  // loader 不重跑、列表纹丝不动（实测踩过）
  loaderDeps: ({ search }) => [
    search.page,
    search.size,
    search.bank,
    search.sheet,
    search.type,
    search.q,
    search.star,
    search.focus,
  ],
  // 筛选/翻页走 URL → loader 重新取数；本地 SQLite 很快，默认 1s 内不闪 pending
  loader: async ({ location }) => {
    const search = location.search as QuestionsSearch;
    const query: GetApiQuestionsData["query"] = {
      page: search.page ?? 1,
      size: search.size ?? 10,
    };
    if (search.bank) query.bankId = search.bank;
    if (search.sheet) query.sheetId = search.sheet;
    if (search.type) query.types = search.type;
    if (search.star) query.starred = search.star;
    if (search.q) query.q = search.q;

    // 收藏计数是全局的（原型 PB.starred.all().length），stats 里现成有
    // 深链题目可能不在当前页 → 单独取一份塞进详情缓存；取不到就退回列表第一题
    const focusedRequest = search.focus
      ? getApiQuestionsById({ path: { id: search.focus } })
          .then((result) => unwrap(result))
          .catch(() => null)
      : Promise.resolve(null);

    const [pageData, banks, sheets, stats, focused] = await Promise.all([
      getApiQuestions({ query }),
      getApiBanks(),
      getApiSheets(),
      getApiStats(),
      focusedRequest,
    ]);

    return {
      pageData: unwrap(pageData),
      banks: unwrap(banks),
      sheets: unwrap(sheets),
      starredCount: unwrap(stats).counts.starred,
      focused,
    };
  },
  component: QuestionsPage,
  pendingComponent: PendingPage,
  errorComponent: ErrorPage,
});

function QuestionsPage() {
  usePageTitle("题库");
  const { pageData, banks, sheets, starredCount, focused } =
    Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const router = useRouter();

  const items = pageData.items;
  const bankNames = useMemo(
    () => new Map(banks.map((bank) => [bank.id, bank.name])),
    [banks],
  );
  const crumb = search.bank
    ? (bankNames.get(search.bank) ?? "题目")
    : "全部题库";

  // —— 题目缓存：跨页勾选后，「查看所选」与「来自 N 个题库」需要题干与题库信息 ——
  const cacheRef = useRef(new Map<string, Question>());
  for (const question of items) cacheRef.current.set(question.id, question);
  // 深链题不在当前页时也进缓存，右侧详情仍能展示
  if (focused) cacheRef.current.set(focused.id, focused);

  // lg+ 布局里列表的内滚容器，翻页后拨回顶部用
  const listScrollRef = useRef<HTMLDivElement>(null);

  // —— 勾选（跨页保留；Set 的插入顺序即勾选顺序）——
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const pickedIds = [...picked].filter((id) => cacheRef.current.has(id));
  const cachedPicked = pickedIds
    .map((id) => cacheRef.current.get(id))
    .filter((q): q is Question => Boolean(q));
  const bankCount = new Set(cachedPicked.map((q) => q.bankId)).size;

  // —— 右侧详情选中项（深链进来先定位到 focus 题）——
  const [activeId, setActiveId] = useState<string | null>(focused?.id ?? null);
  const prevIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const ids = new Set(items.map((question) => question.id));
    setActiveId((current) => {
      if (!current) return items[0]?.id ?? null;
      const inCurrent = ids.has(current);
      if (inCurrent) return current;
      // 不在当前页：如果是从别的页（缓存里）点过来的就保留；原本在本页、
      // 被筛选/翻页挤出去的，或者已失效的，回落到第一题
      const fromCache = cacheRef.current.has(current);
      return fromCache && !prevIdsRef.current.has(current)
        ? current
        : (items[0]?.id ?? null);
    });
    prevIdsRef.current = ids;
  }, [items]);

  const activeQuestion =
    items.find((question) => question.id === activeId) ??
    (activeId ? (cacheRef.current.get(activeId) ?? null) : null);

  // —— 弹窗 / 异步状态 ——
  const [selectedOpen, setSelectedOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [creatingSheet, setCreatingSheet] = useState(false);
  const [practicing, setPracticing] = useState(false);

  /** 合并 patch 写 URL；默认把页码拨回 1（筛选变化的口径） */
  const updateSearch = (patch: Partial<QuestionsSearch>, keepPage = false) => {
    void navigate({
      search: (prev) => ({
        ...prev,
        ...patch,
        ...(keepPage ? {} : { page: 1 }),
      }),
    });
  };

  /** 清空全部筛选条件（含仅收藏），回到默认第 1 页 */
  const resetFilters = () => {
    void navigate({ search: () => ({}) });
  };

  const hasFilters = Boolean(
    search.bank || search.sheet || search.type || search.q || search.star,
  );

  const togglePick = (id: string) => {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Space 勾选当前题：焦点在题目行上时勾该行，否则勾右侧详情正显示的那题
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== " ") return;
      const target = event.target as HTMLElement | null;
      // 输入控件里 Space 是打字/开关自身行为，不劫持
      if (
        target &&
        (["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName) ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      const row = target?.closest?.("[data-id][aria-selected]");
      const id = row?.getAttribute("data-id") ?? activeId;
      if (id) togglePick(id);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeId]);

  const toggleStar = async (id: string) => {
    try {
      await putApiQuestionsByIdStar({ path: { id } });
      await router.invalidate();
    } catch (error) {
      toastManager.add({
        title: "收藏操作失败",
        description: error instanceof Error ? error.message : undefined,
        type: "error",
      });
    }
  };

  const selectAll = () => {
    setPicked((prev) => {
      const next = new Set(prev);
      for (const question of items) next.add(question.id);
      return next;
    });
  };

  const handleDelete = async (ids: string[]) => {
    try {
      await deleteApiQuestions({ body: { ids } });
      toastManager.add({ title: `已删除 ${ids.length} 题`, type: "success" });
      setPicked((prev) => {
        const next = new Set(prev);
        for (const id of ids) next.delete(id);
        return next;
      });
      if (activeId && ids.includes(activeId)) setActiveId(null);
      await router.invalidate();
    } catch (error) {
      toastManager.add({
        title: "删除失败",
        description: error instanceof Error ? error.message : undefined,
        type: "error",
      });
    }
  };

  const handlePractice = async (ids: string[]) => {
    if (!ids.length) return;
    setPracticing(true);
    try {
      const prepared = unwrap(
        await postApiPracticesPrepare({
          body: {
            questionIds: ids,
            name: search.bank ? `${crumb} · 自选` : "自选题目",
          },
        }),
      );
      // 组卷结果只存在标签页里，答题页从 sessionStorage 取
      startPracticeSession(prepared.name, prepared.items);
      await router.navigate({ to: "/practice" });
    } catch (error) {
      toastManager.add({
        title: "组卷失败",
        description: error instanceof Error ? error.message : undefined,
        type: "error",
      });
    } finally {
      setPracticing(false);
    }
  };

  const handleCreateSheet = async (name: string) => {
    if (creatingSheet) return;
    setCreatingSheet(true);
    try {
      unwrap(await postApiSheets({ body: { name, questionIds: pickedIds } }));
      toastManager.add({
        title: `已创建题表「${name}」，共 ${pickedIds.length} 题`,
        type: "success",
      });
      setSheetOpen(false);
      await router.invalidate();
    } catch (error) {
      toastManager.add({
        title: "创建题表失败",
        description: error instanceof Error ? error.message : undefined,
        type: "error",
      });
    } finally {
      setCreatingSheet(false);
    }
  };

  return (
    // lg+ 锁定为整屏纵向布局：页面（main）不滚动，只有左列表与右侧详情各自内滚；
    // 窄屏保持文档流滚动
    <div className="lg:flex lg:h-dvh lg:flex-col lg:overflow-hidden">
      {/* 顶栏（原型 .topbar）：品牌 + 面包屑 + 主题切换 + 导入入口 */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md lg:flex-none">
        <div className="mx-auto flex min-h-13.5 w-full max-w-310 flex-wrap items-center gap-3 px-5 py-1.5 sm:px-8">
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
          <h1 className="font-heading text-sm font-semibold tracking-wide">
            {crumb}
          </h1>
          <div className="ml-auto flex items-center gap-2">
            <Button
              variant="ghost"
              className={ghostSmClass}
              render={<Link to="/import" />}
            >
              导入试题
            </Button>
            <ColorSchemeSwitcher />
          </div>
        </div>
      </header>

      <FilterBar
        banks={banks}
        sheets={sheets}
        bank={search.bank ?? "all"}
        sheet={search.sheet ?? ""}
        type={search.type ?? ""}
        keyword={search.q ?? ""}
        starOnly={search.star === "1"}
        total={pageData.total}
        pickedCount={picked.size}
        starredCount={starredCount}
        hasFilters={hasFilters}
        onResetFilters={resetFilters}
        onBankChange={(bank) =>
          updateSearch({ bank: bank === "all" ? undefined : bank })
        }
        onSheetChange={(sheet) => updateSearch({ sheet: sheet || undefined })}
        onTypeChange={(type) => updateSearch({ type: type || undefined })}
        onKeywordChange={(q) => updateSearch({ q: q || undefined })}
        onStarToggle={() =>
          updateSearch({ star: search.star === "1" ? undefined : "1" })
        }
        onSelectAll={selectAll}
        onClearPicked={() => setPicked(new Set())}
      />

      {/* lg+：main 不滚动，锁定在视口剩余高度内；pb-28 给底部吸底操作条让位 */}
      <main className="mx-auto grid w-full max-w-310 items-start gap-8 px-5 pb-20 sm:px-8 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(320px,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:items-stretch lg:overflow-hidden">
        {/* 题目列表：lg+ 列内部独立滚动，分页器钉在本列底部、始终可见 */}
        <section
          aria-label="题目列表"
          className="lg:flex lg:min-h-0 lg:flex-col"
        >
          {items.length ? (
            <>
              <div
                ref={listScrollRef}
                data-scroll-top-on-navigate
                className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
              >
                <QuestionList
                  items={items}
                  startIndex={(pageData.page - 1) * pageData.size}
                  bankNames={bankNames}
                  picked={picked}
                  activeId={activeId}
                  onTogglePick={togglePick}
                  onToggleStar={toggleStar}
                  onSelect={(id) => {
                    setActiveId(id);
                    // 主动选过题后清掉深链参数，刷新不再跳回首页点进来的那一题
                    if (search.focus) updateSearch({ focus: undefined }, true);
                  }}
                />
              </div>
              <div className="lg:flex-none">
                <ListFoot
                  page={pageData.page}
                  size={pageData.size}
                  total={pageData.total}
                  totalPages={pageData.totalPages}
                  onPageChange={(page) => {
                    updateSearch({ page }, true);
                    // lg+ 页面本身不滚，把列表内滚区拨回顶部；窄屏滚页面
                    listScrollRef.current?.scrollTo({ top: 0 });
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  onSizeChange={(size) => updateSearch({ size })}
                />
              </div>
            </>
          ) : (
            <EmptyState
              title="没有匹配的题目"
              desc="换一个关键词，或把筛选条件放宽一点。"
            />
          )}
        </section>

        <div className="lg:min-h-0 lg:overflow-y-auto">
          <QuestionDetail
            question={activeQuestion}
            bankName={
              activeQuestion ? bankNames.get(activeQuestion.bankId) : undefined
            }
            onToggleStar={toggleStar}
            onEdit={(question) => {
              setActiveId(question.id);
              setEditOpen(true);
            }}
          />
        </div>
      </main>

      <ActionBar
        pickedCount={picked.size}
        bankCount={bankCount}
        pickedIds={pickedIds}
        onViewSelected={() => setSelectedOpen(true)}
        onDelete={handleDelete}
        onAddSheet={() => setSheetOpen(true)}
        onPractice={() => void handlePractice(pickedIds)}
        practicing={practicing}
      />

      <SelectedDialog
        open={selectedOpen}
        onOpenChange={setSelectedOpen}
        questions={cachedPicked}
        bankNames={bankNames}
        onPractice={() => void handlePractice(pickedIds)}
      />

      <AddSheetDialog
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        questionCount={picked.size}
        creating={creatingSheet}
        onCreate={(name) => void handleCreateSheet(name)}
      />

      <EditQuestionDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        question={
          editOpen
            ? activeId
              ? (cacheRef.current.get(activeId) ?? null)
              : null
            : null
        }
        bankName={
          activeQuestion ? bankNames.get(activeQuestion.bankId) : undefined
        }
        onSaved={() => {
          toastManager.add({ title: "已保存修改", type: "success" });
          void router.invalidate();
        }}
      />
    </div>
  );
}

function PendingPage() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <p className="font-mono text-xs text-muted-foreground">载入题目列表…</p>
    </div>
  );
}

function ErrorPage({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : String(error);

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-2 px-6">
      <h1 className="font-heading text-lg font-semibold">题目列表没能载入</h1>
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
