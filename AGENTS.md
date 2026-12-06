# AGENTS.md

面向 AI 编码代理（OpenCode / Claude Code / Codex）的上下文规范。**命令默认在 `server/` 目录下执行**；涉及前端的命令一律在 `web/` 下执行（见 2.2）。

## 1. Project Overview

个人题库练习工具「练习簿」：导入题目、按题库/题表/题型筛选、组卷刷题、交卷判分与历史回看。单用户、无登录、无鉴权，数据落在本机一个 SQLite 文件。

仓库不是 monorepo：根目录没有 `package.json` / workspaces，只有三个并列目录，各自独立安装依赖。
- `server/`：唯一可运行的后端服务，分层单体（route → service → drizzle），同时对外提供 REST API 与 Scalar 文档页。
- `design/`：零依赖、零构建的静态 HTML/CSS/JS 交互原型，用 localStorage 模拟后端，**尚未与 server 联调**。
- `web/`：正式前端 SPA，目前只有骨架（根布局 + 首页占位），**业务页面尚未开发**。

技术栈（精确版本见 `server/package.json`）：Bun 1.4.x（运行时 + `bun:sqlite` + `bun:test`）、Hono 4.13、Drizzle ORM 0.45（`drizzle-orm/bun-sqlite`）、SQLite、Zod 4.6、TypeScript 7.0（strict）、`@scalar/hono-api-reference` 0.12、OpenAPI 3.1（手写契约）。

前端技术栈（精确版本见 `web/package.json`）：Vite 8（`bun --bun` 跑在 Bun 运行时上）、React 19.3、TanStack Router 1.171（文件式路由 + `@tanstack/router-plugin`）、Tailwind CSS 4.3（`@tailwindcss/vite`）、`@ui-sdk/react` + `@ui-sdk/core` 0.1.0-beta（unstyled 组件，只提供交互与 ARIA）、`@hey-api/openapi-ts` 0.99（从 `server/openapi.json` 生成类型 + SDK）、TypeScript **6.0**（strict）。

> `web/` 用 TS 6 而不是 server 的 TS 7：`@hey-api/openapi-ts` 依赖 TypeScript 经典 compiler API（`ts.SyntaxKind` 等），而 TS 7 是 Go 版，主入口只导出 `lib/version.cjs`，API 全搬到 `typescript/unstable/ast`，跑生成器会直接 `TypeError`。两边互不影响，别为了「统一」把 `web/` 升到 7。

## 2. Build, Lint & Test Commands

```bash
cd server
bun install                 # 安装依赖（bun.lock 已入库）
bun run seed                # 首次初始化：应用迁移 + 灌入 3 库 / 26 题 / 3 表 / 3 记录
bun run seed:reset          # 清空后重灌（会删本地数据，执行前需确认）
bun run dev                 # 开发服务器，bun --watch，http://localhost:3000
bun run start               # 不带 watch 启动
bun run typecheck           # tsc --noEmit（当前 0 error）
bun test                    # 全量测试：3 文件 / 46 条，跑在内存库
bun run db:generate         # schema.ts 变更后生成迁移 SQL 到 drizzle/
bun run db:studio           # drizzle-kit studio 查看数据
```

**单个测试文件 / 单个用例（改完代码优先用这个验证）：**

```bash
bun test tests/app.test.ts                 # 单文件
bun test tests/app.test.ts -t "请求体校验失败"   # 按用例名子串过滤（支持正则）
bun test -t "翻页"                          # 跨文件按名称过滤
```

**没有 lint / format 命令。** 仓库未安装 ESLint / Biome / Prettier，不要凭空执行 `bun run lint`。改代码时对齐周边风格（见第 4 节）。

**没有构建步骤。** Bun 直接执行 TypeScript，`package.json` 无 `build` 脚本；不要新增打包配置。

环境变量只有两个（无 dotenv，不读取 `.env`）：`PORT`（默认 3000）、`DB_FILE`（默认 `./data/app.db`，测试用 `:memory:`）。

### 2.2 前端（`web/`）

