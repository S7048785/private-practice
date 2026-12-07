import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from '../../components/ui/dialog';
import { Button } from '../../components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '../../components/ui/toggle-group';
import { XIcon, PlusIcon } from 'lucide-react';
import type { Question } from '../../api/client';
import { patchApiQuestionsById } from '../../api/client';
import { unwrap } from '../../api/helpers';
import type { QuestionType } from '../../lib/format';
import { TYPE_LABEL } from '../../lib/format';
import { chipClass, fieldLabelClass } from './shared';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

type EditOption = { key: string; text: string };

type EditState = {
  type: QuestionType;
  stem: string;
  analysis: string;
  /** 选择题的选项（判断题固定 正确/错误 两项、填空题为空） */
  options: EditOption[];
  /** 以选项键表达的正确答案（判断题为 T/F，保存时转成 boolean） */
  answerKeys: Set<string>;
  /** 填空题的参考答案 */
  textAnswer: string;
};

/** 从一道题还原编辑器状态（原型 openEdit） */
function toEditState(question: Question): EditState {
  const type = question.type;
  if (type === 'blank') {
    return {
      type,
      stem: question.stem,
      analysis: question.analysis ?? '',
      options: [],
      answerKeys: new Set(),
      textAnswer: question.answer.map((a) => String(a)).join(' · '),
    };
  }
  if (type === 'judge') {
    // 服务端判断题没有 options，编辑器里合成 正确/错误 两行供点亮
    return {
      type,
      stem: question.stem,
      analysis: question.analysis ?? '',
      options: [
        { key: 'T', text: '正确' },
        { key: 'F', text: '错误' },
      ],
      answerKeys: new Set([question.answer[0] === false ? 'F' : 'T']),
      textAnswer: '',
    };
  }
  return {
    type,
    stem: question.stem,
    analysis: question.analysis ?? '',
    options: question.options.map((o) => ({ key: o.key, text: o.text })),
    answerKeys: new Set(question.answer.map((a) => String(a))),
    textAnswer: '',
  };
}

export interface EditQuestionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  question: Question | null;
  bankName?: string;
  onSaved: () => void;
}

