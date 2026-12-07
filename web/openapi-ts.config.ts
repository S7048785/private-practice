import { defineConfig } from '@hey-api/openapi-ts'

// 契约的唯一来源是 server/src/openapi.ts，经 `bun run openapi:dump` 落成 server/openapi.json。
// 生成物在 src/api/generated/：整个目录都是产物，禁止手改，重跑会覆盖。
export default defineConfig({
  input: '../server/openapi.json',
  output: {
    path: 'src/api/generated',
    // 没装 prettier / eslint，别让生成器去找不存在的格式化器
    postProcess: [],
    // 默认 true 会先 rmSync 清空输出目录，WorkBuddy 的 safe-delete 拦截 rm 走
    // 回收站且回收站操作失败，生成直接崩。关掉后原地覆盖；生成集稳定，无孤儿文件问题。
    clean: false,
  },
  plugins: [
    // 类型 + SDK 函数 + fetch 客户端（客户端代码会一起生成到 client/ 与 core/）
    '@hey-api/typescript',
    '@hey-api/sdk',
  ],
})
