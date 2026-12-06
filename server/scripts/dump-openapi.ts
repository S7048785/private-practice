/**
 * 把 src/openapi.ts 里的契约导出成 server/openapi.json，供前端 hey-api 生成请求代码。
 *
 * 为什么不直接让前端连 http://localhost:3000/openapi.json：
 * 生成代码不应该依赖后端进程是否在跑，落成文件才能保证「同样的输入产出同样的代码」。
 *
 * 用法：bun scripts/dump-openapi.ts（改完 src/openapi.ts 必须重跑）
 */
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { openApiDocument } from '../src/openapi'

const OUT = resolve(import.meta.dir, '../openapi.json')

writeFileSync(OUT, `${JSON.stringify(openApiDocument, null, 2)}\n`)
console.log(`已导出 OpenAPI 契约：${OUT}`)
