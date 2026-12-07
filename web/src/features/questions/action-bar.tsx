import { useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "../../components/ui/dialog";
import { Button } from "../../components/ui/button";
import { XIcon } from "lucide-react";
import { dangerSmClass, ghostSmClass, accentClass } from "./shared";

export interface ActionBarProps {
  pickedCount: number;
  /** 已选题目来自几个题库（从已加载缓存的题算，跨页勾选未加载的不计） */
  bankCount: number;
  /** 已选题目 id（勾选顺序），删除时原样交给 onDelete */
  pickedIds: string[];
  onViewSelected: () => void;
  /** 确认删除后回调 */
  onDelete: (ids: string[]) => void;
  onAddSheet: () => void;
  onPractice: () => void;
  /** 立即练习进行中（组卷请求未返回） */
  practicing: boolean;
}

/** 底部操作条（原型 .actionbar）：fixed 吸底 + 删除二次确认 */
export function ActionBar({
  pickedCount,
  bankCount,
  pickedIds,
  onViewSelected,
  onDelete,
  onAddSheet,
  onPractice,
  practicing,
}: ActionBarProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-45 border-t border-border bg-background/92 backdrop-blur-xl">
        <div className="mx-auto flex min-h-16 w-full max-w-310 flex-wrap items-center gap-3 px-5 py-3 sm:px-8">
          <span className="font-mono text-[13px] text-muted-foreground">
            已选{" "}
            <b className="font-mono text-base font-medium text-foreground">
              {pickedCount}
            </b>{" "}
            题
          </span>
          <Button
            variant="ghost"
            className={ghostSmClass}
            onClick={onViewSelected}
            disabled={!pickedCount}
          >
            查看所选
          </Button>
          <Button
            variant="ghost"
            className={dangerSmClass}
            onClick={() => setConfirmOpen(true)}
            disabled={!pickedCount}
          >
            删除
          </Button>
          <span className="hidden font-mono text-[11px] text-faint sm:inline">
            {pickedCount === 0
              ? "勾选后可批量练习或存入题表"
              : `来自 ${bankCount} 个题库`}
          </span>
          <span className="ml-auto" />
          <Button
            variant="ghost"
            className={ghostSmClass}
            onClick={onAddSheet}
            disabled={!pickedCount}
          >
            加入题表
          </Button>
          <Button
            className={accentClass}
            onClick={onPractice}
            disabled={!pickedCount || practicing}
            loading={practicing}
          >
            立即练习
          </Button>
        </div>
      </div>

      {/* 删除二次确认（原型 PBUI.confirm，danger 案） */}
      <Dialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
      >
        <DialogPopup
          className="max-w-110 rounded-[12px] border-input [box-shadow:var(--pb-shadow-3)]"
          showCloseButton={false}
        >
          <DialogHeader className="flex-row items-start justify-between border-b border-border pb-4">
            <div className="flex flex-col gap-0.5">
              <DialogTitle className="font-heading text-lg font-semibold tracking-wide">
                删除 {pickedCount} 道题？
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                这些题会从题库与收藏中移除，删除后不可恢复。
              </DialogDescription>
            </div>
            <DialogClose
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="关闭"
                  className="size-9 sm:size-9"
                />
              }
            >
              <XIcon />
            </DialogClose>
          </DialogHeader>
          <DialogFooter className="bg-muted/40 sm:items-center">
            <DialogClose
              render={
                <Button
                  variant="outline"
                  className="h-11 sm:h-11 px-4.5"
                />
              }
            >
              取消
            </DialogClose>
            <Button
              className="h-11 sm:h-11 px-4.5"
              variant="destructive"
              onClick={() => {
                setConfirmOpen(false);
                onDelete(pickedIds);
              }}
            >
              删除
            </Button>
          </DialogFooter>
        </DialogPopup>
      </Dialog>
    </>
  );
}
