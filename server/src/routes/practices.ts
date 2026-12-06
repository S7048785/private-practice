import { Hono } from 'hono'
import { ok } from '../lib/responses'
import { readJson, readQuery } from '../lib/validate'
import { practiceListQuery, prepareBody, submitPracticeBody } from '../schemas/practice'
import * as practiceService from '../services/practices'

export const practiceRoutes = new Hono()

/** 组卷：不落库，返回不含答案的题目，用来进入答题页 */
practiceRoutes.post('/prepare', async (c) =>
  ok(c, practiceService.prepare(await readJson(c, prepareBody))),
)

/** 交卷：一次写入 practice_record + practice_answer_log 并判分 */
practiceRoutes.post('/', async (c) =>
  ok(c, practiceService.submit(await readJson(c, submitPracticeBody)), 201),
)

practiceRoutes.get('/', (c) =>
  ok(c, practiceService.listRecords(readQuery(c, practiceListQuery).limit)),
)

practiceRoutes.get('/:publicId', (c) => ok(c, practiceService.getRecord(c.req.param('publicId'))))
