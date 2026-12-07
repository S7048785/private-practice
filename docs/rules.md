# 规则与边界

> 属于 [AGENTS.md](../AGENTS.md) 的详细规范；命令见根文档。

## 禁止

- 禁止手改 `server/drizzle/**`（`*.sql`、`meta/*`）——那是 `db:generate` 的产物；也不要用 `drizzle-kit migrate`（它走 better-sqlite3，本项目用 `bun:sqlite` 的 migrator）。
- 禁止提交 `server/data/` 与任何 `*.db` / `*.db-wal` / `*.db-shm`（已在 `.gitignore`）；不要用 `bun run seed:reset` 之外的方式清库。
- 禁止新增 `better-sqlite3`、`dotenv`、ORM 外的 SQL 客户端等替代实现；不要为「顺手」引入新依赖，先问。
- 禁止在 route 里直接操作 `db` 或写业务判断；禁止在 service 里拼 HTTP 响应。
- 禁止把 `answer` / `analysis` 泄漏到组卷接口 `POST /practices/prepare` 的返回（答题页只能拿 `PracticeBrief`）。
- 禁止绕过 zod：不要在 route 里 `await c.req.json()` 后手工判断字段。
- 禁止手改 `web/src/routeTree.gen.ts`（TanStack Router 插件生成，`dev` / `build` 会覆盖）。
- 禁止手改 `web/src/api/generated/**`（hey-api 产物，`bun run api:gen` 会整个覆盖）；要改生成的类型或函数签名，改 `server/src/openapi.ts` 再重跑生成。
- 禁止让生成器直连 `http://localhost:9901/openapi.json`，也禁止手工编辑 `server/openapi.json`（它是 `openapi:dump` 的产物，改了下次导出就丢）。
- 禁止在 `web/` 引入第二套样式体系（CSS Modules、styled-components、另一个 UI 库）：样式只走 Tailwind + coss / Base UI。
- 禁止在 `web/` 里改 `vite.config.ts` 的插件顺序（`tanstackRouter` 必须在 `react` 之前），也不要关掉 `autoCodeSplitting`。

## 必须

- 新增/删除/改名任何 `/api` 路由，**必须同步 `src/openapi.ts`**：`tests/openapi.test.ts` 会校验「路由有文档、文档无幽灵路由、所有 `$ref` 可解析」，漏改直接测试失败。
- 改了 `src/openapi.ts` 之后**必须**在 `web/` 跑 `bun run api:gen`，把 `server/openapi.json` 与 `web/src/api/generated/` 一起提交；只改一边会让前端类型跟后端契约漂移。
- 新增校验逻辑放 `schemas/`，新增判分逻辑放 `lib/grading.ts`，新增响应/错误形态放 `lib/`，保持单一入口。
- 写测试时沿用现有模式：文件顶部先 `process.env.DB_FILE = ':memory:'`，再 `await import('../src/app')` 和 `await import('../src/db/client')`，然后 `migrateDb()`。顺序错了会连到 `data/app.db` 污染本地数据。
- 同一测试文件内共享一个内存库，用例之间会看到彼此写入的数据 —— 新增用例要考虑顺序/唯一性，不要假设干净库。
- 改完代码的最小验证组合：server 跑 `bun test tests/<相关>.test.ts` → `bun run typecheck` → 涉及契约时跑 `bun test tests/openapi.test.ts`；web 跑 `bun run typecheck` → `bun run test` → `bun run build`。
- 提交信息沿用现有风格：`feat:` / `fix:` / `style:` / `docs:` / `test:` / `chore:` + 中文短句（单行）。

## 已知边界（不要把现状当 bug 修）

- 无鉴权、无多用户隔离；`/api/*` 对所有来源放开 CORS，属本机单用户的设计取舍。
- 组卷不落库：答题会话只在 `sessionStorage`（刷新可续答，关标签页即丢），交卷时才写 record + 明细。答题页与回看页都按「单选 → 多选 → 判断 → 填空」稳定排序，题号连续 01..N。
- 题库只有空库能删（有题时服务端 409，管理页直接禁用删除）；题表至少 1 题（`questionIds.min(1)`），所以没有创建空表的入口，「新建题表」从题库页勾选题目后走「加入题表」。
- 回看用交卷时的题目快照；题目后来被删也能看题干 / 答案 / 解析，但 `PracticeItem.starred` 为 null，此时不能收藏、不能重刷/加题表。
- `PracticeBrief` 不下发填空数量，`/practice` 的填空只渲染一个输入框；JSON 导入允许 1–8 空，多空题在答题页会判错（要修需给 brief 加 `blankCount`）。
- 首页题库 / 题表由服务端 `listBanks` / `listSheets` 按 `createdAt` 降序返回；其它用到这两个接口的页面（题库页筛选、导入页下拉、管理页）同样是新在前。
- `tag` 筛选是对 JSON 列的 `LIKE` 子串匹配，不是精确集合。
- 题干是纯文本，不支持 Markdown/图片/公式。
- `design/` 尚未调用真实 API；`scripts/extract-seed.ts` 依赖 `design/assets/js/data.js`，前端接后端后该脚本可删。
- `web/` 已落地全部页面：工作台（`/`）、题库页（`/questions`）、导入页（`/import`）、答题页（`/practice`）、练习回看（`/practices/$publicId`）、题库管理（`/banks`）、题表管理（`/sheets`）。
- 生成的请求函数名由 URL 推导（契约没有 `operationId`），形如 `getApiQuestionsById`；这是契约缺口，不是生成器 bug。
- 测试未覆盖：并发交卷、真实浏览器渲染 Scalar（CDN 离线会白屏）、旧库升级迁移、万题量性能。
