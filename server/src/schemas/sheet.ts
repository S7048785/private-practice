import { z } from 'zod'
import { idListSchema } from './common'

export const createSheetBody = z.object({
  name: z.string().trim().min(1, '题表名不能为空').max(60),
  desc: z.string().trim().max(200).optional(),
  /** 题表内容与顺序 */
  questionIds: idListSchema,
})

export const updateSheetBody = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    desc: z.string().trim().max(200).optional(),
    /** 传入则整体替换题表内容，顺序即数组顺序 */
    questionIds: idListSchema.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, '至少需要一个要修改的字段')
