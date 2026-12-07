# 代码风格与约定

> 属于 [AGENTS.md](../AGENTS.md) 的详细规范；命令与目录结构见根文档。

## 格式（无工具强制，靠对齐现有代码）

- server：2 空格缩进、单引号、**行尾不加分号**、多行结构带尾逗号。`design/assets/js/` 相反：使用分号。各自目录内保持一致。
- 导入顺序：第三方包 → 本地相对路径；纯类型导入一律 `import type`（`verbatimModuleSyntax: true`）。
- server 侧**无路径别名**，全部相对路径且省略扩展名（`./lib/responses`，不写 `.ts`）；`web/` 有 `@/*` 别名，见下文。

## 命名

- 数据库：表名单数 `snake_case`（`question_bank`、`practice_answer_log`），列名 `snake_case`（`bank_id`、`question_snapshot_json`）；TS 字段用 `camelCase`，JSON 列以后缀 `Json` 命名（`optionsJson`、`answerJson`）。
- 领域值：题型枚举 `single | multiple | judge | blank`，熟练度 `0–4`，`AnswerValue = (string | boolean)[]`。判断题答案用布尔 `[true]`，不是 `'T'/'F'`。
- 内部 ID：`newId('bank')` → `bank-xxxxxxxx`（8 位 base36）；对外标识用 `practice_record.public_id`（UUID），**API 只用 publicId，不暴露内部 id**。

## 类型与校验

- `tsconfig` 开启 `strict` + `noUncheckedIndexedAccess`：数组/索引访问结果是 `T | undefined`，需要显式收窄或 `as T`，不要随手断言吞掉 null。
- 所有入参必须走 `src/schemas/` 的 zod schema，再由 `readJson` / `readQuery` / `readParam` 执行。**不要用 `zValidator`**（会绕开统一的 422 结构）。
- zod 为 v4：用 `z.enum([...])`，自定义文案用 `{ error: '...' }`（v4 写法，不是 `{ message }`）；查询参数用 `z.coerce.number()`；CSV 参数用 `.transform(s => s.split(','))`。
- 更新类接口先「合并 → 整体再校验」：`updateQuestionBody` 全字段 optional + `.refine(v => Object.keys(v).length > 0)`。

## 响应与错误

- 成功：`ok(c, data)` → `{ ok: true, data }`；创建用 `ok(c, data, 201)`。
- 失败：只抛 `ApiError` 工厂 —— `badRequest`(400，非法 JSON)、`notFound`(404)、`conflict`(409)、`unprocessable`(422，校验失败)。禁止在 route 里直接 `c.json({ error: ... })` 或 `c.text()`。
- 422 的 `details` 是 `[{ path, message }]`，由 `lib/validate.ts` 统一生成，前端用它标字段。
- 校验失败一律 422，不是 400；「资源不存在」用 404，不要用 422 代替。

## 数据库与事务

- `db/client.ts` 启动即执行 `PRAGMA journal_mode = WAL` + `PRAGMA foreign_keys = ON`（SQLite 默认关闭，不显式打开级联删除会失效）。
- service 是**同步函数**：`.all() / .get() / .run()` 收尾，不要引入 `await`。只有 route 因读 body 才 `async`。
- `.run()` 返回 void，拿不到影响行数 —— 需要计数就重新 `select`。
- 冗余计数 `question_bank.question_count` 用 `syncBankCounts(tx, bankIds)` 在**同一事务**内重算，禁止改用手写 `+1/-1` 或触发器。
- 跨表写操作包在 `db.transaction((tx) => ...)` 里（如导入题目、交卷、换库）。
- 新增表/列后：改 `schema.ts` → `bun run db:generate` → 启动时 `migrateDb()` 自动应用。

## 判分口径（改动前先读 `lib/grading.ts`）

- 选择/多选：选项键集合完全相等（`normalizeChoice`：去重、大写、排序）。
- 判断：布尔值相等。
- 填空：按空顺序逐一比较，`normalizeBlank` 去首尾空格、折叠内部空白、忽略大小写。
- 未作答（`null` 或空数组）一律算错；熟练度答对 `+1`（上限 4），答错直接降到 1。

## 分页

- 题目列表 `page` / `size` **必填无默认值**，缺失直接 422 并指明字段；`size` 上限 100。其它列表用各自的 `limit` 语义，不要强行抽公共 schema。

## web/ 代码风格

