import { Scalar } from '@scalar/hono-api-reference'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { ok } from './lib/responses'
import { errorHandler, notFoundHandler } from './middleware/error'
import { hasWebBuild, webStatic } from './middleware/web-static'
import { openApiDocument } from './openapi'
import { bankRoutes } from './routes/banks'
import { practiceRoutes } from './routes/practices'
import { questionRoutes } from './routes/questions'
import { sheetRoutes } from './routes/sheets'
import { statsRoutes } from './routes/stats'

export const app = new Hono()

app.use('*', logger())
// 本机单用户场景，放开跨域方便前端在任意端口开发（5173 / 8080 / file://）
app.use('/api/*', cors())

app.onError(errorHandler)
app.notFound(notFoundHandler)

// 根路径：有前端产物就直接交给静态中间件，
// 没有（纯后端调试 / 还没构建）时退回接口索引
app.get('/', async (c, next) => {
  if (hasWebBuild) return next()
  return ok(c, {
    name: 'practice-demo-server',
    version: '0.2.0',
    docs: { ui: '/docs', spec: '/openapi.json' },
    endpoints: {
      stats: 'GET /api/stats',
      banks: [
        'GET /api/banks',
        'POST /api/banks',
        'GET /api/banks/:id',
        'PATCH /api/banks/:id',
        'DELETE /api/banks/:id',
      ],
      questions: [
        'GET /api/questions?page=1&size=20[&bankId&sheetId&types&starred&q&tag]',
        'POST /api/questions/import',
        'GET /api/questions/:id',
        'PATCH /api/questions/:id',
        'PUT /api/questions/:id/star',
        'DELETE /api/questions   (body: { ids })',
        'DELETE /api/questions/:id',
      ],
      sheets: [
        'GET /api/sheets',
        'POST /api/sheets',
        'GET /api/sheets/:id',
        'PATCH /api/sheets/:id',
        'DELETE /api/sheets/:id',
      ],
      practices: [
        'POST /api/practices/prepare   (组卷，不落库)',
        'POST /api/practices           (交卷，写 record + 明细)',
        'GET /api/practices?limit',
        'GET /api/practices/:publicId',
      ],
    },
  })
})

app.get('/health', (c) => ok(c, { status: 'ok', uptime: process.uptime() }))

// OpenAPI 契约 + Scalar 文档页（Scalar 会自己再暴露一份 /docs/openapi.json）
app.get('/openapi.json', (c) => c.json(openApiDocument))
app.route(
  '/docs',
  Scalar.serve({
    document: openApiDocument,
    pageTitle: '练习簿 API · 接口文档',
  }),
)

app.route('/api/banks', bankRoutes)
app.route('/api/questions', questionRoutes)
app.route('/api/sheets', sheetRoutes)
app.route('/api/practices', practiceRoutes)
app.route('/api/stats', statsRoutes)

// 必须放最后：业务路由先匹配，剩下的才轮到静态资源与 SPA 回退
app.use('*', webStatic)
