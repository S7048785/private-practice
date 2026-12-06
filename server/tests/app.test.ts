process.env.DB_FILE = ':memory:'

const { app } = await import('../src/app')
const { migrateDb } = await import('../src/db/client')

// 内存库 + 迁移：测试之间不落盘，也不污染本地 data/app.db
migrateDb()

import { describe, expect, test } from 'bun:test'

type Json<T> = { ok: true; data: T } | { ok: false; error: { code: string; message: string } }

async function call<T>(path: string, init?: RequestInit): Promise<{ status: number; body: Json<T> }> {
  const res = await app.request(path, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
  })
  return { status: res.status, body: (await res.json()) as Json<T> }
}

const post = <T>(path: string, body: unknown) =>
  call<T>(path, { method: 'POST', body: JSON.stringify(body) })

describe('骨架', () => {
  test('健康检查与 404 都走统一响应结构', async () => {
    const health = await call<{ status: string }>('/health')
    expect(health.status).toBe(200)
    expect(health.body.ok).toBe(true)

    const missing = await call('/api/nope')
    expect(missing.status).toBe(404)
    expect(missing.body).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } })
  })

  test('请求体校验失败返回 422 与字段路径', async () => {
    const res = await post('/api/banks', { name: '' })
    expect(res.status).toBe(422)
    const body = res.body as unknown as {
      ok: false
      error: { code: string; details: { path: string }[] }
    }
    expect(body.error.code).toBe('VALIDATION_ERROR')
    expect(body.error.details[0]?.path).toBe('name')
  })
})

describe('题目与练习主流程', () => {
  let bankId = ''
  let singleId = ''
  let judgeId = ''
  let blankId = ''

  test('建库并批量导入三种题型', async () => {
    const bank = await post<{ id: string }>('/api/banks', { name: '测试题库' })
    expect(bank.status).toBe(201)
    bankId = (bank.body as { data: { id: string } }).data.id

    const imported = await post<{ id: string; type: string; options: unknown[] }[]>(
      '/api/questions/import',
      {
        bankId,
        items: [
          {
            type: 'single',
            stem: '1 + 1 = ?',
            options: [
              { key: 'A', text: '1' },
              { key: 'B', text: '2' },
            ],
            answer: ['b'],
            tags: ['算术'],
          },
          { type: 'judge', stem: '地球是圆的。', answer: [true] },
          { type: 'blank', stem: 'OSI 第三层是 ____ 层。', answer: ['网络'] },
        ],
      },
    )
    expect(imported.status).toBe(201)
    const items = (imported.body as { data: { id: string; type: string; options: unknown[] }[] }).data
    expect(items.map((i) => i.type)).toEqual(['single', 'judge', 'blank'])
    // 判断题 / 填空题的选项统一为空数组
    expect(items[1]?.options).toEqual([])
    singleId = items[0]!.id
    judgeId = items[1]!.id
    blankId = items[2]!.id

    // 答案键统一转大写
    const detail = await call<{ answer: string[]; tags: string[] }>(`/api/questions/${singleId}`)
    expect((detail.body as { data: { answer: string[] } }).data.answer).toEqual(['B'])
    expect((detail.body as { data: { tags: string[] } }).data.tags).toEqual(['算术'])
  })

  test('题库冗余计数与题型分布同步', async () => {
    const bank = await call<{ questionCount: number; typeCounts: Record<string, number> }>(
      `/api/banks/${bankId}`,
    )
    const data = (bank.body as { data: { questionCount: number; typeCounts: Record<string, number> } })
      .data
    expect(data.questionCount).toBe(3)
    expect(data.typeCounts).toEqual({ single: 1, multiple: 0, judge: 1, blank: 1 })
  })

  test('组卷不下发答案', async () => {
    const res = await post<{ items: Record<string, unknown>[] }>('/api/practices/prepare', {
      questionIds: [singleId, judgeId, blankId],
    })
    const items = (res.body as { data: { items: Record<string, unknown>[] } }).data.items
    expect(items).toHaveLength(3)
    expect(items[0]).not.toHaveProperty('answer')
    expect(items[0]).not.toHaveProperty('analysis')
    expect(items[0]).toHaveProperty('options')
  })

  test('交卷：判分、写明细、更新熟练度', async () => {
    const res = await post<{
      publicId: string
      totalCount: number
      correctCount: number
      errorCount: number
      accuracy: number
      items: { isCorrect: boolean; correctAnswer: unknown; answer: unknown }[]
    }>('/api/practices', {
      name: '单元测试练习',
      answers: [
        { questionId: singleId, answer: ['B'] },
        { questionId: judgeId, answer: [false] },
        { questionId: blankId, answer: [] },
      ],
    })
    expect(res.status).toBe(201)
    const record = (res.body as { data: Record<string, unknown> & { items: unknown[] } }).data
    expect(record.totalCount).toBe(3)
    expect(record.correctCount).toBe(1)
    expect(record.errorCount).toBe(2)
    const items = (
      res.body as { data: { items: { isCorrect: boolean; correctAnswer: unknown; answer: unknown }[] } }
    ).data.items
    expect(items[0]?.isCorrect).toBe(true)
    expect(items[0]?.correctAnswer).toEqual(['B'])
    expect(items[1]?.isCorrect).toBe(false)
    expect(items[1]?.correctAnswer).toEqual([true])
    expect(items[2]?.answer).toBeNull()
    expect(record.publicId).toBeTruthy()
  })

  test('练习详情可按 publicId 回看，题目统计已更新', async () => {
    const list = await call<{ publicId: string }[]>('/api/practices?limit=5')
    const latest = (list.body as { data: { publicId: string }[] }).data[0]
    const detail = await call<{ publicId: string; items: unknown[] }>(
      `/api/practices/${latest!.publicId}`,
    )
    expect((detail.body as { data: { items: unknown[] } }).data.items).toHaveLength(3)

    const single = await call<{ reviewCount: number; familiarity: number }>(
      `/api/questions/${singleId}`,
    )
    const sd = (single.body as { data: { reviewCount: number; familiarity: number } }).data
    expect(sd.reviewCount).toBe(1)
    expect(sd.familiarity).toBe(1)

    // 未作答的题不计入累计作答次数
    const blank = await call<{ reviewCount: number }>(`/api/questions/${blankId}`)
    expect((blank.body as { data: { reviewCount: number } }).data.reviewCount).toBe(0)
  })

  test('题型校验拦住不合法的题目', async () => {
    const multi = await post('/api/questions/import', {
      bankId,
      items: [
        {
          type: 'multiple',
          stem: '只有一个答案的多选',
          options: [
            { key: 'A', text: 'x' },
            { key: 'B', text: 'y' },
          ],
          answer: ['A'],
        },
      ],
    })
    expect(multi.status).toBe(422)
    expect((multi.body as { error: { message: string } }).error.message).toContain('第 1 条')

    const judge = await post('/api/questions/import', {
      bankId,
      items: [{ type: 'judge', stem: '传了字符串答案', answer: ['T'] }],
    })
    expect(judge.status).toBe(422)
    expect((judge.body as { error: { message: string } }).error.message).toContain('true')
  })
})

