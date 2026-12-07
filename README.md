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

需要 Bun 1.4+。两个终端分别启动：

```bash
# 终端 1：后端 http://localhost:9901
cd server
bun install
bun run seed      # 首次运行：建库并灌入示例数据
bun run dev

# 终端 2：前端 http://localhost:9902（/api 代理到 9901）
cd web
bun install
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
