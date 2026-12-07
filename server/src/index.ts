import { app } from './app'
import { DB_FILE, migrateDb } from './db/client'

// 迁移在启动时自动应用（drizzle-kit 只生成 SQL，执行由 migrator 负责）
migrateDb()

// 3000 被 WorkBuddy 桌面应用占用（EADDRINUSE），默认端口改为 9901；仍可用 PORT 覆盖
const port = Number(process.env.PORT ?? 9901)

console.log(`practice-demo-server`)
console.log(`  db   ${DB_FILE}`)
console.log(`  http http://localhost:${port}`)

export default {
  port,
  fetch: app.fetch,
  idleTimeout: 60,
}
