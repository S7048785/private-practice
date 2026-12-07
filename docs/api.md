# 接口速查

> 属于 [AGENTS.md](../AGENTS.md) 的详细规范。前缀均为 `/api`。

| 模块 | 接口 |
|---|---|
| 统计 | `GET /stats` |
| 题库 | `GET/POST /banks`、`GET/PATCH/DELETE /banks/:id`（库内有题时删除返回 409） |
| 题目 | `GET /questions?page&size[&bankId&sheetId&types&q&starred&tag]`、`POST /questions/import`、`GET/PATCH /questions/:id`、`PUT /questions/:id/star`、`DELETE /questions`（body `{ ids }`）、`DELETE /questions/:id` |
| 题表 | `GET/POST /sheets`、`GET/PATCH/DELETE /sheets/:id` |
| 练习 | `POST /practices/prepare`（组卷，不落库、不泄答案）、`POST /practices`（交卷，事务写 record + 明细）、`GET /practices?limit=`、`GET /practices/:publicId` |
| 文档 | `GET /openapi.json`、`GET /docs`（Scalar UI）、`GET /health`、`GET /` |
