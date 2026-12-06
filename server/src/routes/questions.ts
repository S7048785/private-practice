import { Hono } from 'hono'
import { unprocessable } from '../lib/http-error'
import { ok } from '../lib/responses'
import { readJson, readJsonOptional, readQuery } from '../lib/validate'
import {
  deleteQuestionsBody,
  importQuestionsBody,
  questionListQuery,
  starBody,
  updateQuestionBody,
} from '../schemas/question'
import * as questionService from '../services/questions'

export const questionRoutes = new Hono()

questionRoutes.get('/', (c) => ok(c, questionService.listQuestions(readQuery(c, questionListQuery))))

questionRoutes.post('/import', async (c) => {
  const body = await readJson(c, importQuestionsBody)
  return ok(c, questionService.createQuestions(body.bankId, body.items), 201)
})

questionRoutes.get('/:id', (c) =>
  ok(c, questionService.toQuestionDto(questionService.getQuestionRow(c.req.param('id')))),
)

questionRoutes.patch('/:id', async (c) =>
  ok(c, questionService.updateQuestion(c.req.param('id'), await readJson(c, updateQuestionBody))),
)

questionRoutes.put('/:id/star', async (c) => {
  const body = await readJsonOptional(c, starBody)
  const starred = questionService.setStar(c.req.param('id'), body?.starred)
  return ok(c, { id: c.req.param('id'), starred })
})

/** 批量删除：body 传 { ids }；单个删除用 DELETE /:id */
questionRoutes.delete('/', async (c) => {
  const body = await readJsonOptional(c, deleteQuestionsBody)
  if (!body) throw unprocessable('请在请求体里传 { ids: [...] }')
  return ok(c, { deleted: questionService.deleteQuestions(body.ids) })
})

questionRoutes.delete('/:id', (c) => {
  const deleted = questionService.deleteQuestions([c.req.param('id')])
  return ok(c, { deleted })
})
