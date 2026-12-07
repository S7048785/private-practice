import { useEffect, useState } from "react";
import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import {
  getApiBanks,
  postApiBanks,
  postApiQuestionsImport,
} from "../api/client";
import { unwrap } from "../api/helpers";
import { Button } from "../components/ui/button";
import { ColorSchemeSwitcher } from "../components/color-scheme-switcher";
import { toastManager } from "../components/ui/toast";
import { ghostSmClass, quietSmClass } from "../features/questions/shared";
import { ImportAside } from "../features/import/import-aside";
import { ManualForm } from "../features/import/manual-form";
import {
  IMPORT_MAX,
  SAMPLE_JSON,
  parseJsonQuestions,
  toImportItems,
  type PendingQuestion,
} from "../features/import/parse";
import { usePageTitle } from "../lib/use-page-title";

/**
 * 导入页（原型 import.html 的复刻）：
 * 左栏两种录入方式（JSON 批量 / 手动单题），右栏目标题库 + 待导入清单 + 一次性入库。
 * 解析在前端做一层友好校验（逐条指出第几条坏了），服务端仍是最终裁决。
 */

type ImportSearch = {
  /** 目标题库 id；缺省 = 第一个题库 */
  bank?: string;
};

function validateSearch(search: Record<string, unknown>): ImportSearch {
  return {
    bank:
      typeof search.bank === "string" && search.bank ? search.bank : undefined,
  };
}

export const Route = createFileRoute("/import")({
  validateSearch,
  loader: async () => {
    const banks = await getApiBanks();
    return { banks: unwrap(banks) };
  },
  component: ImportPage,
  pendingComponent: PendingPage,
  errorComponent: ErrorPage,
});

type TabId = "json" | "manual";

const TABS: { id: TabId; label: string; idx: string }[] = [
  { id: "manual", label: "手动填单题", idx: "01" },
  { id: "json", label: "JSON 批量导入", idx: "02" },
];

/** 原型 .imp-tab：38px 方角片，选中墨底纸字 */
const impTabClass = (active: boolean) =>
  `inline-flex h-[38px] items-center gap-2 rounded-md border px-3.5 text-[13px] transition-colors ${
    active
      ? "border-foreground bg-foreground text-card"
      : "border-border bg-transparent text-foreground-soft hover:border-border-strong hover:text-foreground"
  }`;

