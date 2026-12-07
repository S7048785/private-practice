# AGENTS.md

面向 AI 编码代理（OpenCode / Claude Code / Codex）的上下文规范。**命令默认在 `server/` 目录下执行**；涉及前端的命令一律在 `web/` 下执行（见 2.2）。

## 1. Project Overview

个人题库练习工具「练习簿」：导入题目、按题库/题表/题型筛选、组卷刷题、交卷判分与历史回看。单用户、无登录、无鉴权，数据落在本机一个 SQLite 文件。

仓库不是 monorepo：根目录没有 `package.json` / workspaces，只有三个并列目录，各自独立安装依赖。
- `server/`：唯一可运行的后端服务，分层单体（route → service → drizzle），同时对外提供 REST API 与 Scalar 文档页。
- `design/`：零依赖、零构建的静态 HTML/CSS/JS 交互原型，用 localStorage 模拟后端，**尚未与 server 联调**。
- `web/`：正式前端 SPA，工作台、题库页、导入页、答题页、练习回看、题库/题表管理共七个页面全部接真实 API。

技术栈（精确版本见 `server/package.json`）：Bun 1.4.x（运行时 + `bun:sqlite` + `bun:test`）、Hono 4.13、Drizzle ORM 0.45（`drizzle-orm/bun-sqlite`）、SQLite、Zod 4.6、TypeScript 7.0（strict）、`@scalar/hono-api-reference` 0.12、OpenAPI 3.1（手写契约）。

前端技术栈（精确版本见 `web/package.json`）：Vite 8（`bun --bun` 跑在 Bun 运行时上）、React 19.3、TanStack Router 1.171（文件式路由 + `@tanstack/router-plugin`）、Tailwind CSS 4.3（`@tailwindcss/vite`）、coss ui（shadcn 注册表 + `@base-ui/react` 1.9，组件已拷进 `src/components/ui/`）、lucide-react、`@hey-api/openapi-ts` 0.99（从 `server/openapi.json` 生成类型 + SDK）、vitest 5.1 + Testing Library、TypeScript **6.0**（strict）。

> `web/` 用 TS 6 而不是 server 的 TS 7：`@hey-api/openapi-ts` 依赖 TypeScript 经典 compiler API（`ts.SyntaxKind` 等），而 TS 7 是 Go 版，主入口只导出 `lib/version.cjs`，API 全搬到 `typescript/unstable/ast`，跑生成器会直接 `TypeError`。两边互不影响，别为了「统一」把 `web/` 升到 7。

## 2. Build, Lint & Test Commands

```bash
cd server
bun install                 # 安装依赖（bun.lock 已入库）
bun run seed                # 首次初始化：应用迁移 + 灌入 3 库 / 26 题 / 3 表 / 3 记录
bun run seed:reset          # 清空后重灌（会删本地数据，执行前需确认）
bun run dev                 # 开发服务器，bun --watch，http://localhost:9901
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

**没有 lint / format 命令。** 仓库未安装 ESLint / Biome / Prettier，不要凭空执行 `bun run lint`。改代码时对齐周边风格（见 [docs/code-style.md](docs/code-style.md)）。

**没有构建步骤。** Bun 直接执行 TypeScript，`package.json` 无 `build` 脚本；不要新增打包配置。

环境变量只有两个（无 dotenv，不读取 `.env`）：`PORT`（默认 9901）、`DB_FILE`（默认 `./data/app.db`，测试用 `:memory:`）。

### 2.2 前端（`web/`）

```bash
cd web
bun install          # 安装依赖（bun.lock 已入库）
bun run dev          # 开发服务器 http://localhost:9902，/api 代理到 localhost:9901
bun run build        # 生产构建，产物在 web/dist（gitignored）
bun run preview      # 预览构建产物
bun run typecheck    # tsc --noEmit
bun run test         # vitest run（当前 2 文件 / 11 条）
bun run test:watch   # vitest 监听
bun run api:gen      # 重新生成请求代码：server 导出 openapi.json → hey-api 生成 src/api/generated
```

**契约 → 前端代码的唯一链路**（顺序固定，不要跳步）：

```
server/src/openapi.ts  ──bun run openapi:dump──▶  server/openapi.json  ──openapi-ts──▶  web/src/api/generated/
```

`web` 里的 `bun run api:gen` 已经把这两步串起来（内部先 `bun --cwd=../server run openapi:dump`），所以改完 `openapi.ts` 只需要在 `web/` 跑一次 `bun run api:gen`。**不要**让生成器去连 `http://localhost:9901/openapi.json`：生成结果不该依赖后端进程是否在跑。

