# practice-demo-server

练习簿后端：**Bun + Hono + Drizzle ORM + SQLite（bun:sqlite）**。
单用户、无登录，数据落在本机一个 SQLite 文件里。

```bash
bun install
bun run seed          # 首次：应用迁移 + 灌入示例数据
bun run dev           # http://localhost:3000
```

`bun run seed:reset` 清空后重灌；`bun test` 用内存库跑主流程测试；`bun run typecheck`。

| 变量 | 默认 | 说明 |
|---|---|---|
| `PORT` | `3000` | 监听端口 |
| `DB_FILE` | `./data/app.db` | SQLite 文件路径，`:memory:` 用于测试 |

---

## 1. 表结构

按数据库设计文档实现，实际列名如下（`json` 表示以 TEXT 存 JSON）。

### question_bank 题库

| 列 | 类型 | 说明 |
|---|---|---|
| id | text pk | |
| name | text not null | |
| desc | text null | 可空 |
| question_count | integer default 0 | 冗余计数，题目增删/换库后同事务内重算 |
| created_at | integer(ms) | 新增列，用于稳定排序 |

### question 题目

| 列 | 类型 | 说明 |
|---|---|---|
| id | text pk | |
| bank_id | text → question_bank.id，级联删除 | |
| type | text | `single` / `multiple` / `judge` / `blank`（已移除 type_id） |
| stem | text | 题干 |
| options_json | json `[{key,text}]` | 选择题有值；判断/填空题为 `[]` |
| answer_json | json | 单选 `["A"]`、多选 `["A","C"]`、判断 `[true]`、填空 `["网络"]` |
| analysis | text null | 解析 |
| tags_json | json `string[]` null | 知识点标签；null = 未标注 |
| familiarity | integer default 0 | 0 未刷 / 1 生疏常错 / 2 模糊 / 3 较熟 / 4 已掌握 |
| review_count | integer default 0 | 累计作答次数 |
| starred | integer(bool) default 0 | 收藏（原型首页有「我的收藏」，设计稿漏了此列） |
| created_at / updated_at | integer(ms) | |

### practice_record 练习记录

| 列 | 类型 | 说明 |
|---|---|---|
| id | text pk | 内部主键 |
| public_id | text unique | 对外标识，`crypto.randomUUID()` |
| name | text null | 新增列，历史列表要显示标题（题库名 · 随机抽题 / 题表名） |
| total_count / correct_count / error_count | integer | 交卷时按明细汇总写入（原稿 `corrent_count` 拼写已修正） |
| created_at | integer(ms) | 原稿写作 `create_at`，与其它表统一 |

### practice_answer_log 答题明细

| 列 | 类型 | 说明 |
|---|---|---|
| id | text pk | |
| practice_record_id | text → practice_record.id，级联删除 | |
| question_id | text，**不建外键** | 题目删了历史也要留得住，明细靠快照自足 |
| answer_json | json null | 本次作答；null = 未作答 |
| is_correct | integer(bool) | |
| question_snapshot_json | json | `{ type, stem, options, answer, analysis }` |
| sort_order | integer | 新增列，保证回看顺序稳定 |

### question_sheet 题表 / question_sheet_item 关联

`question_sheet(id, name, desc null, created_at)`；
`question_sheet_item(id, sheet_id → 级联, question_id → 级联, sort_order)`，
唯一索引 `(sheet_id, question_id)`，普通索引 `(sheet_id, sort_order)`。

---

## 2. 目录与分层

```
server/
├── drizzle/                 drizzle-kit generate 产出的 SQL 迁移（入库）
├── scripts/extract-seed.ts  把 design/ 原型数据转成 seed-data.json（一次性）
├── tests/app.test.ts        内存库上的主流程测试
└── src/
    ├── index.ts             入口：迁移 + 启动 Bun.serve
    ├── app.ts               Hono 装配：中间件、错误处理、路由挂载
    ├── types.ts             领域共享类型（题型、答案、快照、熟练度）
    ├── db/{schema,client,seed}.ts
    ├── middleware/error.ts  ApiError / 约束冲突 / 兜底 → 统一错误响应
    ├── lib/                 responses、validate、http-error、ids、grading
    ├── schemas/             zod 入参定义
    ├── services/            查询与事务（同步 API）
    └── routes/              HTTP 入口
```

新增模块顺序：`schemas/x.ts` → `services/x.ts` → `routes/x.ts` → `app.ts` 挂 `/api/x`。

## 3. 关键取舍

