# 改动前自检

> 属于 [AGENTS.md](../AGENTS.md) 的详细规范。

1. 这次改的是 `schemas` / `services` / `routes` 哪一层？有没有越层？
2. 动了表结构吗？→ `bun run db:generate`，并确认未手改 `drizzle/`。
3. 动了 API 形状吗？→ 同步 `openapi.ts`，跑 openapi 测试。
4. 错误路径是否走 `ApiError` + `ok/fail`，状态码是否符合 400/404/409/422 的约定？
5. `bun test`（或单文件 + `-t`）与 `bun run typecheck` 是否都过？
6. 改的是 `web/` 吗？→ `bun run typecheck` + `bun run test` + `bun run build`；新增路由确认 `routeTree.gen.ts` 已重新生成；样式是否只用了映射过的 token。
7. 动了 `server/src/openapi.ts` 吗？→ `bun run openapi:dump` → `web` 里 `bun run api:gen`，并确认 `generated/` 的 diff 只包含预期变更。
