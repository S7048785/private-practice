import { z } from 'zod'
import { idListSchema, idSchema } from './common'

const answerValueSchema = z.array(z.union([z.string(), z.boolean()])).max(8).default([])

/**
 * 组卷（不下发答案，只用来进入答题页）。三种入口互斥：
 * sheetId 整表开刷 / questionIds 自选 / 都不给则按 bankId + types + scope 随机抽
 */
export const prepareBody = z
  .object({
    bankId: idSchema.optional(),
    sheetId: idSchema.optional(),
    questionIds: idListSchema.optional(),
    types: z
      .string()
      .optional()
      .transform((s) => (s ? s.split(',').map((v) => v.trim()).filter(Boolean) : [])),
    count: z.coerce.number().int().min(1).max(100).optional(),
    scope: z.enum(['all', 'starred', 'unpracticed']).default('all'),
    name: z.string().trim().max(60).optional(),
  })
  .refine((v) => !(v.sheetId && v.questionIds), 'sheetId 与 questionIds 不能同时给')

/** 交卷：一次写入 record + 明细并判分 */
export const submitPracticeBody = z
  .object({
    name: z.string().trim().max(60).optional(),
    answers: z
      .array(
        z.object({
          questionId: idSchema,
          answer: answerValueSchema,
        }),
      )
      .min(1, '至少要有一道题')
      .max(200),
  })
  .refine((v) => new Set(v.answers.map((a) => a.questionId)).size === v.answers.length, '同一个题目不能重复提交')

export const practiceListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

export type PrepareBody = z.infer<typeof prepareBody>
export type SubmitPracticeBody = z.infer<typeof submitPracticeBody>