```bash
cd web
bun install          # 安装依赖（bun.lock 已入库）
bun run dev          # 开发服务器 http://localhost:5173，/api 代理到 localhost:3000
bun run build        # 生产构建，产物在 web/dist（gitignored）
bun run preview      # 预览构建产物
bun run typecheck    # tsc --noEmit
bun run api:gen      # 重新生成请求代码：server 导出 openapi.json → hey-api 生成 src/api/generated
```

**契约 → 前端代码的唯一链路**（顺序固定，不要跳步）：

```
server/src/openapi.ts  ──bun run openapi:dump──▶  server/openapi.json  ──openapi-ts──▶  web/src/api/generated/
```

`web` 里的 `bun run api:gen` 已经把这两步串起来（内部先 `bun --cwd=../server run openapi:dump`），所以改完 `openapi.ts` 只需要在 `web/` 跑一次 `bun run api:gen`。**不要**让生成器去连 `http://localhost:3000/openapi.json`：生成结果不该依赖后端进程是否在跑。

**没有 lint / test / format 脚本**，前端也没有单元测试；不要凭空执行 `bun run lint` 或 `bun test`（会落到 server 的测试配置）。

前端的最小验证组合：`bun run typecheck` → `bun run build`。新加路由后必须跑一次 `dev` 或 `build`，否则 `routeTree.gen.ts` 不会更新、类型里也看不到新路由。

## 3. Directory Structure & Architecture

```
practice_demo/
├── server/
│   ├── src/
│   │   ├── index.ts            # 入口：migrateDb() → Bun.serve（PORT）
│   │   ├── app.ts              # Hono 装配：logger/cors、onError/notFound、路由挂载、/docs
│   │   ├── openapi.ts          # 手写 OpenAPI 3.1 契约（必须与 routes 同步）
│   │   ├── types.ts            # 领域共享类型：QuestionType / AnswerValue / QuestionSnapshot
│   │   ├── routes/             # HTTP 层：取参 → 校验 → 调 service → ok()
│   │   ├── schemas/            # zod 入参定义（校验的唯一事实来源）
│   │   ├── services/           # 业务逻辑 + Drizzle 查询 + 事务（同步函数）
│   │   ├── lib/                # responses / http-error / validate / ids / grading
│   │   ├── middleware/error.ts # ApiError 与 SQLite 约束错误 → 统一错误响应
│   │   └── db/                 # client.ts（连接、PRAGMA、迁移）、schema.ts、seed.ts
│   ├── drizzle/                # 生成的迁移 SQL + meta（生成物，禁止手改）
│   ├── scripts/extract-seed.ts # 一次性脚本：design/ 原型数据 → seed-data.json
│   ├── tests/                  # bun:test，内存库（app / endpoints / openapi）
│   └── data/app.db             # 本地 SQLite（gitignored）
└── design/
    ├── index.html / question.html / import.html / practice.html / summary.html
    └── assets/css/（tokens/base/components/workbench/import）+ assets/js/（store/ui/各页面）
```

```
web/
├── index.html              # SPA 唯一 HTML 入口（挂载点 #root）
├── vite.config.ts          # 插件顺序 tanstackRouter → react → tailwindcss；/api 代理到 3000
├── openapi-ts.config.ts    # hey-api 配置：输入 ../server/openapi.json，输出 src/api/generated
├── tsconfig.json           # strict + noUncheckedIndexedAccess，无路径别名
├── src/
│   ├── main.tsx            # createRouter + RouterProvider，全站唯一挂载点
│   ├── routeTree.gen.ts    # 路由树（TanStack Router 插件生成，禁止手改）
│   ├── vite-env.d.ts       # VITE_API_BASE_URL 的类型声明
│   ├── styles.css          # ui-sdk layer → tailwind → ui-sdk web.css；--ui-* 映射成 Tailwind token
│   ├── api/
│   │   ├── client.ts       # API 唯一入口：配 baseUrl + 转出 SDK 与类型
│   │   ├── helpers.ts      # unwrap()：从 { ok, data } 信封取业务数据，失败抛错
│   │   └── generated/      # hey-api 产物（client/core/sdk.gen/types.gen），禁止手改
│   ├── components/         # 通用件：section-head / empty-state / type-tag / draw-dialog / color-scheme-switcher / placeholder
│   ├── lib/
│   │   ├── color-scheme.ts # 浅色/深色/跟随系统三态，写 localStorage + <html data-color-scheme>
│   │   └── format.ts       # 题型中文名、题型分布、相对时间
│   └── routes/             # 文件式路由：__root.tsx 根布局，index.tsx 工作台，其余为占位页
└── dist/                   # 构建产物（gitignored）
```

