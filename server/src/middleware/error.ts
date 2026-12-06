import type { ErrorHandler, NotFoundHandler } from 'hono'
import { ApiError } from '../lib/http-error'
import { fail } from '../lib/responses'

export const errorHandler: ErrorHandler = (err, c) => {
  if (err instanceof ApiError) {
    return fail(c, err.status, err.code, err.message, err.details)
  }

  // bun:sqlite 的约束错误：唯一键冲突 / 外键不存在
  const message = err instanceof Error ? err.message : String(err)
  if (message.includes('UNIQUE constraint failed')) {
    return fail(c, 409, 'CONFLICT', '数据冲突：唯一键已存在')
  }
  if (message.includes('FOREIGN KEY constraint failed')) {
    return fail(c, 422, 'FOREIGN_KEY', '引用的数据不存在')
  }

  console.error('[unhandled]', err)
  return fail(c, 500, 'INTERNAL_ERROR', '服务器内部错误')
}

export const notFoundHandler: NotFoundHandler = (c) =>
  fail(c, 404, 'NOT_FOUND', `接口不存在：${c.req.method} ${c.req.path}`)
