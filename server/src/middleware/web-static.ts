import { existsSync, statSync } from 'node:fs'
import path from 'node:path'
import type { MiddlewareHandler } from 'hono'
import { PUBLIC_DIR } from '../paths'

/**
 * 后端顺带托管前端：`/api`、`/docs` 走自己的路由，其余 GET 交给这里的静态文件。
 *
 * 产物目录是 `server/public`（由 web/vite.config.ts 的 outDir 直接写进来，不用拷贝）。
 * 查找顺序：真实文件 → index.html。回退是必须的：TanStack Router 是客户端路由，
 * 直接在 /banks 刷新时磁盘上没有 banks 这个文件，不兜底就 404。
 */
const DIST_DIR = PUBLIC_DIR
const INDEX_FILE = path.join(DIST_DIR, 'index.html')

/** 磁盘上有没有前端产物；没有时静态中间件让位，纯后端也能跑 */
export const hasWebBuild = existsSync(INDEX_FILE)

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
}

const send = (filePath: string, cacheControl: string) =>
  new Response(Bun.file(filePath), {
    headers: {
      // MIME 显式给，不依赖 Bun 的推断，免得 .map/.mjs 这类漏掉
      'content-type': MIME[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream',
      'cache-control': cacheControl,
    },
  })

/** 后端自己的路径不能被 SPA 回退吞掉，否则 GET /api/typo 会返回一张 HTML 而不是 404 JSON */
const isBackendPath = (pathname: string) =>
  pathname === '/api' ||
  pathname.startsWith('/api/') ||
  pathname === '/docs' ||
  pathname.startsWith('/docs/') ||
  pathname === '/openapi.json' ||
  pathname === '/health'

export const webStatic: MiddlewareHandler = async (c, next) => {
  const method = c.req.method
  if (!hasWebBuild || (method !== 'GET' && method !== 'HEAD')) return next()

  let pathname: string
  try {
    pathname = decodeURIComponent(c.req.path)
  } catch {
    // 非法百分号编码交给统一的 404，别在这里抛 500
    return next()
  }
  if (isBackendPath(pathname)) return next()

  // 命中真实文件就直发；resolve + startsWith 拦掉 ../ 目录穿越
  const filePath = path.resolve(DIST_DIR, `.${pathname}`)
  if (filePath.startsWith(DIST_DIR + path.sep) && existsSync(filePath) && statSync(filePath).isFile()) {
    // /assets/ 下文件名带内容哈希，可以永久缓存；其余（含 index.html）每次回源
    const immutable = pathname.startsWith('/assets/')
    return send(filePath, immutable ? 'public, max-age=31536000, immutable' : 'no-cache')
  }

  // 其余 GET/HEAD 一律视为前端路由
  return send(INDEX_FILE, 'no-cache')
}