**没有 lint / format 脚本**（未装 ESLint / Biome / Prettier，别凭空执行 `bun run lint`）。前端单元测试用 vitest：`bun run test` / `bun run test:watch`，测试文件放被测模块旁边、命名 `*.test.ts(x)`。

前端的最小验证组合：`bun run typecheck` → `bun run test` → `bun run build`。新加路由后必须跑一次 `dev` 或 `build`，否则 `routeTree.gen.ts` 不会更新、类型里也看不到新路由。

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
├── vite.config.ts          # 插件顺序 tanstackRouter → react → tailwindcss；/api 代理到 9901
├── openapi-ts.config.ts    # hey-api 配置：输入 ../server/openapi.json，输出 src/api/generated
├── tsconfig.json           # strict + noUncheckedIndexedAccess；@/* → src/*
├── src/
│   ├── main.tsx            # createRouter + RouterProvider，全站唯一挂载点
│   ├── routeTree.gen.ts    # 路由树（TanStack Router 插件生成，禁止手改）
│   ├── vite-env.d.ts       # VITE_API_BASE_URL 的类型声明
│   ├── styles.css          # Tailwind 入口 + 纸本 token（:root/.dark）+ 字号刻度 + 滚动条 + .bg-noise
│   ├── api/
│   │   ├── client.ts       # API 唯一入口：配 baseUrl + 转出 SDK 与类型
│   │   ├── helpers.ts      # unwrap()：从 { ok, data } 信封取业务数据，失败抛错
│   │   └── generated/      # hey-api 产物（client/core/sdk.gen/types.gen），禁止手改
│   ├── components/         # 通用件（section-head / empty-state / type-tag / confirm-dialog / draw-dialog / 主题切换）+ ui/（coss 组件）
│   ├── features/           # 按领域拆的页面组件：home / questions / import / practice / library
│   ├── lib/
│   │   ├── theme.ts / use-theme.ts # .dark 类切换，localStorage pb.theme
│   │   ├── format.ts       # 题型中文名/分布、relTime、practiceTime
│   │   ├── practice-session.ts # 答题会话（sessionStorage pb.practice）
│   │   └── utils.ts        # cn()
│   └── routes/             # 文件式路由：__root 根布局，index/questions/import/practice/practices.$publicId/banks/sheets 业务页
├── public/noise.png        # 全局纸面噪声（styles.css 里用 /noise.png 引用）
└── dist/                   # 构建产物（gitignored）
```

`server/` 侧配套多了两样：`openapi.json`（`openapi:dump` 导出的契约快照，入库，前端生成器读它）和 `scripts/dump-openapi.ts`。

## 4. 详细规范（docs/）

深层约定已拆到 `docs/`，AGENTS.md 只保留命令与目录结构：

| 文档 | 内容 |
|---|---|
| [docs/architecture.md](docs/architecture.md) | 服务端分层职责、新增业务模块顺序 |
| [docs/web-conventions.md](docs/web-conventions.md) | 前端路由 / loader / 请求 / 组件约定 |
| [docs/api.md](docs/api.md) | 接口速查表 |
| [docs/code-style.md](docs/code-style.md) | 格式、命名、校验、错误、事务、判分、web 样式与测试、design 原型 |
| [docs/rules.md](docs/rules.md) | 禁止 / 必须 / 已知边界 |
| [docs/checklist.md](docs/checklist.md) | 改动前自检清单 |