`server/` 侧配套多了两样：`openapi.json`（`openapi:dump` 导出的契约快照，入库，前端生成器读它）和 `scripts/dump-openapi.ts`。

分层职责与边界：
- `routes/*.ts`：只做「读参数 → schema 校验 → 调 service → `ok()` 包响应」，不写 SQL、不写业务规则。文件名为复数（`banks.ts`、`questions.ts`）。
- `schemas/*.ts`：zod 定义 + 跨字段归一化（如 `normalizeQuestion`），文件名为单数。导出名形如 `createBankBody` / `questionListQuery`。
- `services/*.ts`：全部业务与 SQL，**导出同步函数**（`listBanks` / `getBank` / `createBank` / `updateBank` / `deleteBank` / `assertBanksExist`），DTO 类型 `XxxDto` 直接定义在 service 文件顶部。
- `lib/grading.ts`：判分与熟练度推进的唯一实现，任何新题型/新口径改这里。
- `lib/validate.ts`：`readJson` / `readJsonOptional` / `readQuery` / `readParam`，统一转 422。
- `middleware/error.ts`：`ApiError` → 统一 JSON；兜底 `UNIQUE constraint failed` → 409、`FOREIGN KEY` → 422。

新增一个业务模块的固定顺序：`schemas/x.ts` → `services/x.ts` → `routes/x.ts` → `app.ts` 挂 `app.route('/api/x', ...)` → `openapi.ts` 补条目 → `tests/` 补用例。

前端（`web/`）约定：
- 页面 = `src/routes/` 下的一个文件，路径即 URL（`routes/practice.tsx` → `/practice`）；`createFileRoute('/practice')` 里的字符串必须与文件位置一致，否则插件生成的路由树会报错。文件名**不要**用 `__` 开头（路由插件会忽略）。
- 数据用路由 loader 取（`loader: async () => ...` + `Route.useLoaderData()`），不要写 `useEffect` + `useState` 手动拉数据；loader 里用 `unwrap()` 把信封拆掉，失败直接抛给 `errorComponent`。
- 只有 `__root.tsx` 放全局布局与 Provider；页面文件只写页面本身，不重复挂布局。
- 交互与可访问性一律用 ui-sdk（`@ui-sdk/react/<component>`），不要手写 Dialog/Tabs/Select 的键盘与 ARIA 逻辑。
- 数据请求统一从 `../api/client` 导入（`import { getApiBanks } from '../api/client'`），**不要**直接 import `./api/generated/*`，也不要在组件里裸写 `fetch`；`src/api/client.ts` 是唯一配 `baseUrl` 的地方。
- 响应是统一信封：SDK 返回 `{ data, error, request, response }`，其中 `data` 是 `{ ok: true, data: T }`，业务数据在 `data.data`；非 2xx 时 `error` 是解析好的 `{ ok: false, error: { code, message, details? } }`。写调用点时按这个形状取，别假设 SDK 会自动解包。
- 生成函数的命名来自 URL（契约里没有 `operationId`），所以是 `getApiBanksById`、`postApiPracticesPrepare` 这种；要改名字应该在 `server/src/openapi.ts` 补 `operationId` 再重跑 `api:gen`，不要在 `web/` 里另造一层别名。
- 用 ui-sdk 前先读 `web/node_modules/@ui-sdk/react/docs/llms.txt`（组件清单与约定），需要新建复合组件再查同目录 `core.md` 与 `rendering.md`。

