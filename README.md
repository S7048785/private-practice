# 练习簿

个人题库练习工具：导入题目 → 筛选/组卷 → 答题判分 → 历史回看。单用户、无登录，数据保存在本机 SQLite。

## 界面

<p align="center">
  <img src="docs/screenshots/home.jpg" width="49%" alt="工作台" />
  <img src="docs/screenshots/questions.jpg" width="49%" alt="题库" />
</p>
<p align="center">
  <img src="docs/screenshots/practice.jpg" width="49%" alt="答题" />
  <img src="docs/screenshots/review.jpg" width="49%" alt="练习回看" />
</p>

## 功能

- 工作台：题库、最近加入试题、最近练习、题表、我的收藏
- 题库页：题库/题表/题型/关键字筛选，收藏过滤，勾选组卷，单题编辑与删除
- 答题页：单选 / 多选 / 判断 / 填空，答题卡、收藏、交卷判分
- 练习回看：成绩统计、逐题对错、正确答案与解析、重新刷题
- 导入页：JSON 批量导入（逐条校验）或手动录单题
- 管理页：新建/删除题库与题表（空库才可删，题表从选题创建）

## 技术栈

| 层 | 技术 |
|---|---|
| `server/` | Bun + Hono + Drizzle ORM + SQLite |
| `web/` | React 19 + TanStack Router + Tailwind CSS 4 + coss ui |
| 契约 | 手写 OpenAPI 3.1 → `@hey-api/openapi-ts` 生成类型与请求函数 |
| 原型 | `design/` 下的零构建静态 HTML/CSS/JS |

## 本地运行

需要 Bun 1.4+。

**Windows 最省事：双击根目录的 `start.bat`** —— 它只是薄壳，逻辑全在 `scripts/launch.js`：
有产物就直接跑 `server/dist/index.js` 并打开浏览器，产物缺失才构建；窗口里 `Ctrl+C`（或关窗口）即停止。
只跑产物的话**不需要 `node_modules`**，构建才需要。

```bash
bun scripts/launch.js                # 直接跑产物（等价于双击 start.bat）
bun scripts/launch.js --build        # 强制重建前端 + 后端
bun scripts/launch.js --port=9930    # 换端口
bun scripts/launch.js --no-browser    # 不开浏览器
```

**生产模式：一条命令、一个端口**（后端顺带把 `server/public` 发出去，不开 vite）

```bash
bun run prod          # 构建前端 + 后端产物 → 用 dist 启动，页面与 API 都在 http://localhost:9901
bun run build         # 只构建：前端 → server/public，后端 → server/dist/index.js
bun run start         # 源码模式启动（TS 直接跑，改代码方便）
bun run start:dist    # 产物模式启动（跑打包后的 server/dist/index.js）
```

页面 `/`、深链接（`/banks`、`/practices/:publicId`）与 `/api/*` 全部走同一个端口，
刷新页面不会 404；接口文档在 `http://localhost:9901/docs`。

后端打包是普通的 `bun build`，不是 exe：产物约 420KB，**依赖（hono/drizzle/zod）已内联**，
所以部署只需要四样东西，不需要 `node_modules`、也不需要装依赖之外的东西：

```
dist/index.js     后端产物（需要 Bun 1.4+ 运行）
public/           前端产物（vite outDir）
drizzle/          迁移 SQL（启动时自动应用）
data/             运行时自动创建
```

首次从零开始（没有依赖 / 没有数据）：

```bash
cd server && bun install && bun run seed     # seed 建库并灌入示例数据
cd web && bun install
```

**开发模式：两个终端**（前端热更新 + `/api` 代理到 9901）

```bash
# 终端 1：后端 http://localhost:9901
cd server
bun run dev

# 终端 2：前端 http://localhost:9902（/api 代理到 9901）
cd web
bun run dev
```

常用检查：

```bash
cd server && bun run typecheck && bun test
cd web && bun run typecheck && bun run test && bun run build
```

## 目录

```
server/   后端服务、迁移、种子数据与测试
web/      前端 SPA
design/   交互原型（localStorage 模拟数据）
docs/     分层、前端约定、接口、代码风格、规则与自检清单
```

## 文档

- [AGENTS.md](AGENTS.md)：给编码代理的入口（命令、目录、详细规范索引）
- [docs/](docs/)：架构分层、前端约定、接口速查、代码风格、规则边界、改动前自检