describe('题目分页查询', () => {
  let pageBankId = ''
  const ids: string[] = []

  type Page = {
    items: { id: string; type: string }[]
    page: number
    size: number
    total: number
    totalPages: number
    typeCounts: Record<string, number>
  }
  const getPage = (qs: string) => call<Page>(`/api/questions?${qs}`)

  test('准备 5 道题', async () => {
    const bank = await post<{ id: string }>('/api/banks', { name: '分页测试库' })
    pageBankId = (bank.body as { data: { id: string } }).data.id

    const imported = await post<{ id: string }[]>('/api/questions/import', {
      bankId: pageBankId,
      items: [
        {
          type: 'single',
          stem: '第 1 题',
          options: [
            { key: 'A', text: 'a' },
            { key: 'B', text: 'b' },
          ],
          answer: ['A'],
        },
        {
          type: 'single',
          stem: '第 2 题',
          options: [
            { key: 'A', text: 'a' },
            { key: 'B', text: 'b' },
          ],
          answer: ['B'],
        },
        {
          type: 'single',
          stem: '第 3 题',
          options: [
            { key: 'A', text: 'a' },
            { key: 'B', text: 'b' },
          ],
          answer: ['A'],
        },
        { type: 'judge', stem: '判断 1', answer: [true] },
        { type: 'blank', stem: '填空 1 ____', answer: ['x'] },
      ],
    })
    ids.push(...(imported.body as { data: { id: string }[] }).data.map((q) => q.id))
    expect(ids).toHaveLength(5)
  })

  test('page / size 缺失直接 422', async () => {
    const noPage = await getPage('size=10')
    expect(noPage.status).toBe(422)
    expect(noPage.body).toMatchObject({ ok: false, error: { code: 'VALIDATION_ERROR' } })

    const noSize = await getPage('page=1')
    expect(noSize.status).toBe(422)
  })

  test('分页切片、总页数与题型角标', async () => {
    const p1 = await getPage(`bankId=${pageBankId}&page=1&size=2`)
    const d1 = (p1.body as { data: Page }).data
    expect(d1.total).toBe(5)
    expect(d1.totalPages).toBe(3)
    expect(d1.items).toHaveLength(2)
    expect(d1.typeCounts).toEqual({ single: 3, multiple: 0, judge: 1, blank: 1 })

    const p3 = await getPage(`bankId=${pageBankId}&page=3&size=2`)
    const d3 = (p3.body as { data: Page }).data
    expect(d3.items).toHaveLength(1)

    // 翻页不重不漏（createdAt 同毫秒时靠 id 兜底排序）
    const p2 = await getPage(`bankId=${pageBankId}&page=2&size=2`)
    const all = [...d1.items, ...(p2.body as { data: Page }).data.items, ...d3.items].map((i) => i.id)
    expect(new Set(all).size).toBe(5)
  })

  test('题表筛选按题表内顺序返回，且总数取自关联表', async () => {
    const sheet = await post<{ id: string }>('/api/sheets', {
      name: '顺序测试表',
      questionIds: [ids[4]!, ids[0]!, ids[2]!],
    })
    const sheetId = (sheet.body as { data: { id: string } }).data.id

    const res = await getPage(`sheetId=${sheetId}&page=1&size=10`)
    const data = (res.body as { data: Page }).data
    expect(data.total).toBe(3)
    expect(data.items.map((i) => i.id)).toEqual([ids[4]!, ids[0]!, ids[2]!])
  })

  test('题库 / 题型 / 关键字 / 已收藏 可组合筛选', async () => {
    await call(`/api/questions/${ids[3]}/star`, {
      method: 'PUT',
      body: JSON.stringify({ starred: true }),
    })

    const byStar = await getPage(`bankId=${pageBankId}&starred=1&page=1&size=10`)
    const starItems = (byStar.body as { data: Page }).data.items
    expect(starItems.map((i) => i.id)).toEqual([ids[3]!])

    const byType = await getPage(`bankId=${pageBankId}&types=single,judge&page=1&size=10`)
    expect((byType.body as { data: Page }).data.total).toBe(4)

    const byKeyword = await getPage(`bankId=${pageBankId}&q=第 2&page=1&size=10`)
    expect((byKeyword.body as { data: Page }).data.total).toBe(1)
  })
})
