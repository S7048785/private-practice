import { z } from 'zod'
import { normalizeChoice } from '../lib/grading'
import { unprocessable } from '../lib/http-error'
import type { AnswerValue, Familiarity, OptionItem, QuestionType } from '../types'
import { idListSchema, idSchema } from './common'

export const questionTypeSchema = z.enum(['single', 'multiple', 'judge', 'blank'])
export type QuestionTypeSchema = z.infer<typeof questionTypeSchema>

/** 选项同时接受 { key, text } 与原型导入 JSON 的 { k, t } 两种写法 */
const optionShape = z.object({
  key: z.string().trim().min(1).max(4).optional(),
  text: z.string().trim().min(1).max(500).optional(),
  k: z.string().trim().min(1).max(4).optional(),
  t: z.string().trim().min(1).max(500).optional(),
})

/** answer 用 string | boolean 联合：选择题/填空题为字符串数组，判断题为布尔数组 */
const answerValueSchema = z.array(z.union([z.string(), z.boolean()])).min(1).max(8)

export const questionShape = z.object({
  type: questionTypeSchema,
  stem: z.string().trim().min(1, '题干不能为空').max(2000),
  options: z.array(optionShape).max(8).optional(),
  answer: answerValueSchema,
  analysis: z.string().trim().max(5000).optional(),
  tags: z.array(z.string().trim().min(1).max(24)).max(10).optional(),
  familiarity: z.number().int().min(0).max(4).optional(),
  starred: z.boolean().optional(),
})

export type QuestionShape = z.infer<typeof questionShape>

export type QuestionDraft = {
  type: QuestionType
  stem: string
  options: OptionItem[]
  answer: AnswerValue
  analysis: string | null
  tags: string[] | null
  familiarity?: Familiarity
  starred?: boolean
}

const normalizeTags = (tags?: string[]): string[] | null => {
  if (!tags || tags.length === 0) return null
  return [...new Set(tags.map((t) => t.trim()).filter(Boolean))]
}

/** 跨字段校验 + 归一化，四种题型各走一条分支 */
export function normalizeQuestion(input: QuestionShape): QuestionDraft {
  const base = {
    stem: input.stem.trim(),
    analysis: input.analysis?.trim() ? input.analysis.trim() : null,
    tags: normalizeTags(input.tags),
    ...(input.familiarity !== undefined ? { familiarity: input.familiarity as Familiarity } : {}),
    ...(input.starred !== undefined ? { starred: input.starred } : {}),
  }

  if (input.type === 'judge') {
    if (input.options && input.options.length > 0) {
      throw unprocessable('判断题不需要选项，options 请留空')
    }
    const answer = input.answer
    if (answer.length !== 1 || typeof answer[0] !== 'boolean') {
      throw unprocessable('判断题答案必须是 [true] 或 [false]')
    }
    return { ...base, type: 'judge', options: [], answer: [answer[0]] }
  }

  if (input.type === 'blank') {
    if (input.options && input.options.length > 0) {
      throw unprocessable('填空题不需要选项，options 请留空')
    }
    if (!input.answer.every((a) => typeof a === 'string' && a.trim().length > 0)) {
      throw unprocessable('填空题答案必须是字符串数组，且每空不能为空')
    }
    const answer = (input.answer as string[]).map((a) => a.trim())
    return { ...base, type: 'blank', options: [], answer }
  }

  // 选择题（single / multiple）
  const options: OptionItem[] = (input.options ?? []).map((o) => {
    const key = (o.key ?? o.k ?? '').trim().toUpperCase()
    const text = (o.text ?? o.t ?? '').trim()
    if (!key || !text) throw unprocessable('选项需要 key/text（或 k/t），且都不能为空')
    return { key, text }
  })
  if (options.length < 2 || options.length > 8) throw unprocessable('选项数量需在 2–8 之间')

  const keys = options.map((o) => o.key)
  const duplicated = keys.find((k, i) => keys.indexOf(k) !== i)
  if (duplicated) throw unprocessable(`选项键重复：${duplicated}`)

  if (input.answer.some((a) => typeof a !== 'string')) {
    throw unprocessable('选择题答案必须是选项键字符串数组')
  }
  const answer = normalizeChoice(input.answer as string[])
  const missing = answer.filter((a) => !keys.includes(a))
  if (missing.length) throw unprocessable(`答案 ${missing.join('、')} 不在选项里`)

  if (input.type === 'single' && answer.length !== 1) {
    throw unprocessable('单选题只能有一个正确答案')
  }
  if (input.type === 'multiple' && answer.length < 2) {
    throw unprocessable('多选题至少要有两个正确答案')
  }

  return { ...base, type: input.type, options, answer }
}

export const importQuestionsBody = z.object({
  bankId: idSchema,
  items: z.array(questionShape).min(1, '至少要有一条题目').max(200),
})

export const updateQuestionBody = z
  .object({
    bankId: idSchema.optional(),
    type: questionTypeSchema.optional(),
    stem: z.string().trim().min(1).max(2000).optional(),
    options: z.array(optionShape).max(8).optional(),
    answer: answerValueSchema.optional(),
    analysis: z.string().trim().max(5000).optional(),
    tags: z.array(z.string().trim().min(1).max(24)).max(10).optional(),
    familiarity: z.number().int().min(0).max(4).optional(),
    starred: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, '至少需要一个要修改的字段')

export const starBody = z.object({
  starred: z.boolean().optional(),
})

export const deleteQuestionsBody = z.object({
  ids: idListSchema,
})

/**
 * 题目分页查询。
 * 必选：page（页码，从 1 开始）、size（每页条数，1–100）。
 * 可选：bankId 题库、sheetId 题表、types 题型（CSV）、q 关键字、starred 仅看收藏、tag 标签。
 * 刻意不给默认值 —— 分页参数缺失时应当明确报 422，而不是悄悄按第 1 页处理。
 */
export const questionListQuery = z.object({
  page: z.coerce
    .number({ error: '页码必填，且必须是 ≥1 的整数' })
    .int()
    .min(1, '页码从 1 开始'),
  size: z.coerce
    .number({ error: '每页条数必填，且必须是 1–100 的整数' })
    .int()
    .min(1, '每页条数至少为 1')
    .max(100, '每页最多 100 条'),
  bankId: z.string().trim().min(1).optional(),
  sheetId: z.string().trim().min(1).optional(),
  types: z
    .string()
    .optional()
    .transform((s) => (s ? s.split(',').map((v) => v.trim()).filter(Boolean) : [])),
  starred: z.enum(['1', '0', 'true', 'false']).optional(),
  /** 题干关键字 */
  q: z.string().trim().max(100).optional(),
  /** 知识点标签（JSON 数组上的 LIKE 匹配，命中子串） */
  tag: z.string().trim().max(24).optional(),
})
