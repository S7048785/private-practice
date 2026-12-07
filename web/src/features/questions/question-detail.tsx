import { PencilIcon, StarIcon } from "lucide-react";
import type { Question } from "../../api/client";
import { TypeTag } from "../../components/type-tag";
import { tagClass } from "./shared";

export interface QuestionDetailProps {
  question: Question | null;
  bankName?: string;
  onToggleStar: (id: string) => void;
  onEdit: (question: Question) => void;
}

/** 答案文本：判断题 true/false → 正确/错误；其余按选项键或原文用 · 连接 */
export function answerText(question: Question): string {
  if (question.type === "judge") {
    return question.answer[0] === true ? "正确" : "错误";
  }
  return question.answer.map((value) => String(value)).join(" · ");
}

/** 详情卡内容：题干、选项（判断题合成 正确/错误）、答案与解析。右侧详情卡与「查看所选」弹窗共用 */
export function QuestionCardContent({ question }: { question: Question }) {
  // 判断题服务端不存 options，展示时合成 正确/错误 两行
  const options =
    question.type === "judge"
      ? [
          { key: "T", text: "正确" },
          { key: "F", text: "错误" },
        ]
      : question.options;

  return (
    <>
      {/* 原型 .detail-stem：衬线字、1.7 行高 */}
      <p className="font-heading text-[17px]/relaxed tracking-[.02em] text-foreground">
        {question.stem}
      </p>

      {options.length > 0 ? (
        <div className="mt-4 flex flex-col gap-2">
          {options.map((option) => {
            const isAnswer =
              question.type === "judge"
                ? question.answer[0] === (option.key === "T")
                : question.answer.includes(option.key);
            return (
              // 原型 .detail-opt：22px 圆形字母键，正确项绿底
              <div
                key={option.key}
                className={`grid grid-cols-[22px_minmax(0,1fr)] gap-2.5 text-sm/relaxed ${
                  isAnswer ? "text-foreground" : "text-foreground-soft"
                }`}
              >
                <span
                  className={`grid size-5.5 place-items-center rounded-full border font-mono text-xs ${
                    isAnswer
                      ? "border-success bg-success text-card dark:text-background"
                      : "border-border text-muted-foreground"
                  }`}
                >
                  {option.key}
                </span>
                <span>{option.text}</span>
              </div>
            );
          })}
        </div>
      ) : null}

      <div className="mt-5 border-t border-dashed border-border pt-4">
        <h4 className="mb-2 font-mono text-[11px] tracking-[.16em] text-muted-foreground uppercase">
          {question.type === "blank" ? "参考答案" : "正确答案"}
        </h4>
        <p className="font-mono text-[17px] tracking-[.16em] text-success">
          {answerText(question) || "—"}
        </p>
      </div>

      {question.analysis ? (
        <div className="mt-5 border-t border-dashed border-border pt-4">
          <h4 className="mb-2 font-mono text-[11px] tracking-[.16em] text-muted-foreground uppercase">
            解析
          </h4>
          <p className="text-sm/relaxed text-foreground-soft">
            {question.analysis}
          </p>
        </div>
      ) : null}
    </>
  );
}

/** 详情卡（原型 .detail）：题干、选项（判断题合成 正确/错误）、答案与解析 */
export function QuestionDetail({
  question,
  bankName,
  onToggleStar,
  onEdit,
}: QuestionDetailProps) {
  if (!question) {
    return (
      <aside className="sticky rounded-lg border border-border bg-card [box-shadow:var(--pb-shadow-2)]">
        <div className="px-6 py-24 text-center text-sm text-muted-foreground">
          从左侧点一道题，这里会显示题干、选项、答案与解析。
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-live="polite"
      className="sticky overflow-hidden rounded-lg border border-border bg-card [box-shadow:var(--pb-shadow-2)]"
    >
      {/* 原型 .detail-head：paper-sink 34% 叠底 */}
      <div className="flex items-center gap-2 border-b border-border bg-muted/34 px-2 py-2">
        <TypeTag type={question.type} />
        {bankName ? <span className={tagClass}>{bankName}</span> : null}
        <span className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(question)}
            className="inline-flex h-8 items-center gap-1.5 rounded-sm px-2 font-mono text-[11px] tracking-wider text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <PencilIcon className="size-3.5" />
            编辑
          </button>
          <button
            type="button"
            aria-pressed={question.starred}
            onClick={() => onToggleStar(question.id)}
            className="inline-flex h-8 items-center gap-1.5 rounded-sm px-2 font-mono text-[11px] tracking-wider text-muted-foreground transition-colors aria-pressed:text-brand hover:bg-muted aria-pressed:hover:text-brand hover:text-foreground"
          >
            <StarIcon
              className={`size-3.5 ${question.starred ? "fill-current" : ""}`}
            />
            {question.starred ? "已收藏" : "收藏"}
          </button>
        </span>
      </div>

      {/* 原型 .detail-body：max-height 限高 + 内部滚动 */}
      <div className="max-h-[calc(100dvh-260px)] overflow-y-auto px-4 py-3">
        <QuestionCardContent question={question} />
      </div>
    </aside>
  );
}
