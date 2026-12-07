# 分层职责与边界

> 属于 [AGENTS.md](../AGENTS.md) 的详细规范；目录结构、命令见根文档。

## 服务端分层

- `routes/*.ts`：只做「读参数 → schema 校验 → 调 service → `ok()` 包响应」，不写 SQL、不写业务规则。文件名为复数（`banks.ts`、`questions.ts`）。
- `schemas/*.ts`：zod 定义 + 跨字段归一化（如 `normalizeQuestion`），文件名为单数。导出名形如 `createBankBody` / `questionListQuery`。
- `services/*.ts`：全部业务与 SQL，**导出同步函数**（`listBanks` / `getBank` / `createBank` / `updateBank` / `deleteBank` / `assertBanksExist`），DTO 类型 `XxxDto` 直接定义在 service 文件顶部。
- `lib/grading.ts`：判分与熟练度推进的唯一实现，任何新题型/新口径改这里。
- `lib/validate.ts`：`readJson` / `readJsonOptional` / `readQuery` / `readParam`，统一转 422。
- `middleware/error.ts`：`ApiError` → 统一 JSON；兜底 `UNIQUE constraint failed` → 409、`FOREIGN KEY` → 422。

## 新增业务模块的固定顺序

`schemas/x.ts` → `services/x.ts` → `routes/x.ts` → `app.ts` 挂 `app.route('/api/x', ...)` → `openapi.ts` 补条目 → `tests/` 补用例。
