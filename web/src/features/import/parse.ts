/**
 * 导入页（/import）共享逻辑：JSON 解析校验、待导入草稿表示、提交体转换。
 * 与原型 design/assets/js/import.js 的 parseJSON 对齐，但校验口径跟服务端
 * schemas/question.ts 的 normalizeQuestion 对齐（选择题 2–8 项、单选恰好 1 个
 * 答案、多选至少 2 个；判断题不带选项、答案是 [true]/[false]）。
 */
import type { QuestionType } from '../../lib/format'
import type { QuestionInput } from '../../api/client'

/** 待导入题目的统一草稿：判断题合成 T/F 两项、填空题 options 为空且答案存文本 */
export type PendingQuestion = {
  type: QuestionType
  stem: string
  analysis: string
  options: { key: string; text: string }[]
  answerKeys: string[]
}

export type ParseResult = {
  /** 不合法条目的问题清单（每条一条，形如「第 N 条 …」） */
  problems: string[]
  /** 校验通过的题目（未通过的不进列表） */
  items: PendingQuestion[]
}

/** 服务端单次导入上限（importQuestionsBody 的 items max） */
export const IMPORT_MAX = 200

const JUDGE_TRUE = new Set(['t', 'true', '正确', '对', '√'])
const JUDGE_FALSE = new Set(['f', 'false', '错误', '错', '×'])

/** 判断题答案宽容解析：布尔 / T F / true false / 正确 错误 都收，认不出返回 null */
function toJudgeBoolean(raw: unknown): boolean | null {
  if (typeof raw === 'boolean') return raw
  if (typeof raw === 'number') return raw === 1 ? true : raw === 0 ? false : null
  if (typeof raw !== 'string') return null
  const value = raw.trim().toLowerCase()
  if (JUDGE_TRUE.has(value)) return true
  if (JUDGE_FALSE.has(value)) return false
  return null
}

interface RawOption {
  key?: unknown
  text?: unknown
  k?: unknown
  t?: unknown
}

/** 选项兼容 { key, text } 与 { k, t } 两种写法，归一成 { key, text } */
function normalizeOption(raw: RawOption, nth: number, label: string): { key: string; text: string } | string {
  if (!raw || typeof raw !== 'object') return `${label}第 ${nth} 个选项不是对象`
  const key = String(raw.key ?? raw.k ?? '').trim().toUpperCase()
  const text = String(raw.text ?? raw.t ?? '').trim()
  if (!key || !text) return `${label}第 ${nth} 个选项的 key/text（或 k/t）不能为空`
  return { key, text }
}

/**
 * 解析粘贴进来的 JSON 数组（或单个对象）。逐条校验，坏条目只记问题不中断
 * 好条目——与原型一致；服务端最终还会整体再校一遍（任何一条不合法则整体失败）。
 */
