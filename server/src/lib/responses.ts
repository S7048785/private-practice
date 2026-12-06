import type { Context } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'

/** 统一成功响应：{ ok: true, data } */
export function ok<T>(c: Context, data: T, status: ContentfulStatusCode = 200) {
  return c.json({ ok: true as const, data }, status)
}

/** 统一失败响应：{ ok: false, error: { code, message, details? } } */
export function fail(
  c: Context,
  status: ContentfulStatusCode,
  code: string,
  message: string,
  details?: unknown,
) {
  return c.json({ ok: false as const, error: { code, message, details } }, status)
}

export type ApiSuccess<T> = { ok: true; data: T }
export type ApiFailure = { ok: false; error: { code: string; message: string; details?: unknown } }
export type ApiResult<T> = ApiSuccess<T> | ApiFailure
