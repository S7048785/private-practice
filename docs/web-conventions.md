# 前端（`web/`）约定

> 属于 [AGENTS.md](../AGENTS.md) 的详细规范；技术栈、命令与目录树见根文档。

- 页面 = `src/routes/` 下的一个文件，路径即 URL（`routes/practice.tsx` → `/practice`）；`createFileRoute('/practice')` 里的字符串必须与文件位置一致，否则插件生成的路由树会报错。文件名**不要**用 `__` 开头（路由插件会忽略）。
- 数据用路由 loader 取（`loader: async () => ...` + `Route.useLoaderData()`），不要写 `useEffect` + `useState` 手动拉数据；loader 里用 `unwrap()` 把信封拆掉，失败直接抛给 `errorComponent`。
- 只有 `__root.tsx` 放全局布局与 Provider；页面文件只写页面本身，不重复挂布局。
- 页面组件按领域拆到 `src/features/<domain>/`（home / questions / import / practice / library），路由文件只做 loader 与页面编排；只有跨页面复用的件才放进 `components/`。
- 页面标题：页面组件顶部调用 `usePageTitle('页名')`（`lib/use-page-title.ts`），会写成「页名 · 练习簿」；答题页 / 回看页传会话名或记录名。新增页面别忘了这一步。
- 交互与可访问性一律用 coss / Base UI 组件（`@/components/ui/<name>`），不要手写 Dialog/Tabs/Select 的键盘与 ARIA 逻辑。
- 数据请求统一从 `../api/client` 导入（`import { getApiBanks } from '../api/client'`），**不要**直接 import `./api/generated/*`，也不要在组件里裸写 `fetch`；`src/api/client.ts` 是唯一配 `baseUrl` 的地方。
- 响应是统一信封：SDK 返回 `{ data, error, request, response }`，其中 `data` 是 `{ ok: true, data: T }`，业务数据在 `data.data`；非 2xx 时 `error` 是解析好的 `{ ok: false, error: { code, message, details? } }`。写调用点时按这个形状取，别假设 SDK 会自动解包。
- 生成函数的命名来自 URL（契约里没有 `operationId`），所以是 `getApiBanksById`、`postApiPracticesPrepare` 这种；要改名字应该在 `server/src/openapi.ts` 补 `operationId` 再重跑 `api:gen`，不要在 `web/` 里另造一层别名。
- 新增复合组件前先看 `.agents/skills/coss/` 与 `src/components/ui/` 里已有实现（`data-checked` / `data-pressed` 等状态属性，不是 aria-*）。
