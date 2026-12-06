import { defineConfig } from 'drizzle-kit'

/**
 * drizzle-kit 只负责「生成 SQL 迁移文件」，不负责执行。
 * 迁移在运行时由 src/db/client.ts 的 migrateDb() 通过 bun:sqlite 的 migrator 应用，
 * 这样开发/部署都不需要额外装 better-sqlite3。
 */
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DB_FILE ?? './data/app.db',
  },
  verbose: true,
  strict: true,
})
