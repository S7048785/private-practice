process.env.DB_FILE = ':memory:'

const { app } = await import('../src/app')
const { migrateDb } = await import('../src/db/client')
const { hasWebBuild } = await import('../src/middleware/web-static')

migrateDb()

import { beforeAll, describe, expect, test } from 'bun:test'

/**
 * 覆盖 app.test.ts / openapi.test.ts 没走到的分支：其余 CRUD、收藏切换、题表替换、
 * 统计、组卷的三种入口、四种题型的判分、以及各类异常路径。
 * 所有断言都限定在自己创建的题库/题目上，不受其它测试文件的数据影响。
 */

type ApiError = { code: string; message: string; details?: { path: string; message: string }[] }
type Json<T> = { ok: true; data: T } | { ok: false; error: ApiError }

const call = async <T>(path: string, init?: RequestInit) => {
  const res = await app.request(path, init)
  const text = await res.text()
  const body = text ? (JSON.parse(text) as Json<T>) : null
  return { status: res.status, body: body as Json<T> }
}

const send = <T>(method: string, path: string, body?: unknown) =>
  call<T>(path, {
    method,
    headers: { 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })

const data = <T>(body: Json<T>): T => (body as { ok: true; data: T }).data
const error = (body: Json<unknown>) => (body as { ok: false; error: ApiError }).error

let bankA = '' // 核心题库：4 种题型，供组卷/交卷用
let bankB = '' // CRUD 题库：用来改/收藏/删
let bankC = '' // 空题库：用来删库
let sheetId = ''

const ids: Record<'single' | 'multiple' | 'judge' | 'blank', string> = {
  single: '',
  multiple: '',
  judge: '',
  blank: '',
}
const crudIds: string[] = []

beforeAll(async () => {
  bankA = data((await send<{ id: string }>('POST', '/api/banks', { name: '核心题库' })).body).id
  bankB = data((await send<{ id: string }>('POST', '/api/banks', { name: 'CRUD 题库' })).body).id
  bankC = data((await send<{ id: string }>('POST', '/api/banks', { name: '待删题库' })).body).id

  const core = data(
    (
      await send<{ id: string }[]>('POST', '/api/questions/import', {
        bankId: bankA,
        items: [
          {
            type: 'single',
            stem: '核心单选',
            options: [
              { key: 'A', text: 'a' },
              { key: 'B', text: 'b' },
            ],
            answer: ['B'],
          },
          {
            type: 'multiple',
            stem: '核心多选',
            options: [
              { key: 'A', text: 'a' },
              { key: 'B', text: 'b' },
              { key: 'C', text: 'c' },
            ],
            answer: ['A', 'C'],
          },
          { type: 'judge', stem: '核心判断', answer: [true] },
          { type: 'blank', stem: '核心填空 ____', answer: ['网络'] },
        ],
      })
    ).body,
  )
  ids.single = core[0]!.id
  ids.multiple = core[1]!.id
  ids.judge = core[2]!.id
  ids.blank = core[3]!.id

  const crud = data(
    (
      await send<{ id: string }[]>('POST', '/api/questions/import', {
        bankId: bankB,
        items: [
          {
            type: 'single',
            stem: '待改题干',
            options: [
              { key: 'A', text: 'a' },
              { key: 'B', text: 'b' },
            ],
            answer: ['A'],
          },
          // 兼容原型 JSON 的 { k, t } 写法
          {
            type: 'single',
            stem: '别名选项',
            options: [
              { k: 'A', t: '甲' },
              { k: 'B', t: '乙' },
            ],
            answer: ['b'],
          },
          { type: 'judge', stem: '待删判断', answer: [false] },
        ],
      })
    ).body,
  )
  crudIds.push(...crud.map((q) => q.id))
})

describe('题库：改与删', () => {
  test('PATCH 改名与描述，空 body 被拦', async () => {
    const patched = await send<{ name: string; desc: string | null }>('PATCH', `/api/banks/${bankB}`, {
      name: 'CRUD 题库（改名）',
      desc: '改过的描述',
    })
    expect(patched.status).toBe(200)
    expect(data(patched.body).name).toBe('CRUD 题库（改名）')
    expect(data(patched.body).desc).toBe('改过的描述')

    const empty = await send('PATCH', `/api/banks/${bankB}`, {})
    expect(empty.status).toBe(422)
    expect(error(empty.body).code).toBe('VALIDATION_ERROR')
  })

  test('未知题库 404', async () => {
    const missing = await call('/api/banks/not-exist')
    expect(missing.status).toBe(404)
    expect(error(missing.body).code).toBe('NOT_FOUND')
  })

  test('有题时删库返回 409，清空后可删', async () => {
    const blocked = await call(`/api/banks/${bankB}`, { method: 'DELETE' })
    expect(blocked.status).toBe(409)
    expect(error(blocked.body).code).toBe('CONFLICT')

    const removed = await send<{ deleted: number }>('DELETE', '/api/questions', { ids: crudIds })
    expect(data(removed.body).deleted).toBe(3)

    const after = await call(`/api/banks/${bankB}`)
    expect(data(after.body as Json<{ questionCount: number }>).questionCount).toBe(0)

    const deleted = await call(`/api/banks/${bankB}`, { method: 'DELETE' })
    expect(deleted.status).toBe(200)
    expect((await call(`/api/banks/${bankB}`)).status).toBe(404)

    // 空题库直接删
    expect((await call(`/api/banks/${bankC}`, { method: 'DELETE' })).status).toBe(200)
  })
})

describe('题目：编辑、收藏、删除', () => {
  test('PATCH 合并不合法时整体拒绝（答案不在选项里）', async () => {
    const bad = await send('PATCH', `/api/questions/${ids.single}`, {
      options: [
        { key: 'A', text: 'a' },
        { key: 'C', text: 'c' },
      ],
    })
    expect(bad.status).toBe(422)
    expect(error(bad.body).message).toContain('不在选项里')
  })

  test('PATCH 同时改选项与答案成功', async () => {
    const ok = await send<{ stem: string; options: { key: string }[]; answer: string[] }>(
      'PATCH',
      `/api/questions/${ids.single}`,
      {
        stem: '改过题干的单选',
        options: [
          { key: 'A', text: 'a' },
          { key: 'C', text: 'c' },
        ],
        answer: ['c'],
        tags: ['改过'],
      },
    )
    expect(ok.status).toBe(200)
    const q = data(ok.body)
    expect(q.stem).toBe('改过题干的单选')
    expect(q.answer).toEqual(['C'])
    expect(q.options.map((o) => o.key)).toEqual(['A', 'C'])
  })

  test('收藏：不传参数即切换，传值则设为目标状态', async () => {
    const on = await send<{ starred: boolean }>('PUT', `/api/questions/${ids.single}/star`)
    expect(data(on.body).starred).toBe(true)

    const off = await send<{ starred: boolean }>('PUT', `/api/questions/${ids.single}/star`, {
      starred: false,
    })
    expect(data(off.body).starred).toBe(false) // 显式传 false 不会被当成「切换」

    const onAgain = await send<{ starred: boolean }>('PUT', `/api/questions/${ids.single}/star`)
    expect(data(onAgain.body).starred).toBe(true)

    const missing = await send('PUT', '/api/questions/not-exist/star')
    expect(missing.status).toBe(404)
  })

  test('PATCH 迁移到另一个题库时两边计数都同步', async () => {
    const target = data((await send<{ id: string }>('POST', '/api/banks', { name: '迁移目标库' })).body)
    const beforeA = data((await call<{ questionCount: number }>(`/api/banks/${bankA}`)).body)
      .questionCount

    const moved = await send<{ bankId: string }>('PATCH', `/api/questions/${ids.judge}`, {
      bankId: target.id,
    })
    expect(moved.status).toBe(200)
    expect(data(moved.body).bankId).toBe(target.id)

    const midA = data((await call<{ questionCount: number }>(`/api/banks/${bankA}`)).body)
      .questionCount
    const midB = data((await call<{ questionCount: number }>(`/api/banks/${target.id}`)).body)
      .questionCount
    expect(midA).toBe(beforeA - 1)
    expect(midB).toBe(1)

    // 挪回来，后续组卷与判分测试还要用
    await send('PATCH', `/api/questions/${ids.judge}`, { bankId: bankA })
    expect(data((await call<{ questionCount: number }>(`/api/banks/${bankA}`)).body).questionCount).toBe(
      beforeA,
    )
    await call(`/api/banks/${target.id}`, { method: 'DELETE' })
  })

  test('单题删除后题库计数同步', async () => {
    const before = data(
      (await call<{ questionCount: number }>(`/api/banks/${bankA}`)).body,
    ).questionCount

    const removed = await call<{ deleted: number }>(`/api/questions/${ids.blank}`, {
      method: 'DELETE',
    })
    expect(data(removed.body).deleted).toBe(1)
    expect(
      data((await call<{ questionCount: number }>(`/api/banks/${bankA}`)).body).questionCount,
    ).toBe(before - 1)

    // 补回来，后面的判分测试还要用
    const restored = data(
      (
        await send<{ id: string }[]>('POST', '/api/questions/import', {
          bankId: bankA,
          items: [{ type: 'blank', stem: '核心填空 ____', answer: ['网络'] }],
        })
      ).body,
    )
    ids.blank = restored[0]!.id
  })

  test('批量删除：空 body 与不存在的 id 都安全', async () => {
    const noBody = await call('/api/questions', { method: 'DELETE' })
    expect(noBody.status).toBe(422)

    const nothing = await send<{ deleted: number }>('DELETE', '/api/questions', { ids: ['nope'] })
    expect(nothing.status).toBe(200)
    expect(data(nothing.body).deleted).toBe(0)
  })

  test('tag / starred=0 / size 上限', async () => {
    // 上面 PATCH 给 ids.single 打了 tags: ['改过']，并设为收藏
    const byTag = await call<{ items: { id: string }[] }>(
      `/api/questions?page=1&size=10&bankId=${bankA}&tag=改过`,
    )
    expect(data(byTag.body).items.map((q) => q.id)).toEqual([ids.single])

    const unstarred = await call<{ items: { id: string; starred: boolean }[] }>(
      `/api/questions?page=1&size=10&bankId=${bankA}&starred=0`,
    )
    const unstarredItems = data(unstarred.body).items
    expect(unstarredItems.length).toBeGreaterThan(0)
    expect(unstarredItems.every((q) => q.starred === false)).toBe(true)

    const tooLarge = await call(`/api/questions?page=1&size=101`)
    expect(tooLarge.status).toBe(422)
    expect(error(tooLarge.body).details?.[0]?.path).toBe('size')
  })
})

describe('题表：列表、顺序、替换、删除', () => {
  test('建表后列表带题数，详情按建表顺序', async () => {
    const created = await send<{ id: string }>('POST', '/api/sheets', {
      name: '顺序题表',
      desc: '两题',
      questionIds: [ids.judge, ids.single],
    })
    expect(created.status).toBe(201)
    sheetId = data(created.body).id

    const list = await call<{ id: string; questionCount: number }[]>('/api/sheets')
    const mine = data(list.body).find((s) => s.id === sheetId)
    expect(mine?.questionCount).toBe(2)

    const detail = await call<{ questions: { id: string }[] }>(`/api/sheets/${sheetId}`)
    expect(data(detail.body).questions.map((q) => q.id)).toEqual([ids.judge, ids.single])
  })

  test('PATCH 整体替换题目与顺序', async () => {
    const replaced = await send<{ questions: { id: string }[] }>('PATCH', `/api/sheets/${sheetId}`, {
      name: '顺序题表（改）',
      questionIds: [ids.single, ids.judge],
    })
    expect(replaced.status).toBe(200)
    expect(data(replaced.body).questions.map((q) => q.id)).toEqual([ids.single, ids.judge])

    const bad = await send('PATCH', `/api/sheets/${sheetId}`, { questionIds: ['nope'] })
    expect(bad.status).toBe(422)
  })

  test('题表详情支持按题表筛选分页，删除后 404', async () => {
    const page = await call<{ total: number; items: { id: string }[] }>(
      `/api/questions?page=1&size=10&sheetId=${sheetId}`,
    )
    expect(data(page.body).total).toBe(2)
    expect(data(page.body).items.map((q) => q.id)).toEqual([ids.single, ids.judge])

    // 整表开刷按题表顺序
    const prepared = await send<{ total: number; items: { id: string }[] }>(
      'POST',
      '/api/practices/prepare',
      { sheetId },
    )
    expect(prepared.status).toBe(200)
    expect(data(prepared.body).items.map((q) => q.id)).toEqual([ids.single, ids.judge])

    expect((await call(`/api/sheets/${sheetId}`, { method: 'DELETE' })).status).toBe(200)
    expect((await call(`/api/sheets/${sheetId}`)).status).toBe(404)
    // 删表不影响题目本身
    expect((await call(`/api/questions/${ids.single}`)).status).toBe(200)
  })
})

describe('组卷入口', () => {
  test('按题库抽题：题型与数量受限', async () => {
    const res = await send<{ total: number; items: { type: string }[] }>(
      'POST',
      '/api/practices/prepare',
      { bankId: bankA, types: 'single', count: 1 },
    )
    expect(res.status).toBe(200)
    const prepared = data(res.body)
    expect(prepared.total).toBe(1)
    expect(prepared.items[0]?.type).toBe('single')
  })

  test('scope=starred 只给收藏题', async () => {
    // ids.single 在上面被设为收藏
    const res = await send<{ items: { id: string }[] }>('POST', '/api/practices/prepare', {
      bankId: bankA,
      scope: 'starred',
      count: 10,
    })
    expect(res.status).toBe(200)
    expect(data(res.body).items.map((q) => q.id)).toEqual([ids.single])
  })

  test('没有符合条件的题返回 422', async () => {
    const res = await send('POST', '/api/practices/prepare', {
      bankId: bankA,
      types: 'blank',
      scope: 'starred',
    })
    expect(res.status).toBe(422)
    expect(error(res.body).message).toContain('没有符合条件的题目')
  })

  test('自选题里混入不存在的 id 返回 422', async () => {
    const res = await send('POST', '/api/practices/prepare', {
      questionIds: [ids.single, 'nope'],
    })
    expect(res.status).toBe(422)
    expect(error(res.body).message).toContain('不存在')
  })

  test('sheetId 与 questionIds 不能同时给', async () => {
    const res = await send('POST', '/api/practices/prepare', {
      sheetId: 'x',
      questionIds: ['y'],
    })
    expect(res.status).toBe(422)
  })
})

describe('交卷：四种题型的判分', () => {
  test('多选乱序/小写、判断布尔与字符串、填空带空格都判对', async () => {
    const res = await send<{
      correctCount: number
      errorCount: number
      items: { isCorrect: boolean }[]
    }>('POST', '/api/practices', {
      name: '判分用例',
      answers: [
        { questionId: ids.multiple, answer: ['c', 'a'] }, // 乱序 + 小写
        { questionId: ids.judge, answer: [true] },
        { questionId: ids.blank, answer: [' 网络 '] }, // 首尾空格
        { questionId: ids.single, answer: ['A'] }, // 正确答案是 C，故意答错
      ],
    })
    expect(res.status).toBe(201)
    const record = data(res.body)
    expect(record.correctCount).toBe(3)
    expect(record.errorCount).toBe(1)
    expect(record.items.map((i) => i.isCorrect)).toEqual([true, true, true, false])
  })

  test('判断题传 "T" 也能被兼容', async () => {
    const res = await send<{ items: { isCorrect: boolean }[] }>('POST', '/api/practices', {
      answers: [{ questionId: ids.judge, answer: ['T'] }],
    })
    expect(res.status).toBe(201)
    expect(data(res.body).items[0]?.isCorrect).toBe(true)
  })

  test('多选少选/多选都算错', async () => {
    const res = await send<{ items: { isCorrect: boolean }[] }>('POST', '/api/practices', {
      answers: [{ questionId: ids.multiple, answer: ['A'] }],
    })
    expect(data(res.body).items[0]?.isCorrect).toBe(false)
  })

  test('重复题、未知题、空 answers 都被拦', async () => {
    const dup = await send('POST', '/api/practices', {
      answers: [
        { questionId: ids.single, answer: ['C'] },
        { questionId: ids.single, answer: ['A'] },
      ],
    })
    expect(dup.status).toBe(422)

    const unknown = await send('POST', '/api/practices', { answers: [{ questionId: 'nope' }] })
    expect(unknown.status).toBe(422)

    const empty = await send('POST', '/api/practices', { answers: [] })
    expect(empty.status).toBe(422)
  })

  test('scope=unpracticed 会排除刚练过的题', async () => {
    const all = data(
      (
        await call<{ items: { id: string; reviewCount: number }[] }>(
          `/api/questions?page=1&size=50&bankId=${bankA}`,
        )
      ).body,
    ).items
    const neverPracticed = all.filter((q) => q.reviewCount === 0).map((q) => q.id)

    const res = await send<{ items: { id: string }[] }>('POST', '/api/practices/prepare', {
      bankId: bankA,
      scope: 'unpracticed',
      count: 50,
    })
    if (neverPracticed.length === 0) {
      expect(res.status).toBe(422)
    } else {
      const picked = data(res.body).items.map((q) => q.id)
      expect(picked.every((id) => neverPracticed.includes(id))).toBe(true)
    }
  })
})

describe('统计与异常', () => {
  test('stats 返回计数、最近题目与最近练习', async () => {
    const res = await call<{
      counts: { banks: number; questions: number; sheets: number; starred: number }
      recentQuestions: { bankName: string }[]
      recentPractices: { publicId: string }[]
    }>('/api/stats')
    expect(res.status).toBe(200)
    const stats = data(res.body)
    expect(stats.counts.banks).toBeGreaterThanOrEqual(1)
    expect(stats.counts.questions).toBeGreaterThanOrEqual(4)
    expect(stats.recentQuestions.length).toBeGreaterThan(0)
    expect(stats.recentQuestions[0]?.bankName).toBeTruthy()
    expect(stats.recentPractices.length).toBeGreaterThan(0)
  })

  test('请求体不是 JSON 返回 400', async () => {
    const res = await call('/api/banks', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{ not json',
    })
    expect(res.status).toBe(400)
    expect(error(res.body).code).toBe('BAD_REQUEST')
  })

  test('往不存在的题库导题返回 404', async () => {
    const res = await send('POST', '/api/questions/import', {
      bankId: 'not-exist',
      items: [{ type: 'judge', stem: 'x', answer: [true] }],
    })
    expect(res.status).toBe(404)
    expect(error(res.body).code).toBe('NOT_FOUND')
  })

  test('未知练习 publicId 返回 404', async () => {
    const res = await call('/api/practices/00000000-0000-0000-0000-000000000000')
    expect(res.status).toBe(404)
    expect(error(res.body).code).toBe('NOT_FOUND')
  })

  test('首页：没构建前端时给接口索引，构建后直接给页面', async () => {
    const res = await app.request('/')
    expect(res.status).toBe(200)

    // web/dist 存在 → 单端口生产模式，/ 是 SPA 的 index.html
    if (hasWebBuild) {
      expect(res.headers.get('content-type') ?? '').toContain('text/html')
      expect(await res.text()).toContain('id="root"')
      return
    }

    // 没有构建产物（纯后端调试 / 新克隆的仓库）→ 退回接口索引
    const body = (await res.json()) as Json<{ docs: { ui: string; spec: string } }>
    expect(data(body).docs).toEqual({ ui: '/docs', spec: '/openapi.json' })
  })
})
