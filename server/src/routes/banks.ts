import { Hono } from 'hono'
import { ok } from '../lib/responses'
import { readJson } from '../lib/validate'
import { createBankBody, updateBankBody } from '../schemas/bank'
import * as banks from '../services/banks'

export const bankRoutes = new Hono()

bankRoutes.get('/', (c) => ok(c, banks.listBanks()))

bankRoutes.post('/', async (c) => ok(c, banks.createBank(await readJson(c, createBankBody)), 201))

bankRoutes.get('/:id', (c) => ok(c, banks.getBank(c.req.param('id'))))

bankRoutes.patch('/:id', async (c) =>
  ok(c, banks.updateBank(c.req.param('id'), await readJson(c, updateBankBody))),
)

bankRoutes.delete('/:id', (c) => {
  banks.deleteBank(c.req.param('id'))
  return ok(c, { deleted: true as const })
})
