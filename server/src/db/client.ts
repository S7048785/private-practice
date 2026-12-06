import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { drizzle } from 'drizzle-orm/bun-sqlite'
import { migrate } from 'drizzle-orm/bun-sqlite/migrator'
import * as schema from './schema'

export const DB_FILE = process.env.DB_FILE ?? './data/app.db'
export const MIGRATIONS_DIR = resolve(import.meta.dir, '../../drizzle')

if (DB_FILE !== ':memory:') {
  mkdirSync(dirname(resolve(DB_FILE)), { recursive: true })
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
