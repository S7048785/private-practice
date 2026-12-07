import { resolve } from 'node:path'

/**
 * 应用根目录（server/）。
 *
 * 刻意依赖「本文件所在的层级」，而不是 cwd：
 * - 源码模式：server/src/paths.ts → 上一级就是 server
 * - 打包模式：本文件被内联进 server/dist/index.js（`bun build` 会把**所有**模块的
 *   import.meta.dir 统一改写成产物所在目录）→ 上一级同样是 server
 * 两边层级一致，所以下面的常量在源码与产物下都成立，不用按环境写两套分支。
 */
export const APP_DIR = resolve(import.meta.dir, '..')

/** 前端构建产物目录（web/vite.config.ts 的 outDir 指到这里，由 server 同端口托管） */
export const PUBLIC_DIR = resolve(APP_DIR, 'public')

/** drizzle 迁移目录；产物模式下仍从磁盘读，不需要额外打包 */
export const MIGRATIONS_DIR = resolve(APP_DIR, 'drizzle')
