import { z } from 'zod'

/**
 * 通用 id 参数。
 * 分页参数刻意不放在这里：题目列表要求 page/size 必填，其它列表（题表、练习记录）
 * 用的是各自的 limit 语义，统一成一个带默认值的 schema 容易把校验漏掉。
 */

export const idSchema = z.string().trim().min(1, 'id 不能为空')

export const idListSchema = z.array(idSchema).min(1).max(500)