接口速查（前缀均为 `/api`）：

| 模块 | 接口 |
|---|---|
| 统计 | `GET /stats` |
| 题库 | `GET/POST /banks`、`GET/PATCH/DELETE /banks/:id`（库内有题时删除返回 409） |
| 题目 | `GET /questions?page&size[&bankId&sheetId&types&q&starred&tag]`、`POST /questions/import`、`GET/PATCH /questions/:id`、`PUT /questions/:id/star`、`DELETE /questions`（body `{ ids }`）、`DELETE /questions/:id` |
| 题表 | `GET/POST /sheets`、`GET/PATCH/DELETE /sheets/:id` |
| 练习 | `POST /practices/prepare`（组卷，不落库、不泄答案）、`POST /practices`（交卷，事务写 record + 明细）、`GET /practices?limit=`、`GET /practices/:publicId` |
| 文档 | `GET /openapi.json`、`GET /docs`（Scalar UI）、`GET /health`、`GET /` |

## 4. Code Style & Conventions

**格式（无工具强制，靠对齐现有代码）**
- server：2 空格缩进、单引号、**行尾不加分号**、多行结构带尾逗号。`design/assets/js/` 相反：使用分号。各自目录内保持一致。
- 导入顺序：第三方包 → 本地相对路径；纯类型导入一律 `import type`（`verbatimModuleSyntax: true`）。
- **无路径别名**，没有 `@/*`；全部相对路径且省略扩展名（`./lib/responses`，不写 `.ts`）。

**命名**
- 数据库：表名单数 `snake_case`（`question_bank`、`practice_answer_log`），列名 `snake_case`（`bank_id`、`question_snapshot_json`）；TS 字段用 `camelCase`，JSON 列以后缀 `Json` 命名（`optionsJson`、`answerJson`）。
- 领域值：题型枚举 `single | multiple | judge | blank`，熟练度 `0–4`，`AnswerValue = (string | boolean)[]`。判断题答案用布尔 `[true]`，不是 `'T'/'F'`。
- 内部 ID：`newId('bank')` → `bank-xxxxxxxx`（8 位 base36）；对外标识用 `practice_record.public_id`（UUID），**API 只用 publicId，不暴露内部 id**。

**类型与校验**
- `tsconfig` 开启 `strict` + `noUncheckedIndexedAccess`：数组/索引访问结果是 `T | undefined`，需要显式收窄或 `as T`，不要随手断言吞掉 null。
- 所有入参必须走 `src/schemas/` 的 zod schema，再由 `readJson` / `readQuery` / `readParam` 执行。**不要用 `zValidator`**（会绕开统一的 422 结构）。
- zod 为 v4：用 `z.enum([...])`，自定义文案用 `{ error: '...' }`（v4 写法，不是 `{ message }`）；查询参数用 `z.coerce.number()`；CSV 参数用 `.transform(s => s.split(','))`。
- 更新类接口先「合并 → 整体再校验」：`updateQuestionBody` 全字段 optional + `.refine(v => Object.keys(v).length > 0)`。

**响应与错误**
- 成功：`ok(c, data)` → `{ ok: true, data }`；创建用 `ok(c, data, 201)`。
- 失败：只抛 `ApiError` 工厂 —— `badRequest`(400，非法 JSON)、`notFound`(404)、`conflict`(409)、`unprocessable`(422，校验失败)。禁止在 route 里直接 `c.json({ error: ... })` 或 `c.text()`。
- 422 的 `details` 是 `[{ path, message }]`，由 `lib/validate.ts` 统一生成，前端用它标字段。
- 校验失败一律 422，不是 400；「资源不存在」用 404，不要用 422 代替。