/** 编辑试题弹窗（原型 #modal-edit），保存走 PATCH /api/questions/:id */
export function EditQuestionDialog({
  open,
  onOpenChange,
  question,
  bankName,
  onSaved,
}: EditQuestionDialogProps) {
  const [edit, setEdit] = useState<EditState | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // 打开时按当前题初始化（原型 openEdit）
  useEffect(() => {
    if (open && question) {
      setEdit(toEditState(question));
      setProblems([]);
    }
    if (!open) setEdit(null);
  }, [open, question]);

  if (!edit) return null;

  const isText = edit.type === 'blank';
  const isJudge = edit.type === 'judge';

  /** 选项键保持连续：A B C D E F（原型 rekey） */
  const rekey = (options: EditOption[]): EditOption[] =>
    options.map((option, index) => ({ key: LETTERS[index]!, text: option.text }));

  const setType = (next: QuestionType) => {
    if (next === edit.type) return;
    setEdit((prev) => {
      if (!prev) return prev;
      const oldKeys = prev.options.map((o) => o.key);
      const answerIndexes = [...prev.answerKeys]
        .map((key) => oldKeys.indexOf(key))
        .filter((index) => index > -1);

      if (next === 'blank') {
        // 切到填空：清掉选项，参考答案沿用输入框里的旧值没有意义，置空重填
        return { ...prev, type: next, options: [], answerKeys: new Set(), textAnswer: '' };
      }

      if (next === 'judge') {
        // 原答案落在第 2 个选项（B）上视为「错误」，否则「正确」
        const firstKey = answerIndexes.length ? oldKeys[answerIndexes[0]!] : null;
        return {
          ...prev,
          type: next,
          options: [
            { key: 'T', text: '正确' },
            { key: 'F', text: '错误' },
          ],
          answerKeys: new Set([firstKey === 'B' ? 'F' : 'T']),
        };
      }

      // 切回选择题：没有选项（从填空/判断过来）先补四个空位
      const options = prev.options.length
        ? rekey(prev.options)
        : ['A', 'B', 'C', 'D'].map((key) => ({ key, text: '' }));
      const answerKeys = new Set(
        answerIndexes
          .map((index) => LETTERS[index]!)
          .filter(Boolean)
          .slice(0, next === 'single' ? 1 : 6),
      );
      if (!answerKeys.size && options.length) answerKeys.add('A');
      return { ...prev, type: next, options, answerKeys };
    });
  };

  const toggleMark = (key: string) => {
    setEdit((prev) => {
      if (!prev) return prev;
      if (prev.type === 'multiple') {
        const answerKeys = new Set(prev.answerKeys);
        if (answerKeys.has(key)) answerKeys.delete(key);
        else answerKeys.add(key);
        return { ...prev, answerKeys };
      }
      // 单选 / 判断：点亮一个即替换
      return { ...prev, answerKeys: new Set([key]) };
    });
  };

  const addOption = () => {
    setEdit((prev) => {
      if (!prev) return prev;
      if (prev.options.length >= LETTERS.length) return prev; // 上限 6 个
      const key = LETTERS[prev.options.length]!;
      return { ...prev, options: [...prev.options, { key, text: '' }] };
    });
  };

  const removeOption = (key: string) => {
    setEdit((prev) => {
      if (!prev || prev.type === 'judge' || prev.options.length <= 2) return prev;
      const index = prev.options.findIndex((option) => option.key === key);
      if (index < 0) return prev;

      const oldKeys = prev.options.map((option) => option.key);
      // 正确答案按位置迁移：删除位之后的索引左移一位
      const keptIndexes = [...prev.answerKeys]
        .map((answer) => oldKeys.indexOf(answer))
        .filter((i) => i > -1 && i !== index)
        .map((i) => (i > index ? i - 1 : i));

      const options = rekey(prev.options.filter((_, i) => i !== index));
      return {
        ...prev,
        options,
        answerKeys: new Set(keptIndexes.map((i) => LETTERS[i]!).filter(Boolean)),
      };
    });
  };

  const save = async () => {
    if (!question || saving) return;
    const stem = edit.stem.trim();
    const analysis = edit.analysis.trim();
    const textAnswer = edit.textAnswer.trim();
    const list: string[] = [];

    if (!stem) list.push('题干不能为空');
    if (isText) {
      if (!textAnswer) list.push('填空题的参考答案不能为空');
    } else {
      const blankOption = edit.options.find((option) => !option.text.trim());
      if (blankOption) list.push(`选项 ${blankOption.key} 的内容为空`);
      if (edit.options.length < 2) list.push('选择题至少要有两个选项');
      if (!edit.answerKeys.size) list.push('至少要选一个正确答案');
      // 与服务端对齐：单选恰好 1 个、多选至少 2 个
      if (edit.type === 'single' && edit.answerKeys.size > 1) {
        list.push('单选题只能有一个正确答案');
      }
      if (edit.type === 'multiple' && edit.answerKeys.size < 2) {
        list.push('多选题至少要有两个正确答案');
      }
    }
    if (list.length) {
      setProblems(list);
      return;
    }

    setSaving(true);
    try {
      // 按服务端契约组装 PATCH 请求体：
      // - 判断题不带 options，答案转成 [true/false]
      // - 填空题不带 options，答案是字符串数组
      const body =
        edit.type === 'judge'
          ? {
              type: 'judge' as const,
              stem,
              analysis,
              answer: [edit.answerKeys.has('T')],
            }
          : isText
            ? { type: 'blank' as const, stem, analysis, answer: [textAnswer] }
            : {
                type: edit.type,
                stem,
                analysis,
                options: edit.options.map((option) => ({
                  key: option.key,
                  text: option.text.trim(),
                })),
                answer: edit.options
                  .map((option) => option.key)
                  .filter((key) => edit.answerKeys.has(key)),
              };

      unwrap(
        await patchApiQuestionsById({ path: { id: question.id }, body }),
      );
      onOpenChange(false);
      onSaved();
    } catch (error) {
      setProblems([
        error instanceof Error ? error.message : '保存失败，请稍后再试',
      ]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup
        className="max-w-[640px] rounded-[12px] border-input [box-shadow:var(--pb-shadow-3)]"
        showCloseButton={false}
      >
        <DialogHeader className="flex-row items-start justify-between border-b border-border pb-4">
          <div className="flex flex-col gap-0.5">
            <DialogTitle className="font-heading text-lg font-semibold tracking-wide">
              编辑试题
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {bankName ? `${bankName} · ` : ''}修改会立即生效。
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

        {/* 原型 #modal-edit .modal-body：字段多，间距收紧到 16px */}
        <div className="max-h-[65dvh] space-y-4 overflow-y-auto p-6">
          <div>
            <span className={fieldLabelClass}>题型</span>
            <ToggleGroup
              value={[edit.type]}
              onValueChange={(next) => {
                const value = next[0];
                if (typeof value === 'string') setType(value as QuestionType);
              }}
              className="flex flex-wrap gap-2"
            >
              {(Object.keys(TYPE_LABEL) as QuestionType[]).map((type) => (
                <ToggleGroupItem key={type} value={type} className={chipClass}>
                  {TYPE_LABEL[type]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className={fieldLabelClass}>题干</span>
            <textarea
              value={edit.stem}
              onChange={(event) =>
                setEdit((prev) => prev && { ...prev, stem: event.target.value })
              }
              className="min-h-[76px] rounded-lg border border-border bg-card p-3 text-[13px]/relaxed text-foreground outline-none transition-colors placeholder:text-faint hover:border-border-strong focus:border-brand focus:ring-[3px] focus:ring-brand/10"
            />
          </label>

          {!isText ? (
            <div>
              <span className={fieldLabelClass}>
                选项与正确答案（点亮左侧字母即为答案）
              </span>
              <div className="mt-0.5 flex flex-col gap-2">
                {edit.options.map((option) => {
                  // 判断题选项固定，不允许删除
                  const lock = isJudge || edit.options.length <= 2;
                  return (
                    <div
                      key={option.key}
                      className="grid grid-cols-[34px_minmax(0,1fr)_30px] items-center gap-2"
                    >
                      <button
                        type="button"
                        aria-pressed={edit.answerKeys.has(option.key)}
                        aria-label={`把 ${option.key} 设为正确答案`}
                        onClick={() => toggleMark(option.key)}
                        className="grid size-8 place-items-center rounded-full border font-mono text-xs transition-colors not-data-pressed:border-border-strong not-data-pressed:text-muted-foreground not-data-pressed:hover:border-success not-data-pressed:hover:text-success data-pressed:border-success data-pressed:bg-success data-pressed:text-card dark:data-pressed:text-background"
                      >
                        {option.key}
                      </button>
                      <input
                        value={option.text}
                        placeholder="选项内容"
                        disabled={isJudge}
                        onChange={(event) => {
                          const text = event.target.value;
                          setEdit((prev) => {
                            if (!prev) return prev;
                            return {
                              ...prev,
                              options: prev.options.map((item) =>
                                item.key === option.key ? { ...item, text } : item,
                              ),
                            };
                          });
                        }}
                        className="min-h-[38px] rounded-lg border border-border bg-card px-3 text-[13px] text-foreground outline-none transition-colors placeholder:text-faint hover:border-border-strong focus:border-brand focus:ring-[3px] focus:ring-brand/10 disabled:opacity-70"
                      />
                      <button
                        type="button"
                        aria-label={`删除选项 ${option.key}`}
                        hidden={lock}
                        onClick={() => removeOption(option.key)}
                        className="grid size-[30px] place-items-center rounded-sm text-faint transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <XIcon className="size-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
              {!isJudge ? (
                <Button
                  variant="ghost"
                  onClick={addOption}
                  disabled={edit.options.length >= LETTERS.length}
                  className="mt-1 h-8 sm:h-8 px-2.5 text-xs! border-transparent! bg-transparent! text-foreground-soft shadow-none! inset-shadow-none! hover:bg-transparent! hover:text-foreground"
                >
                  <PlusIcon className="size-3.5" />
                  添加选项
                </Button>
              ) : null}
            </div>
          ) : (
            <label className="flex flex-col gap-1.5">
              <span className={fieldLabelClass}>正确答案（填空题）</span>
              <input
                value={edit.textAnswer}
                placeholder="填写标准答案，如 32"
                onChange={(event) =>
                  setEdit((prev) => prev && { ...prev, textAnswer: event.target.value })
                }
                className="min-h-11 rounded-lg border border-border bg-card px-3 text-[13px] text-foreground outline-none transition-colors placeholder:text-faint hover:border-border-strong focus:border-brand focus:ring-[3px] focus:ring-brand/10"
              />
            </label>
          )}

          <label className="flex flex-col gap-1.5">
            <span className={fieldLabelClass}>解析（可留空）</span>
            <textarea
              value={edit.analysis}
              onChange={(event) =>
                setEdit((prev) => prev && { ...prev, analysis: event.target.value })
              }
              className="min-h-16 rounded-lg border border-border bg-card p-3 text-[13px]/relaxed text-foreground outline-none transition-colors placeholder:text-faint hover:border-border-strong focus:border-brand focus:ring-[3px] focus:ring-brand/10"
            />
          </label>

          {problems.length > 0 ? (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs/relaxed text-destructive">
              {problems.map((problem) => (
                <p key={problem}>· {problem}</p>
              ))}
            </div>
          ) : null}
        </div>

        <DialogFooter className="bg-muted/40 sm:items-center">
          <span className="font-mono text-[11px] text-faint sm:mr-auto">
            {isText ? '参考答案必填' : '答案至少选一个'}
          </span>
          <DialogClose render={<Button variant="ghost" className="h-11 sm:h-11 px-4.5" />}>
            取消
          </DialogClose>
          <Button className="h-11 sm:h-11 px-4.5" loading={saving} onClick={save}>
            保存修改
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