- 缩进 2 空格；`verbatimModuleSyntax` 已开，纯类型导入用 `import type`。
- 引号 / 分号目前两种风格并存：早期文件（home、questions、import、`__root`、`ui/`）是双引号 + 分号；`features/practice`、`features/library` 等新代码是单引号 + 无分号。**改哪个文件就跟哪个文件，不要跨文件批量格式化**（用户会手动调格式，批量改只会制造无关 diff）。
- `@/` 路径别名存在（`@/*` → `src/*`，coss 组件内部写死 `@/lib/utils`）。业务代码沿用相对路径；`@/components/ui/*`、`@/lib/utils` 用别名。不要为了「统一」把整片相对路径改成 `@/`。
- **字号刻度在 `styles.css` 的 `@theme` 里统一改**：`text-xs` = 13px、`text-sm` = 15px、`text-base` = 16px，比 Tailwind 默认各大一档（整体观感偏小，2026-12-07 调过一次）。新代码优先用 `text-xs / text-sm / text-base`；原型里的 11px 元信息仍用 `text-[11px]`，不要再加新的 `text-[13px]` 这类与刻度重复的死值。
- **UI 组件来自 coss ui**（shadcn 注册表 + Base UI，`@base-ui/react`）：组件在 `src/components/ui/`，从 `@/components/ui/<name>` 导入。coss 组件用 `data-slot` 选择器和 `data-checked` / `data-pressed` 等状态属性，不是 aria-*（详见 `.agents/skills/coss/`）。
- 样式只走 Tailwind：颜色/圆角/字体用 `styles.css` 里映射过的 token（`bg-background`、`text-foreground`、`text-muted-foreground`、`border-border`、`text-brand`、`rounded-md`…），**不要在组件里写死色值**。缺 token 就在 `@theme inline` 里加一行映射。
- 配色是原型那套**纸本编辑风**：暖纸底（`#F4EEE2` / 深色 `#17130F`）、暖墨字、单一烧橙强调（`#C2410C`，映射为 `--brand`），标题用衬线（`font-heading`），元信息用等宽（`font-mono`）。深浅色通过 `.dark` 类切换（coss 约定），token 在 `styles.css` 的 `:root` 和 `.dark` 两处定义。
- 注意 `text-muted` 是**面**色（`--muted` → 纸沉色），文字用 `text-muted-foreground`；最弱一档的元信息用 `text-faint`（原型 `--muted-2`）。写错会变成「浅底浅字看不见」。
- 主题：`src/lib/theme.ts`（读写 localStorage `pb.theme`、切换 `.dark` 类）+ `src/lib/use-theme.ts`（React hook）。`index.html` 内联首屏脚本早于样式设置 `.dark`，避免闪白。切换器是 `components/color-scheme-switcher.tsx`，单个图标按钮（Sun/Moon）在 light/dark 间切换。
- **抽题弹窗**（`components/draw-dialog.tsx`）对齐原型 `design/index-hero.html#modal-draw`：chip 是胶囊 + 选中墨底纸字（`data-checked:bg-foreground data-checked:text-background`），题量用 Slider + note，footer 的「开始练习」是烧橙（`bg-brand`）。`DialogPopup` 要 `showCloseButton={false}`，否则 header 出现重复 ✕。
- **全局噪声层**：`routes/__root.tsx` 里放 `<div aria-hidden className="bg-noise" />`，样式在 `styles.css`（fixed、`z-index: 1`、`opacity: .02`、`pointer-events: none`），图片是 `public/noise.png`，CSS 里必须写 `/noise.png`。它低于顶栏 `z-40`、操作条 `z-45`、弹窗 `z-50`，只覆盖页面主体。

## web/ 测试（vitest）

- `vitest.config.ts`（jsdom + globals + `@testing-library/react`），setup 在 `src/test/setup.ts`。
- 命令：`bun run test`（单次）/ `bun run test:watch`（监听）；当前 3 文件 / 14 条（format / use-page-title / color-scheme-switcher）。
- 测试文件命名 `*.test.ts(x)`，放被测模块旁边。纯逻辑（`lib/`）优先写单测，组件用 `@testing-library/react` + `@testing-library/user-event`。
- 测主题相关组件时，`beforeEach` 里清 `localStorage` 和 `.dark` 类；jsdom 缺 `matchMedia`，已在 setup 里补桩。

## design/ 原型约定

- 纯静态：双击 HTML 即可运行，或 `npx serve design`；不引入构建工具、npm 依赖或 ES module 打包。
- 脚本是 IIFE + 全局对象（`window.PB`、`PBUI`、`PB_DATA`），不是模块；新增逻辑沿用该形态。
- 颜色/字阶/间距只取自 `assets/css/tokens.css` 的 CSS 变量，暗色走 `[data-theme="dark"]`；不要在组件里写死色值。
- 调试卷：`?theme=light|dark`、`?empty=1`（首页五区强制空态）。
