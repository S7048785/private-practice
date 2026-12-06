import { Hono } from 'hono'
import { ok } from '../lib/responses'
import { readJson } from '../lib/validate'
import { createSheetBody, updateSheetBody } from '../schemas/sheet'
import * as sheetService from '../services/sheets'

export const sheetRoutes = new Hono()

sheetRoutes.get('/', (c) => ok(c, sheetService.listSheets()))

sheetRoutes.post('/', async (c) => ok(c, sheetService.createSheet(await readJson(c, createSheetBody)), 201))

sheetRoutes.get('/:id', (c) => ok(c, sheetService.getSheet(c.req.param('id'))))

sheetRoutes.patch('/:id', async (c) =>
  ok(c, sheetService.updateSheet(c.req.param('id'), await readJson(c, updateSheetBody))),
)

sheetRoutes.delete('/:id', (c) => {
  sheetService.deleteSheet(c.req.param('id'))
  return ok(c, { deleted: true as const })
})