**数据库与事务**
- `db/client.ts` 启动即执行 `PRAGMA journal_mode = WAL` + `PRAGMA foreign_keys = ON`（SQLite 默认关闭，不显式打开级联删除会失效）。
- service 是**同步函数**：`.all() / .get() / .run()` 收尾，不要引入 `await`。只有 route 因读 body 才 `async`。
- `.run()` 返回 void，拿不到影响行数 —— 需要计数就重新 `select`。
- 冗余计数 `question_bank.question_count` 用 `syncBankCounts(tx, bankIds)` 在**同一事务**内重算，禁止改用手写 `+1/-1` 或触发器。
- 跨表写操作包在 `db.transaction((tx) => ...)` 里（如导入题目、交卷、换库）。
- 新增表/列后：改 `schema.ts` → `bun run db:generate` → 启动时 `migrateDb()` 自动应用。

**判分口径（改动前先读 `lib/grading.ts`）**
- 选择/多选：选项键集合完全相等（`normalizeChoice`：去重、大写、排序）。
- 判断：布尔值相等。
- 填空：按空顺序逐一比较，`normalizeBlank` 去首尾空格、折叠内部空白、忽略大小写。
- 未作答（`null` 或空数组）一律算错；熟练度答对 `+1`（上限 4），答错直接降到 1。

**分页**
- 题目列表 `page` / `size` **必填无默认值**，缺失直接 422 并指明字段；`size` 上限 100。其它列表用各自的 `limit` 语义，不要强行抽公共 schema。

**web/ 代码风格**
- 与 server 同风格：2 空格、单引号、**行尾不加分号**、多行结构带尾逗号。`verbatimModuleSyntax` 已开，纯类型导入用 `import type`。
- 无路径别名，相对路径且省略扩展名（`./routeTree.gen`）。**唯一例外**：`vite.config.ts` 里导入 app 代码必须带 `.ts`（Vite 未来的 `configLoader: 'native'` 不支持无扩展名，`tsconfig` 已开 `allowImportingTsExtensions`）。
- **字号刻度在 `styles.css` 的 `@theme` 里统一改**：`text-xs` = 13px、`text-sm` = 15px、`text-base` = 16px，比 Tailwind 默认各大一档（整体观感偏小，2026-12-07 调过一次）。新增文字一律用 `text-xs / text-sm / text-base`，不要写 `text-[13px]` 这类死值，否则下次调整漏掉。
- ui-sdk **没有根入口**，必须按子路径导入：`import { Button } from '@ui-sdk/react/button'`；`@ui-sdk/core` 与 `@ui-sdk/react` 版本必须完全一致（peer 依赖），升级时两个一起升。
- 样式只走 Tailwind：颜色/圆角/字体用 `styles.css` 里映射过的 token（`bg-paper`、`text-ink`、`text-muted-foreground`、`border-line`、`text-accent`、`rounded-ui`…），**不要在组件里写死色值**。缺 token 就在 `@theme inline` 里加一行映射，不要绕过映射直接写 `var(--pb-*)`。
- 配色是原型那套**纸本编辑风**：暖纸底（`#F4EEE2` / 深色 `#17130F`）、暖墨字、单一烧橙强调（`#C2410C`），标题用衬线（`font-display`），元信息用等宽（`font-mono`）。实现方式是在 `styles.css` 的 `:root` 里**覆盖 ui-sdk 的 `--ui-*`**（`--ui-background` → 纸色、`--ui-input` → 线色、`--ui-radius` → 3px 等），所以 ui-sdk 的 Button / Dialog / Toggle / SegmentedControl 自动就是纸本风，不用逐个改组件。
- 注意 `text-muted` 是**面**色（`--ui-muted` → 纸沉色），文字用 `text-muted-foreground`；最弱一档的元信息用 `text-faint`（原型 `--muted-2`）。写错会变成「浅底浅字看不见」。
- 阴影不能用 `light-dark()`：它是颜色函数，包整条 shadow 列表会让 `box-shadow` 整条失效；深色值改用 `@media (prefers-color-scheme: dark) :root:not([data-color-scheme='light'])` + `[data-color-scheme='dark']` 两处覆盖。同理，`shadow-[var(--pb-shadow-2)]` 在 Tailwind v4 里不生效，要用任意属性写法 `[box-shadow:var(--pb-shadow-2)]`。
- 深浅色由 ui-sdk 的 `light-dark()` + `color-scheme` 驱动，切换**不改任何色值**：`createColorScheme`（`src/lib/color-scheme.ts`）把 `light` / `dark` / `system` 写到 `<html data-color-scheme>`，`styles.css` 里三条 `[data-color-scheme=...] { color-scheme: ... }` 决定 `light-dark()` 解析成哪一边。
- 首屏不能闪：`vite.config.ts` 的 `ui-sdk-preferences` 插件用 `preferencesScript([colorScheme])` 往 `<head>` 最前面塞一段内联脚本，在 React 起来之前就把 `data-color-scheme` 设好。**别删这个插件**，删了用户选深色、系统是浅色时会先白一下。
- 切换器是 `components/color-scheme-switcher.tsx`（ui-sdk `SegmentedControl`）：指示条位置/尺寸由组件写进 `--segmented-control-indicator-{left,top,width,height}`，样式里只负责把它画出来；选中态用 `aria-checked:` 变体，不是 `data-*`。
- **`transition-delay` 有坑**：`web.css` 给按钮/菜单项设了 `transition: filter 0s linear 0.3s`（pending 态用），这条简写把 `transition-delay` 定成 **0.3s**。自己加的 `transition-colors` 只覆盖 property/duration/timing，不覆盖 delay，于是 hover 要干等 300ms 才变色。所以按钮和胶囊必须带 `delay-0`，需要 pending 时用 `data-pending:delay-150` 把延迟还给 ui-sdk。
- **切主题要压制颜色过渡**：`applyColorScheme()` 先给 `<html>` 加 `data-switching-theme`，100ms 后移除；`styles.css` 里这条规则把 `transition-property` 白名单成几何/透明度属性。不这么做，带 `transition-colors` 的按钮会把 `color` / `background-color` 补间 150ms，看起来比其它元素慢半拍。白名单而不是 `transition: none`，是为了保住切换器指示条的滑动动画。