export function parseJsonQuestions(text: string): ParseResult {
  const problems: string[] = []
  const items: PendingQuestion[] = []

  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (error) {
    return { problems: [`JSON 解析失败：${error instanceof Error ? error.message : String(error)}`], items: [] }
  }
  const list: unknown[] = Array.isArray(raw) ? raw : [raw]

  let skippedByLimit = 0
  for (const [index, entry] of list.entries()) {
    const n = index + 1
    const label = `第 ${n} 条`

    if (items.length >= IMPORT_MAX) {
      skippedByLimit += 1
      continue
    }
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      problems.push(`${label}不是对象`)
      continue
    }
    const item = entry as Record<string, unknown>

    // 'text' 是原型的填空写法，作为 'blank' 的别名接受
    const rawType = typeof item.type === 'string' ? item.type : ''
    const type = rawType === 'text' ? 'blank' : rawType
    if (!(type === 'single' || type === 'multiple' || type === 'judge' || type === 'blank')) {
      problems.push(`${label} type 非法（single / multiple / judge / blank）`)
      continue
    }

    if (typeof item.stem !== 'string' || !item.stem.trim()) {
      problems.push(`${label}缺少题干 stem`)
      continue
    }
    const stem = item.stem.trim()
    if (stem.length > 2000) {
      problems.push(`${label}题干超过 2000 字`)
      continue
    }

    const analysis = typeof item.analysis === 'string' && item.analysis.trim() ? item.analysis.trim() : ''

    if (type === 'judge') {
      // 服务端判断题不带选项、答案是 [true/false]；JSON 里给的 options 直接忽略
      const answerRaw = item.answer
      const value = Array.isArray(answerRaw) && answerRaw.length === 1 ? toJudgeBoolean(answerRaw[0]) : null
      if (value === null) {
        problems.push(`${label}判断题答案必须是 [true] / [false]（也接受 "T" / "F" / "正确" / "错误"）`)
        continue
      }
      items.push({
        type,
        stem,
        analysis,
        options: [
          { key: 'T', text: '正确' },
          { key: 'F', text: '错误' },
        ],
        answerKeys: [value ? 'T' : 'F'],
      })
      continue
    }

    if (type === 'blank') {
      const answerRaw = item.answer
      if (
        !Array.isArray(answerRaw) ||
        answerRaw.length === 0 ||
        answerRaw.length > 8 ||
        !answerRaw.every((a) => typeof a === 'string' && a.trim().length > 0)
      ) {
        problems.push(`${label}填空题 answer 必须是非空字符串数组（1–8 空）`)
        continue
      }
      items.push({ type, stem, analysis, options: [], answerKeys: (answerRaw as string[]).map((a) => a.trim()) })
      continue
    }

    // 选择题：options 2–8 项、键不重复；answer 是选项键字符串数组
    const rawOptions = item.options
    if (!Array.isArray(rawOptions) || rawOptions.length === 0) {
      problems.push(`${label}缺少 options`)
      continue
    }
    let optionError: string | null = null
    const options: { key: string; text: string }[] = []
    for (const [optIndex, opt] of rawOptions.entries()) {
      const normalized = normalizeOption(opt as RawOption, optIndex + 1, label)
      if (typeof normalized === 'string') {
        optionError = normalized
        break
      }
      options.push(normalized)
    }
    if (optionError) {
      problems.push(optionError)
      continue
    }
    if (options.length < 2 || options.length > 8) {
      problems.push(`${label}选项数量需在 2–8 之间`)
      continue
    }
    const keys = options.map((option) => option.key)
    const duplicated = keys.find((key, i) => keys.indexOf(key) !== i)
    if (duplicated) {
      problems.push(`${label}选项键重复：${duplicated}`)
      continue
    }

    const answerRaw = item.answer
    if (!Array.isArray(answerRaw) || answerRaw.length === 0 || answerRaw.length > 8) {
      problems.push(`${label}缺少 answer 数组（1–8 个）`)
      continue
    }
    if (!answerRaw.every((a) => typeof a === 'string')) {
      problems.push(`${label}选择题答案必须是选项键字符串数组`)
      continue
    }
    const answer = (answerRaw as string[]).map((a) => a.trim().toUpperCase())
    const missing = answer.filter((a) => !keys.includes(a))
    if (missing.length) {
      problems.push(`${label}答案 ${missing.join('、')} 不在选项里`)
      continue
    }
    if (type === 'single' && answer.length !== 1) {
      problems.push(`${label}单选题只能有一个正确答案`)
      continue
    }
    if (type === 'multiple' && answer.length < 2) {
      problems.push(`${label}多选题至少要有两个正确答案`)
      continue
    }

    items.push({ type, stem, analysis, options, answerKeys: answer })
  }

  if (skippedByLimit) problems.push(`超出单次导入上限 ${IMPORT_MAX} 题，另有 ${skippedByLimit} 条未加入`)
  return { problems, items }
}

/** 「填入示例」的样例数据（原型 SAMPLE） */
export const SAMPLE_JSON = JSON.stringify(
  [
    {
      type: 'single',
      stem: 'HTTP 状态码 404 表示什么？',
      options: [
        { k: 'A', t: '请求成功' },
        { k: 'B', t: '资源不存在' },
        { k: 'C', t: '服务器内部错误' },
        { k: 'D', t: '权限不足' },
      ],
      answer: ['B'],
      analysis: '404 Not Found 表示服务器能响应，但找不到对应资源；403 才是权限不足。',
    },
    {
      type: 'judge',
      stem: 'HTTP 是无状态协议。',
      answer: ['正确'],
    },
  ],
  null,
  2,
)

/** 把待导入草稿转成服务端契约的提交体（判断题转布尔、填空题不带 options） */
export function toImportItems(pending: PendingQuestion[]): QuestionInput[] {
  return pending.map((question) => {
    const base = {
      type: question.type,
      stem: question.stem,
      ...(question.analysis ? { analysis: question.analysis } : {}),
    }
    if (question.type === 'judge') {
      return { ...base, answer: [question.answerKeys[0] !== 'F'] }
    }
    if (question.type === 'blank') {
      return { ...base, answer: question.answerKeys }
    }
    return {
      ...base,
      options: question.options.map((option) => ({ key: option.key, text: option.text })),
      answer: question.answerKeys,
    }
  })
}
