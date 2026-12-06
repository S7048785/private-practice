process.env.DB_FILE = ':memory:'

const { app } = await import('../src/app')
const { openApiDocument } = await import('../src/openapi')
const { migrateDb } = await import('../src/db/client')

migrateDb()

import { describe, expect, test } from 'bun:test'

/** /api/banks/:id → /api/banks/{id} */
const toOasPath = (path: string) => path.replace(/:([A-Za-z0-9_]+)/g, '{$1}')

const HTTP_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete'])

/** 自身路由与文档页不算业务接口，不要求写进 OpenAPI */
const SKIP = new Set(['/', '/health', '/openapi.json'])

const documented = (path: string, method: string): boolean => {
  const paths = openApiDocument.paths as Record<string, Record<string, unknown> | undefined>
  return Boolean(paths[path]?.[method])
}

describe('OpenAPI 文档', () => {
  test('/openapi.json 返回 3.1 文档', async () => {
    const res = await app.request('/openapi.json')
    expect(res.status).toBe(200)
    const doc = (await res.json()) as { openapi: string; info: { title: string }; paths: object }
    expect(doc.openapi).toBe('3.1.0')
    expect(doc.info.title).toBe('练习簿 API')
    expect(Object.keys(doc.paths).length).toBeGreaterThan(10)
  })

  test('/docs 渲染 Scalar 文档页', async () => {
    const res = await app.request('/docs')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('text/html')
    const html = await res.text()
    expect(html).toContain('练习簿 API')
    // Scalar 的挂载点与文档地址都要出现在页面里
    expect(html).toMatch(/@scalar|scalar\/api-reference/i)
    expect(html).toContain('/docs/openapi.json')

    const spec = await app.request('/docs/openapi.json')
    expect(spec.status).toBe(200)
  })

  test('每个业务路由都写进了文档', () => {
    const missing: string[] = []
    for (const route of app.routes) {
      const method = route.method.toLowerCase()
      if (route.method === 'ALL' || !HTTP_METHODS.has(method)) continue

      const path = toOasPath(route.path)
      if (SKIP.has(path) || path.startsWith('/docs')) continue
      if (!documented(path, method)) missing.push(`${method.toUpperCase()} ${path}`)
    }
    expect(missing, `这些路由还没写进 OpenAPI：\n${missing.join('\n')}`).toEqual([])
  })

  test('文档里没有已删除的幽灵路由', () => {
    const actual = new Set(
      app.routes
        .filter((r) => r.method !== 'ALL')
        .map((r) => `${r.method.toLowerCase()} ${toOasPath(r.path)}`),
    )

    const phantom: string[] = []
    for (const [path, operations] of Object.entries(openApiDocument.paths)) {
      if (SKIP.has(path) || path.startsWith('/docs')) continue
      for (const method of Object.keys(operations ?? {})) {
        if (HTTP_METHODS.has(method) && !actual.has(`${method} ${path}`)) {
          phantom.push(`${method.toUpperCase()} ${path}`)
        }
      }
    }
    expect(phantom, `文档里存在实际不存在的接口：\n${phantom.join('\n')}`).toEqual([])
  })

  test('所有 $ref 都能解析到组件', () => {
    const components = openApiDocument.components.schemas as Record<string, unknown>
    const refs: string[] = []

    const walk = (node: unknown) => {
      if (Array.isArray(node)) {
        node.forEach(walk)
        return
      }
      if (node && typeof node === 'object') {
        for (const [key, value] of Object.entries(node)) {
          if (key === '$ref' && typeof value === 'string') refs.push(value)
          else walk(value)
        }
      }
    }
    walk(openApiDocument)

    expect(refs.length).toBeGreaterThan(0)
    const broken = refs
      .filter((r) => r.startsWith('#/components/schemas/'))
      .filter((r) => !(r.replace('#/components/schemas/', '') in components))
    expect(broken).toEqual([])
  })
})