**没有 type_id。** 设计稿里 `type_id` + `type` 并存，但没定义题型字典表。两个字段一旦不同步就是脏数据，所以只留 `type` 枚举；将来真要题型可配置，再单独加 `question_type` 表并把 `type` 改成外键。

**迁移由运行时执行。** `drizzle-kit generate` 只产 SQL，启动时 `migrate()` 应用 —— 因为 drizzle-kit migrate 走 better-sqlite3，而 Bun 用 `bun:sqlite`。部署不需要额外工作。

**service 全部同步。** `bun:sqlite` 是同步驱动，查询以 `.all() / .get() / .run()` 收尾；只有 route 因为读 body 才 async。`.run()` 返回 void，要拿影响行数得先 select 计数。

**统一响应包。** 成功 `{ ok: true, data }`，失败 `{ ok: false, error: { code, message, details? } }`；404 与未捕获异常由 `app.onError` / `app.notFound` 兜住。

**判分口径**（`lib/grading.ts`）：选择题比较选项键集合（答案键统一大写、排序）；判断题比较布尔值；填空题按空逐一比较，忽略首尾空格、内部空白折叠与大小写；未作答一律算错。

**交卷才落库。** 组卷接口 `POST /practices/prepare` 只返回不含答案的题目；`POST /practices` 一次事务写入 record + 明细并判分。代价是刷新页面丢进度，所以 `practice_record` 不需要 status 字段（与设计稿一致）。

**熟练度自动推进**：答对 `familiarity + 1`（上限 4），答错直接降到 1；`review_count` 只统计真正作答的题，跳过空答案。

**question_count 用应用层重算**，不用触发器：`update question_bank set question_count = (select count(*) ...)` 在题目增删、换库的事务里执行，逻辑集中在一处，不会漂移。

**题目选项键统一大写**（A–D、判断题 T/F —— 判断题已改为布尔答案，不再用 T/F）；导入兼容原型 JSON 的 `{ k, t }`。

## 4. 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/stats` | 工作台首屏：banks/questions/sheets/starred 计数 + 最近题目 + 最近练习 |
| GET/POST | `/api/banks` | 列表（含 question_count、题型分布）/ 建库 |
| GET/PATCH/DELETE | `/api/banks/:id` | 详情 / 改名 / 删库（有题返回 409） |
| GET | `/api/questions` | **必填** `page`（页码）、`size`（每页条数 1–100）；可选 `bankId`、`sheetId`、`types=single,judge`、`q`、`starred=1`、`tag` |
| POST | `/api/questions/import` | `{ bankId, items: [...] }`，逐条校验后整批入库 |
| GET/PATCH | `/api/questions/:id` | 详情 / 部分更新（合并后整体再校验） |
| PUT | `/api/questions/:id/star` | `{ starred? }`，不传即切换 |
| DELETE | `/api/questions` | body `{ ids }` 批量删除 |
| DELETE | `/api/questions/:id` | 单题删除 |
| GET/POST | `/api/sheets` | 题表列表（含题数）/ 建表 |
| GET/PATCH/DELETE | `/api/sheets/:id` | 详情（按 sort_order 带题）/ 改名或整体替换题目 / 删除 |
| POST | `/api/practices/prepare` | 组卷，不落库：`{ sheetId }` / `{ questionIds }` / `{ bankId, types, count, scope }` |
| POST | `/api/practices` | 交卷：`{ name?, answers: [{ questionId, answer }] }` |
| GET | `/api/practices?limit=` | 练习记录列表 |
| GET | `/api/practices/:publicId` | 明细回看（含快照、正确答案、解析） |

### 题目分页查询

`GET /api/questions?page=1&size=20`

| 参数 | 必填 | 说明 |
|---|---|---|
| page | ✅ | 页码，从 1 开始 |
| size | ✅ | 每页条数，1–100 |
| bankId | | 按题库过滤 |
| sheetId | | 按题表过滤（关联表 inner join），结果按题表内 `sort_order` 排序 |
| types | | CSV：`single,multiple,judge,blank` |
| q | | 题干关键字（LIKE） |
| starred | | `1`/`true` 只看已收藏，`0`/`false` 只看未收藏 |
| tag | | 知识点标签子串匹配 |

返回 `{ items, page, size, total, totalPages, typeCounts }`。`typeCounts` 只受「非题型」筛选影响，用来渲染题型 tab 的角标。不带 `sheetId` 时按 `created_at desc, id asc` 排序 —— 批量导入的题目 createdAt 可能同毫秒，只按时间排序会导致翻页漏题或重复。

