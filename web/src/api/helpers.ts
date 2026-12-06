/** 后端统一信封：成功 { ok: true, data }，失败 { ok: false, error } */
type Ok<T> = { ok: true; data: T }
type Failed = { ok: false; error: { code: string; message: string } }

type Envelope<T> = Ok<T> | Failed

/** hey-api 的返回结构；response / request 都是可选的 */
type ApiResult<T> = {
  data?: T
  error?: unknown
  response?: Response
}

function isFailed(value: unknown): value is Failed {
  return (
    typeof value === 'object' && value !== null && 'ok' in value && value.ok === false
  )
}

function toError(result: ApiResult<unknown>): Error {
  // 失败体可能落在 data（2xx 里带 ok:false）或 error（4xx/5xx 已解析）任一处
  const body = result.data ?? result.error
  if (isFailed(body)) return new Error(body.error.message)

  const status = result.response?.status
  return new Error(status ? `请求失败（HTTP ${status}）` : '请求失败：没有拿到响应')
}

/**
 * 取出成功信封里的业务数据，失败时抛可读错误。
 *
 * hey-api 的 SDK 默认不抛异常（返回 { data, error, response }），路由 loader 需要
 * 「失败就抛」，所以在这里统一收口。注意业务数据是 data.data —— 外面还包着 ok 信封。
 */
export function unwrap<T>(result: ApiResult<Envelope<T>>): T {
  const body = result.data
  if (body?.ok) return body.data
  throw toError(result)
}
