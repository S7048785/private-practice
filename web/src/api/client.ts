/**
 * 前端唯一的 API 入口。
 *
 * - 生成物在 ./generated（hey-api 产物，禁止手改）
 * - 这里只做两件事：配好 baseUrl、把 SDK 与类型统一从这里转出去
 *
 * baseUrl 默认空串 = 同源。开发期由 vite.config.ts 的 /api 代理转到 3000，
 * 部署时要么把前端与后端放同源，要么用 VITE_API_BASE_URL 指定后端地址。
 */
import { client } from './generated/client.gen'

client.setConfig({
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? '',
})

export { client }
export * from './generated'