`page`/`size` 刻意没有默认值：缺参数直接 422 并指明缺哪个字段，而不是悄悄按第 1 页处理。


导入 JSON：

```json
{
  "bankId": "net",
  "items": [
    { "type": "single", "stem": "…", "options": [{ "key": "A", "text": "…" }], "answer": ["A"], "tags": ["HTTP"] },
    { "type": "judge",  "stem": "…", "answer": [true] },
    { "type": "blank",  "stem": "…是 ____ 层", "answer": ["网络"] }
  ]
}
```

## 5. 接口文档（OpenAPI + Scalar）

启动后打开 **http://localhost:3000/docs** —— Scalar 渲染的交互式文档，可直接在页面里发请求。

| 地址 | 内容 |
|---|---|
| `/docs` | Scalar UI |
| `/openapi.json` | OpenAPI 3.1 契约（给代码生成、Postman、CI 校验用） |
| `/docs/openapi.json` | Scalar 自己暴露的一份，UI 实际读它 |

契约是**手写**在 `src/openapi.ts`，不是从 zod 自动推导：校验 schema 里大量 `.transform()`（`types` CSV → 数组、选项键 `k/t` → `key/text`），自动推出来的结构跟真实请求体对不上。代价是可能漂移，所以 `tests/openapi.test.ts` 做了三道校验：

1. **每个业务路由都必须有文档条目** —— 新加路由忘了写文档，测试直接失败并打印缺失清单；
2. **文档里不能有幽灵路由** —— 删了接口但没删文档同样失败；
3. **所有 `$ref` 必须能解析到 components** —— 防止手写时引用名打错。

替换掉 Swagger UI 的原因：Scalar 不用额外生成静态资源，`Scalar.serve()` 一个挂载点同时提供 UI 和 JSON；主题更适合深色界面。注意文档页默认从 jsdelivr CDN 加载 `@scalar/api-reference`，**完全离线**的环境需要把 `cdn` 指向本地自托管地址，否则页面空白。

## 6. 测试覆盖

`bun test` 共 46 条、3 个文件，全部跑在内存库上（`DB_FILE=:memory:` + 启动前 migrate），不碰本地 `data/app.db`。

| 文件 | 覆盖内容 |
|---|---|
| `tests/app.test.ts` | 统一响应结构与 404 兜底、422 字段定位；题库计数与题型分布；导入三种题型；组卷不泄答案；交卷判分与熟练度；按 publicId 回看；题目分页（切片 / 总页数 / 翻页不重不漏 / 题表顺序 / 组合筛选） |
| `tests/endpoints.test.ts` | 题库改名与 409 删库保护；题目编辑的合并校验、题目换库两边计数；收藏切换与显式置位；删题后计数同步；题表增删改与顺序；组卷四种入口；四种题型判分（乱序 / 小写 / 空格 / 字符串布尔）；重复题与未知题拦截；`tag`、`starred=0`、`size` 上限；stats 结构；坏 JSON 400；各接口 404 |
| `tests/openapi.test.ts` | 契约与路由双向一致（无缺失、无幽灵路由）、所有 `$ref` 可解析、`/docs` 渲染 Scalar 页面 |

**没覆盖的部分**（别把它当成「全部测过」）：

- **并发**：没有两个请求同时交卷 / 同时改同一题的用例。SQLite 是单写者，靠事务串行，但没有压测验证。
- **真实浏览器**：`/docs` 只断言了 HTML 里含 UI 与文档地址，没在浏览器里验证渲染结果（Scalar 走 CDN，离线会白屏）。
- **迁移升级**：只测了首次建表，没有「已有旧库升级到新版本」的用例。
- **性能**：没有万题量级的分页 / 搜索耗时基线。
- **前端联调**：接口按契约自测，尚未和真实前端页面联调过。

## 7. 已知边界

- 无鉴权、无多用户隔离，任何能访问端口的人都能读写全部数据。
- 组卷不落库：练习中断后进度只在内存/前端，无法续答。
- `tag` 筛选是对 JSON 列的 `LIKE` 匹配（命中子串，不能做精确集合运算）；题目量大时应拆 `question_tag` 关联表。
- 题干是纯文本；要支持图片/公式需把 stem 换成 Markdown/HTML 并存附件表。
- `scripts/extract-seed.ts` 依赖 `design/assets/js/data.js`，前端换成真实工程后该脚本可删。
