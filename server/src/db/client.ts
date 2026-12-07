import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { drizzle } from 'drizzle-orm/bun-sqlite'
import { migrate } from 'drizzle-orm/bun-sqlite/migrator'
import { APP_DIR, MIGRATIONS_DIR } from '../paths'
import * as schema from './schema'

// 默认库文件落在 server/data/app.db，按 server 目录定位而不是 cwd：
// 从仓库根、从 dist 产物启动都指向同一个库
export const DB_FILE = process.env.DB_FILE ?? join(APP_DIR, 'data', 'app.db')

if (DB_FILE !== ':memory:') {
  mkdirSync(dirname(DB_FILE), { recursive: true })
}

export const sqlite = new Database(DB_FILE, { create: true })

// WAL 让读写互不阻塞；外键约束 SQLite 默认是关的，必须显式打开才会级联删除
sqlite.exec('PRAGMA journal_mode = WAL;')
sqlite.exec('PRAGMA foreign_keys = ON;')

export const db = drizzle(sqlite, { schema })

export function migrateDb() {
  migrate(db, { migrationsFolder: MIGRATIONS_DIR })
}

export type Db = typeof db

/** 事务内的连接类型；service 里需要「可独立调用也可在事务内调用」的辅助函数用它 */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

export { schema }
