import { z } from 'zod'

export const createBankBody = z.object({
  name: z.string().trim().min(1, '题库名不能为空').max(60),
  desc: z.string().trim().max(200).optional(),
})

export const updateBankBody = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    desc: z.string().trim().max(200).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, '至少需要一个要修改的字段')