function ImportPage() {
  usePageTitle("导入试题");
  const { banks } = Route.useLoaderData();
  const search = Route.useSearch();
  const router = useRouter();

  const [tab, setTab] = useState<TabId>("manual");

  // 目标题库：优先用 URL 里的 ?bank=，不在列表里则回落到第一个题库
  const [target, setTarget] = useState<string | null>(() =>
    banks.some((bank) => bank.id === search.bank)
      ? (search.bank ?? null)
      : (banks[0]?.id ?? null),
  );
  useEffect(() => {
    if (target && banks.some((bank) => bank.id === target)) return;
    setTarget(banks[0]?.id ?? null);
  }, [banks, target]);

  // —— 待导入（解析成功后整体替换，手动逐题追加）——
  const [pending, setPending] = useState<PendingQuestion[]>([]);
  const [done, setDone] = useState<{
    count: number;
    bankName: string;
    bankId: string;
  } | null>(null);
  const [committing, setCommitting] = useState(false);

  // —— JSON 面板 ——
  const [jsonText, setJsonText] = useState("");
  const [problems, setProblems] = useState<string[]>([]);

  const hideDone = () => setDone(null);

  const handleParse = () => {
    const result = parseJsonQuestions(jsonText);
    setProblems(result.problems);
    if (!result.items.length) return;
    // 解析结果替换待导入列表，避免重复点击叠加（原型口径）
    setPending(result.items);
    hideDone();
    toastManager.add({
      title: `已解析 ${result.items.length} 题，加入待导入`,
      type: "success",
    });
  };

  const handleAddManual = (question: PendingQuestion) => {
    setPending((prev) => [...prev, question]);
    hideDone();
    toastManager.add({ title: "已加入待导入", type: "success" });
  };

  const handleCommit = async () => {
    const bank = banks.find((item) => item.id === target);
    if (!bank || !pending.length || committing) return;
    const count = pending.length;

    setCommitting(true);
    try {
      unwrap(
        await postApiQuestionsImport({
          body: { bankId: bank.id, items: toImportItems(pending) },
        }),
      );
      setDone({ count, bankName: bank.name, bankId: bank.id });
      setPending([]);
      setProblems([]);
      toastManager.add({ title: `已导入 ${count} 题`, type: "success" });
      await router.invalidate();
    } catch (error) {
      toastManager.add({
        title: "导入失败",
        description: error instanceof Error ? error.message : undefined,
        type: "error",
      });
    } finally {
      setCommitting(false);
    }
  };

  const handleCreateBank = async (name: string): Promise<string | null> => {
    try {
      const created = unwrap(await postApiBanks({ body: { name } }));
      await router.invalidate();
      setTarget(created.id);
      toastManager.add({
        title: `已创建题库「${created.name}」`,
        type: "success",
      });
      return created.id;
    } catch (error) {
      toastManager.add({
        title: "创建题库失败",
        description: error instanceof Error ? error.message : undefined,
        type: "error",
      });
      return null;
    }
  };

  const visibleProblems =
    problems.length > 6
      ? [...problems.slice(0, 6), `另有 ${problems.length - 6} 条问题…`]
      : problems;

  return (
    <div>
      {/* 顶栏（原型 .topbar）：品牌 + 面包屑 + 主题切换 + 返回工作台 */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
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
            导入试题
          </h1>
          <div className="ml-auto flex items-center gap-2">
            <Button
              variant="ghost"
              className={ghostSmClass}
              render={<Link to="/questions" />}
            >
              返回题库
            </Button>
            <ColorSchemeSwitcher />
          </div>
        </div>
      </header>

      {/* 原型 .imp-grid：左 1.6fr 录入区 + 右 320px 起的侧栏，窄屏折单列 */}
      <main className="mx-auto grid w-full max-w-280 grid-cols-1 items-start gap-6.5 px-5 pt-5 pb-12 sm:px-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(320px,0.9fr)]">
        <section className="min-w-0">
          {/* 原型 .imp-tabs：方式切换 */}
          <div className="mb-4 flex flex-wrap gap-2 border-b border-border pb-3">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className={impTabClass(tab === item.id)}
                onClick={() => setTab(item.id)}
              >
                <span className="font-mono text-[10px] tracking-[.06em] opacity-55">
                  {item.idx}
                </span>
                {item.label}
              </button>
            ))}
          </div>

          {/* JSON 批量导入 */}
          {tab === "json" ? (
            <div className="flex flex-col gap-4">
              <p className="max-w-[62ch] text-xs/loose text-muted-foreground">
                粘贴 JSON 数组（或单个对象）。必填字段：
                <code className="rounded-[2px] bg-muted px-1.25 py-0.5 font-mono text-xs text-foreground-soft">
                  type
                </code>
                （single / multiple / judge / blank）、
                <code className="rounded-[2px] bg-muted px-1.25 py-0.5 font-mono text-xs text-foreground-soft">
                  stem
                </code>
                、
                <code className="rounded-[2px] bg-muted px-1.25 py-0.5 font-mono text-xs text-foreground-soft">
                  options
                </code>
                、
                <code className="rounded-[2px] bg-muted px-1.25 py-0.5 font-mono text-xs text-foreground-soft">
                  answer
                </code>
                ，可选
                <code className="rounded-[2px] bg-muted px-1.25 py-0.5 font-mono text-xs text-foreground-soft">
                  analysis
                </code>
                。判断题可不带 options、答案写 true / false / 正确 /
                错误均可；解析成功后替换右侧待导入列表，单次最多 {IMPORT_MAX}{" "}
                题。
              </p>
              <textarea
                value={jsonText}
                spellCheck={false}
                aria-label="JSON 题目内容"
                placeholder={`[\n  {\n    "type": "single",\n    "stem": "HTTP 状态码 301 表示什么？",\n    "options": [{ "k": "A", "t": "请求成功" }, { "k": "B", "t": "永久重定向" }],\n    "answer": ["B"],\n    "analysis": "301 是永久重定向，302 才是临时重定向。"\n  }\n]`}
                onChange={(event) => setJsonText(event.target.value)}
                className="min-h-[272px] rounded-lg border border-border bg-card p-3 text-[13px]/relaxed text-foreground outline-none transition-colors placeholder:text-faint hover:border-border-strong focus:border-brand focus:ring-[3px] focus:ring-brand/10"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="ghost"
                  className={quietSmClass}
                  onClick={() => {
                    setJsonText(SAMPLE_JSON);
                    setProblems([]);
                  }}
                >
                  填入示例
                </Button>
                <Button
                  variant="ghost"
                  className={quietSmClass}
                  onClick={() => {
                    setJsonText("");
                    setProblems([]);
                  }}
                >
                  清空输入
                </Button>
                <Button
                  className="ml-auto h-9 sm:h-9 px-3.5 text-xs! tracking-[.04em]"
                  onClick={handleParse}
                >
                  解析并加入待导入
                </Button>
              </div>
              {visibleProblems.length ? (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs/relaxed text-destructive">
                  {visibleProblems.map((problem) => (
                    <p key={problem}>· {problem}</p>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <ManualForm
              pendingCount={pending.length}
              onAdd={handleAddManual}
            />
          )}
        </section>

        <ImportAside
          banks={banks}
          target={target}
          onTargetChange={setTarget}
          pending={pending}
          onRemove={(index) =>
            setPending((prev) => prev.filter((_, i) => i !== index))
          }
          onClear={() => {
            setPending([]);
            hideDone();
          }}
          committing={committing}
          onCommit={() => void handleCommit()}
          onCreateBank={handleCreateBank}
          done={done}
        />
      </main>
    </div>
  );
}

function PendingPage() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <p className="font-mono text-xs text-muted-foreground">载入导入页…</p>
    </div>
  );
}

function ErrorPage({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : String(error);

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-2 px-6">
      <h1 className="font-heading text-lg font-semibold">导入页没能载入</h1>
      <p className="text-sm text-muted-foreground">{message}</p>
      <p className="font-mono text-[11px] text-faint">
        确认后端在跑：cd server && bun run dev（默认 9901）
      </p>
    </div>
  );
}