**design/ 原型约定**
- 纯静态：双击 HTML 即可运行，或 `npx serve design`；不引入构建工具、npm 依赖或 ES module 打包。
- 脚本是 IIFE + 全局对象（`window.PB`、`PBUI`、`PB_DATA`），不是模块；新增逻辑沿用该形态。
- 颜色/字阶/间距只取自 `assets/css/tokens.css` 的 CSS 变量，暗色走 `[data-theme="dark"]`；不要在组件里写死色值。
- 调试卷：`?theme=light|dark`、`?empty=1`（首页五区强制空态）。

## 5. Key Rules & Boundaries

**禁止**
- 禁止手改 `server/drizzle/**`（`*.sql`、`meta/*`）——那是 `db:generate` 的产物；也不要用 `drizzle-kit migrate`（它走 better-sqlite3，本项目用 `bun:sqlite` 的 migrator）。
- 禁止提交 `server/data/` 与任何 `*.db` / `*.db-wal` / `*.db-shm`（已在 `.gitignore`）；不要用 `bun run seed:reset` 之外的方式清库。
- 禁止新增 `better-sqlite3`、`dotenv`、ORM 外的 SQL 客户端等替代实现；不要为「顺手」引入新依赖，先问。
- 禁止在 route 里直接操作 `db` 或写业务判断；禁止在 service 里拼 HTTP 响应。
- 禁止把 `answer` / `analysis` 泄漏到组卷接口 `POST /practices/prepare` 的返回（答题页只能拿 `PracticeBrief`）。
- 禁止绕过 zod：不要在 route 里 `await c.req.json()` 后手工判断字段。
- 禁止手改 `web/src/routeTree.gen.ts`（TanStack Router 插件生成，`dev` / `build` 会覆盖）。
- 禁止手改 `web/src/api/generated/**`（hey-api 产物，`bun run api:gen` 会整个覆盖）；要改生成的类型或函数签名，改 `server/src/openapi.ts` 再重跑生成。
- 禁止让生成器直连 `http://localhost:3000/openapi.json`，也禁止手工编辑 `server/openapi.json`（它是 `openapi:dump` 的产物，改了下次导出就丢）。
- 禁止在 `web/` 引入第二套样式体系（CSS Modules、styled-components、另一个 UI 库）：样式只走 Tailwind + ui-sdk，交互只走 ui-sdk。
- 禁止在 `web/` 里改 `vite.config.ts` 的插件顺序（`tanstackRouter` 必须在 `react` 之前），也不要关掉 `autoCodeSplitting`。

