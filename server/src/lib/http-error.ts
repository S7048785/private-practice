import type { ContentfulStatusCode } from 'hono/utils/http-status'

/** 业务异常：由 errorHandler 统一转成 { ok:false, error } 响应 */
export class ApiError extends Error {
  readonly status: ContentfulStatusCode
  readonly code: string
  readonly details?: unknown

  constructor(status: ContentfulStatusCode, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new ApiError(400, 'BAD_REQUEST', message, details)

export const notFound = (what = '资源') => new ApiError(404, 'NOT_FOUND', `${what}不存在`)

export const conflict = (message: string) => new ApiError(409, 'CONFLICT', message)

export const unprocessable = (message: string, details?: unknown) =>
  new ApiError(422, 'VALIDATION_ERROR', message, details)
