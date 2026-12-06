import type { Context } from 'hono'
import type { ZodType } from 'zod'
import { badRequest, unprocessable } from './http-error'

/** zod issue → 精简的 { path, message }，直接给前端标字段用 */
const toIssues = (error: { issues: { path: PropertyKey[]; message: string }[] }) =>
  error.issues.map((i) => ({
    path: i.path.map(String).join('.'),
    message: i.message,
  }))

async function readRaw(c: Context): Promise<unknown> {
  const text = await c.req.text()
  if (!text.trim()) return undefined
  try {
    return JSON.parse(text)
  } catch {
    throw badRequest('请求体不是合法 JSON')
  }
}

/**
 * 校验请求体。放在这里而不是用 zValidator，是为了所有校验错误都走同一套
 * 422 响应结构；同时保留 zod schema 作为唯一事实来源。
 */
export async function readJson<T>(c: Context, schema: ZodType<T>): Promise<T> {
  const raw = await readRaw(c)
  if (raw === undefined) throw unprocessable('请求体不能为空')
  const result = schema.safeParse(raw)
  if (!result.success) throw unprocessable('请求参数校验失败', toIssues(result.error))
  return result.data
}

/** 请求体可缺省时使用（例如 DELETE 的 id 数组），空体返回 undefined */
export async function readJsonOptional<T>(c: Context, schema: ZodType<T>): Promise<T | undefined> {
  const raw = await readRaw(c)
  if (raw === undefined) return undefined
  const result = schema.safeParse(raw)
  if (!result.success) throw unprocessable('请求参数校验失败', toIssues(result.error))
  return result.data
}

/** 校验查询参数（Hono 的 query 解析结果是 string[] | string，这里按 zod coerce 处理） */
export function readQuery<T>(c: Context, schema: ZodType<T>): T {
  const single: Record<string, string> = {}
  for (const [k, v] of Object.entries(c.req.query())) {
    if (typeof v === 'string') single[k] = v
  }
  const result = schema.safeParse(single)
  if (!result.success) throw unprocessable('查询参数校验失败', toIssues(result.error))
  return result.data
}

/** 校验路径参数 */
export function readParam<T>(c: Context, schema: ZodType<T>, name = 'id'): T {
  const result = schema.safeParse(c.req.param(name))
  if (!result.success) throw unprocessable('路径参数校验失败', toIssues(result.error))
  return result.data
}
