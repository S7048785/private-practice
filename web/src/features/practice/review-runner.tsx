import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import type { PracticeItem, PracticeRecordDetail } from "../../api/client";
import {
  postApiPracticesPrepare,
  postApiSheets,
  putApiQuestionsByIdStar,
} from "../../api/client";
import { unwrap } from "../../api/helpers";
import { Button } from "../../components/ui/button";
import { toastManager } from "../../components/ui/toast";
import { AddSheetDialog } from "../questions/add-sheet-dialog";
import { startPracticeSession } from "../../lib/practice-session";
import { ResultSheet } from "./result-sheet";
import { ReviewPanel } from "./review-panel";
import { sortReviewItems, statusOf, submittedAt } from "./review-shared";
import { ghostSmClass, solidSmClass } from "./shared";

/** 回看页主体：左侧成绩答题卡 + 右侧逐题对错与解析 */
export function ReviewRunner({ record }: { record: PracticeRecordDetail }) {
  const router = useRouter();
  const items = useMemo(() => sortReviewItems(record.items), [record.items]);
  const statuses = useMemo(() => items.map(statusOf), [items]);

  const [index, setIndex] = useState(0);
  const [starredOverrides, setStarredOverrides] = useState<
    Record<string, boolean>
  >({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [creatingSheet, setCreatingSheet] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const panelRef = useRef<HTMLElement>(null);

  const correct = statuses.filter((status) => status === "right").length;
  const wrong = statuses.filter((status) => status === "wrong").length;
  const blank = statuses.filter((status) => status === "blank").length;
  const current = items[index];
  const currentStatus = statuses[index] ?? "blank";

  // 题目被删（starred=null）时既不能收藏，也不能重新组卷
  const liveIds = useMemo(
    () => [
      ...new Set(
        items
          .filter((item) => item.starred !== null)
          .map((item) => item.questionId),
      ),
    ],
    [items],
  );

  function goto(nextIndex: number) {
    if (nextIndex < 0 || nextIndex >= items.length) return;
    setIndex(nextIndex);
    if (window.innerWidth < 960) {
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  async function toggleStar(item: PracticeItem) {
    try {
      const result = unwrap(
        await putApiQuestionsByIdStar({ path: { id: item.questionId } }),
      );
      setStarredOverrides((prev) => ({
        ...prev,
        [item.questionId]: Boolean(result.starred),
      }));
    } catch (error) {
      toastManager.add({
        title: "收藏操作失败",
        description: error instanceof Error ? error.message : undefined,
        type: "error",
      });
    }
  }

  async function replay() {
    if (replaying) return;
    if (!liveIds.length) {
      toastManager.add({
        title: "这场练习的题目都已删除，无法重刷",
        type: "error",
      });
      return;
    }
    setReplaying(true);
    try {
      const prepared = unwrap(
        await postApiPracticesPrepare({
          body: { questionIds: liveIds, name: record.name ?? undefined },
        }),
      );
      startPracticeSession(prepared.name, prepared.items);
      await router.navigate({ to: "/practice" });
    } catch (error) {
      setReplaying(false);
      toastManager.add({
        title: "重新组卷失败",
        description: error instanceof Error ? error.message : undefined,
        type: "error",
      });
    }
  }

  async function createSheet(name: string) {
    if (creatingSheet || !liveIds.length) return;
    setCreatingSheet(true);
    try {
      unwrap(await postApiSheets({ body: { name, questionIds: liveIds } }));
      setSheetOpen(false);
      toastManager.add({
        title: `已创建题表「${name}」，共 ${liveIds.length} 题`,
        type: "success",
      });
    } catch (error) {
      toastManager.add({
        title: "创建题表失败",
        description: error instanceof Error ? error.message : undefined,
        type: "error",
      });
    } finally {
      setCreatingSheet(false);
    }
  }

  // ← → 翻题（与原型一致：左边界停住，右边界不循环，按钮才循环）
  useEffect(() => {
    if (sheetOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goto(index - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goto(index + 1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [index, items.length, sheetOpen]);

  if (!current) return null;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex min-h-13.5 w-full max-w-310 flex-wrap items-center gap-3 px-5 py-1.5 sm:px-8">
          <Link
            to="/"
            className="flex flex-none items-center gap-2.5"
          >
            <span
              aria-hidden
              className="grid grid-cols-2 gap-0.75 rounded-md border border-border-strong p-1.25"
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

          <h1 className="hidden max-w-[32ch] truncate font-heading text-sm font-semibold tracking-[.04em] min-[720px]:block">
            {record.name ?? "答题总结"}
          </h1>

          <div className="ml-auto flex items-center gap-2">
            <Button
              variant="ghost"
              className={ghostSmClass}
              render={<Link to="/" />}
            >
              返回首页
            </Button>
            <Button
              variant="ghost"
              className={ghostSmClass}
              onClick={() => setSheetOpen(true)}
              disabled={!liveIds.length}
            >
              加入题表
            </Button>
            <Button
              className={solidSmClass}
              onClick={() => void replay()}
              loading={replaying}
              disabled={!liveIds.length}
            >
              重新刷题
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-310 grid-cols-1 items-start gap-4 px-5 pt-5 pb-16 sm:px-8 min-[960px]:grid-cols-[308px_minmax(0,1fr)] min-[960px]:gap-4 min-[960px]:pt-6">
        <ResultSheet
          items={items}
          statuses={statuses}
          index={index}
          accuracy={record.accuracy}
          correct={correct}
          wrong={wrong}
          blank={blank}
          submitted={submittedAt(record.createdAt)}
          onJump={goto}
        />

        <ReviewPanel
          item={current}
          index={index}
          total={items.length}
          status={currentStatus}
          starred={starredOverrides[current.questionId] ?? current.starred}
          onToggleStar={() => void toggleStar(current)}
          onPrev={() => goto(index - 1)}
          onNext={() => goto(index === items.length - 1 ? 0 : index + 1)}
          panelRef={panelRef}
        />
      </main>

      <AddSheetDialog
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        questionCount={liveIds.length}
        creating={creatingSheet}
        onCreate={(name) => void createSheet(name)}
        description={
          <>
            把本次练习的{" "}
            <b className="font-medium text-foreground">{liveIds.length}</b>{" "}
            道题打包成一张新题表，方便以后整表复刷。
          </>
        }
      />
    </>
  );
}