**必须**
- 新增/删除/改名任何 `/api` 路由，**必须同步 `src/openapi.ts`**：`tests/openapi.test.ts` 会校验「路由有文档、文档无幽灵路由、所有 `$ref` 可解析」，漏改直接测试失败。
- 改了 `src/openapi.ts` 之后**必须**在 `web/` 跑 `bun run api:gen`，把 `server/openapi.json` 与 `web/src/api/generated/` 一起提交；只改一边会让前端类型跟后端契约漂移。
- 新增校验逻辑放 `schemas/`，新增判分逻辑放 `lib/grading.ts`，新增响应/错误形态放 `lib/`，保持单一入口。
- 写测试时沿用现有模式：文件顶部先 `process.env.DB_FILE = ':memory:'`，再 `await import('../src/app')` 和 `await import('../src/db/client')`，然后 `migrateDb()`。顺序错了会连到 `data/app.db` 污染本地数据。
- 同一测试文件内共享一个内存库，用例之间会看到彼此写入的数据 —— 新增用例要考虑顺序/唯一性，不要假设干净库。
- 改完代码的最小验证组合：`bun test tests/<相关>.test.ts` → `bun run typecheck` → 涉及契约时跑 `bun test tests/openapi.test.ts`。
- 提交信息沿用现有风格：`feat:` / `fix:` / `style:` / `docs:` / `test:` / `chore:` + 中文短句（单行）。

**已知边界（不要把现状当 bug 修）**
- 无鉴权、无多用户隔离；`/api/*` 对所有来源放开 CORS，属本机单用户的设计取舍。
- 组卷不落库，刷新即丢进度；练习记录只在交卷时写入。
- `tag` 筛选是对 JSON 列的 `LIKE` 子串匹配，不是精确集合。
- 题干是纯文本，不支持 Markdown/图片/公式。
- `design/` 尚未调用真实 API；`scripts/extract-seed.ts` 依赖 `design/assets/js/data.js`，前端接后端后该脚本可删。
- `web/` 只有工作台（`/`）接了真实数据：五区（题库 / 最近加入试题 / 最近练习 / 题表 / 我的收藏）+ 抽题弹窗。`/questions`、`/import`、`/practices/$publicId` 都是占位页；组卷结果不落库，抽完不跳转。
- 生成的请求函数名由 URL 推导（契约没有 `operationId`），形如 `getApiQuestionsById`；这是契约缺口，不是生成器 bug。
- 测试未覆盖：并发交卷、真实浏览器渲染 Scalar（CDN 离线会白屏）、旧库升级迁移、万题量性能。

## 6. 改动前自检

1. 这次改的是 `schemas` / `services` / `routes` 哪一层？有没有越层？
2. 动了表结构吗？→ `bun run db:generate`，并确认未手改 `drizzle/`。
3. 动了 API 形状吗？→ 同步 `openapi.ts`，跑 openapi 测试。
4. 错误路径是否走 `ApiError` + `ok/fail`，状态码是否符合 400/404/409/422 的约定？
5. `bun test`（或单文件 + `-t`）与 `bun run typecheck` 是否都过？
6. 改的是 `web/` 吗？→ `bun run typecheck` + `bun run build`；新增路由确认 `routeTree.gen.ts` 已重新生成；样式是否只用了映射过的 token。
7. 动了 `server/src/openapi.ts` 吗？→ `bun run openapi:dump` → `web` 里 `bun run api:gen`，并确认 `generated/` 的 diff 只包含预期变更。
