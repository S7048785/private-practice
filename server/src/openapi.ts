/**
 * OpenAPI 3.1 文档。
 *
 * 手写而不是从 zod 自动生成：校验 schema 里带了大量 .transform()（types CSV → 数组、
 * 选项键别名 k/t → key/text），自动推导出来的结构会跟真实请求体对不上。
 * 这里把「对外契约」单独写清楚，用 tests/openapi.test.ts 保证它跟 app.ts 的路由不漂移。
 */

type Schema = Record<string, unknown>

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` })

const ok = (data: Schema, description = '成功'): Record<string, unknown> => ({
  description,
  content: {
    'application/json': {
      schema: {
        type: 'object',
        required: ['ok', 'data'],
        properties: {
          ok: { type: 'boolean', enum: [true] },
          data,
        },
      },
    },
  },
})

const errorResponse = (description: string): Record<string, unknown> => ({
  description,
  content: { 'application/json': { schema: ref('ErrorResponse') } },
})

const validationError = () => errorResponse('参数校验失败')

const idParam = (name = 'id') => ({
  name,
  in: 'path',
  required: true,
  schema: { type: 'string' },
})

const pageParam = {
  name: 'page',
  in: 'query',
  required: true,
  description: '页码，从 1 开始',
  schema: { type: 'integer', minimum: 1 },
}

const sizeParam = {
  name: 'size',
  in: 'query',
  required: true,
  description: '每页条数',
  schema: { type: 'integer', minimum: 1, maximum: 100 },
}

const jsonBody = (schema: Schema, required = true) => ({
  required,
  content: { 'application/json': { schema } },
})

const questionType = {
  type: 'string',
  enum: ['single', 'multiple', 'judge', 'blank'],
  description: 'single 单选 / multiple 多选 / judge 判断 / blank 填空',
}

export const openApiDocument = {
  openapi: '3.1.0',
  info: {
    title: '练习簿 API',
    version: '0.2.0',
    description: [
      '个人题库练习工具的后端接口。单用户、无鉴权。',
      '',
      '统一响应结构：成功 `{ ok: true, data }`，失败 `{ ok: false, error: { code, message, details? } }`。',
      '状态码沿用 HTTP 语义：400 请求体不是 JSON、404 资源不存在、409 冲突、422 参数校验失败。',
    ].join('\n'),
  },
  servers: [{ url: 'http://localhost:9901', description: '本地开发' }],
  tags: [
    { name: '概览', description: '工作台首屏与健康检查' },
    { name: '题库', description: '题库的增删改查' },
    { name: '题目', description: '题目导入、筛选、编辑与收藏' },
    { name: '题表', description: '自建题表（题单）' },
    { name: '练习', description: '组卷与交卷' },
  ],
  components: {
    schemas: {
      ErrorDetail: {
        type: 'object',
        required: ['path', 'message'],
        properties: {
          path: { type: 'string', description: '出错的字段路径' },
          message: { type: 'string' },
        },
      },
      ErrorResponse: {
        type: 'object',
        required: ['ok', 'error'],
        properties: {
          ok: { type: 'boolean', enum: [false] },
          error: {
            type: 'object',
            required: ['code', 'message'],
            properties: {
              code: {
                type: 'string',
                enum: ['BAD_REQUEST', 'NOT_FOUND', 'CONFLICT', 'VALIDATION_ERROR', 'INTERNAL_ERROR'],
              },
              message: { type: 'string' },
              details: { type: 'array', items: ref('ErrorDetail') },
            },
          },
        },
      },
      TypeCounts: {
        type: 'object',
        required: ['single', 'multiple', 'judge', 'blank'],
        properties: {
          single: { type: 'integer' },
          multiple: { type: 'integer' },
          judge: { type: 'integer' },
          blank: { type: 'integer' },
        },
      },
      Option: {
        type: 'object',
        required: ['key', 'text'],
        properties: {
          key: { type: 'string', description: '选项键，统一大写（A/B/C，判断题为 T/F）' },
          text: { type: 'string' },
        },
      },
      OptionInput: {
        type: 'object',
        description: '导入时可写 { key, text }，也兼容原型 JSON 的 { k, t }',
        properties: {
          key: { type: 'string' },
          text: { type: 'string' },
          k: { type: 'string' },
          t: { type: 'string' },
        },
      },
      AnswerValue: {
        type: 'array',
        description:
          '标准答案或作答。单选 ["A"]、多选 ["A","C"]、判断 [true]、填空按空顺序 ["网络"]；空数组表示未作答。',
        items: { type: ['string', 'boolean'] },
        minItems: 0,
        maxItems: 8,
      },
      Question: {
        type: 'object',
        required: [
          'id',
          'bankId',
          'type',
          'stem',
          'options',
          'answer',
          'analysis',
          'tags',
          'familiarity',
          'reviewCount',
          'starred',
          'createdAt',
          'updatedAt',
        ],
        properties: {
          id: { type: 'string' },
          bankId: { type: 'string' },
          type: questionType,
          stem: { type: 'string' },
          options: {
            type: 'array',
            items: ref('Option'),
            description: '选择题有值；判断题、填空题为空数组',
          },
          answer: ref('AnswerValue'),
          analysis: { type: ['string', 'null'], description: '答案解析' },
          tags: { type: 'array', items: { type: 'string' }, description: '知识点标签' },
          familiarity: {
            type: 'integer',
            minimum: 0,
            maximum: 4,
            description: '0 未刷 / 1 生疏 / 2 模糊 / 3 较熟 / 4 已掌握',
          },
          reviewCount: { type: 'integer', description: '累计作答次数' },
          starred: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      QuestionInput: {
        type: 'object',
        required: ['type', 'stem', 'answer'],
        properties: {
          type: questionType,
          stem: { type: 'string', minLength: 1, maxLength: 2000 },
          options: { type: 'array', items: ref('OptionInput'), maxItems: 8 },
          answer: ref('AnswerValue'),
          analysis: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' }, maxItems: 10 },
          familiarity: { type: 'integer', minimum: 0, maximum: 4 },
          starred: { type: 'boolean' },
        },
      },
      QuestionPatch: {
        type: 'object',
        description: '部分更新，至少给一个字段；合并后会整体再校验一遍',
        properties: {
          bankId: { type: 'string' },
          type: questionType,
          stem: { type: 'string', minLength: 1, maxLength: 2000 },
          options: { type: 'array', items: ref('OptionInput') },
          answer: ref('AnswerValue'),
          analysis: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' } },
          familiarity: { type: 'integer', minimum: 0, maximum: 4 },
          starred: { type: 'boolean' },
        },
      },
      QuestionPage: {
        type: 'object',
        required: ['items', 'page', 'size', 'total', 'totalPages', 'typeCounts'],
        properties: {
          items: { type: 'array', items: ref('Question') },
          page: { type: 'integer' },
          size: { type: 'integer' },
          total: { type: 'integer' },
          totalPages: { type: 'integer' },
          typeCounts: ref('TypeCounts'),
        },
      },
      Bank: {
        type: 'object',
        required: ['id', 'name', 'desc', 'questionCount', 'createdAt', 'typeCounts'],
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          desc: { type: ['string', 'null'] },
          questionCount: { type: 'integer' },
          createdAt: { type: 'string', format: 'date-time' },
          typeCounts: ref('TypeCounts'),
        },
      },
      SheetSummary: {
        type: 'object',
        required: ['id', 'name', 'desc', 'questionCount', 'createdAt'],
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          desc: { type: ['string', 'null'] },
          questionCount: { type: 'integer' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      SheetDetail: {
        allOf: [
          ref('SheetSummary'),
          {
            type: 'object',
            required: ['questions'],
            properties: { questions: { type: 'array', items: ref('Question') } },
          },
        ],
      },
      PracticeBrief: {
        type: 'object',
        description: '答题页用的题目，不含 answer / analysis',
        required: ['id', 'type', 'stem', 'options', 'tags', 'starred'],
        properties: {
          id: { type: 'string' },
          type: questionType,
          stem: { type: 'string' },
          options: { type: 'array', items: ref('Option') },
          tags: { type: 'array', items: { type: 'string' } },
          starred: { type: 'boolean', description: '答题页收藏按钮的初始状态' },
        },
      },
      PrepareResult: {
        type: 'object',
        required: ['name', 'total', 'items'],
        properties: {
          name: { type: ['string', 'null'] },
          total: { type: 'integer' },
          items: { type: 'array', items: ref('PracticeBrief') },
        },
      },
      PracticeRecord: {
        type: 'object',
        required: [
          'publicId',
          'name',
          'totalCount',
          'correctCount',
          'errorCount',
          'accuracy',
          'createdAt',
        ],
        properties: {
          publicId: { type: 'string', format: 'uuid' },
          name: { type: ['string', 'null'] },
          totalCount: { type: 'integer' },
          correctCount: { type: 'integer' },
          errorCount: { type: 'integer' },
          accuracy: { type: 'integer', description: '正确率百分比，未作答计错' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      PracticeItem: {
        type: 'object',
        required: [
          'questionId',
          'sortOrder',
          'type',
          'stem',
          'options',
          'correctAnswer',
          'analysis',
          'answer',
          'isCorrect',
          'starred',
        ],
        properties: {
          questionId: { type: 'string', description: '题目 id；题目已删除时仍保留，靠快照回看' },
          sortOrder: { type: 'integer' },
          type: questionType,
          stem: { type: 'string' },
          options: { type: 'array', items: ref('Option') },
          correctAnswer: ref('AnswerValue'),
          analysis: { type: ['string', 'null'] },
          answer: {
            anyOf: [ref('AnswerValue'), { type: 'null' }],
            description: '本次作答，null 表示未作答',
          },
          isCorrect: { type: 'boolean' },
          starred: {
            type: ['boolean', 'null'],
            description: '题目当前收藏态；题目已删除时为 null',
          },
        },
      },
      PracticeRecordDetail: {
        allOf: [
          ref('PracticeRecord'),
          {
            type: 'object',
            required: ['items'],
            properties: { items: { type: 'array', items: ref('PracticeItem') } },
          },
        ],
      },
      Stats: {
        type: 'object',
        required: ['counts', 'recentQuestions', 'recentPractices'],
        properties: {
          counts: {
            type: 'object',
            required: ['banks', 'questions', 'sheets', 'starred'],
            properties: {
              banks: { type: 'integer' },
              questions: { type: 'integer' },
              sheets: { type: 'integer' },
              starred: { type: 'integer' },
            },
          },
          recentQuestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                bankId: { type: 'string' },
                bankName: { type: 'string' },
                type: questionType,
                stem: { type: 'string' },
                starred: { type: 'boolean' },
                familiarity: { type: 'integer' },
                createdAt: { type: 'string', format: 'date-time' },
              },
            },
          },
          recentPractices: { type: 'array', items: ref('PracticeRecord') },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['概览'],
        summary: '健康检查',
        responses: {
          200: ok({ type: 'object', properties: { status: { type: 'string' }, uptime: { type: 'number' } } }),
        },
      },
    },
    '/api/stats': {
      get: {
        tags: ['概览'],
        summary: '工作台首屏数据',
        description: '四组计数 + 最近加入的题目 + 最近练习',
        responses: { 200: ok(ref('Stats')) },
      },
    },
    '/api/banks': {
      get: {
        tags: ['题库'],
        summary: '题库列表',
        description: '按创建时间升序，带题目总数与题型分布',
        responses: { 200: ok({ type: 'array', items: ref('Bank') }) },
      },
      post: {
        tags: ['题库'],
        summary: '新建题库',
        requestBody: jsonBody({
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 60 },
            desc: { type: 'string', maxLength: 200 },
          },
        }),
        responses: { 201: ok(ref('Bank'), '创建成功'), 422: validationError() },
      },
    },
    '/api/banks/{id}': {
      get: {
        tags: ['题库'],
        summary: '题库详情',
        parameters: [idParam()],
        responses: { 200: ok(ref('Bank')), 404: errorResponse('题库不存在') },
      },
      patch: {
        tags: ['题库'],
        summary: '修改题库',
        parameters: [idParam()],
        requestBody: jsonBody({
          type: 'object',
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 60 },
            desc: { type: 'string', maxLength: 200 },
          },
        }),
        responses: {
          200: ok(ref('Bank')),
          404: errorResponse('题库不存在'),
          422: validationError(),
        },
      },
      delete: {
        tags: ['题库'],
        summary: '删除题库',
        description: '题库里还有题目时返回 409，避免连带删掉整库题目',
        parameters: [idParam()],
        responses: {
          200: ok({ type: 'object', properties: { deleted: { type: 'boolean' } } }),
          404: errorResponse('题库不存在'),
          409: errorResponse('题库里还有题目'),
        },
      },
    },
    '/api/questions': {
      get: {
        tags: ['题目'],
        summary: '题目分页查询',
        description:
          'page / size 必填。带 sheetId 时按题表内 sort_order 排序，否则按创建时间倒序（id 兜底保证翻页稳定）。',
        parameters: [
          pageParam,
          sizeParam,
          { name: 'bankId', in: 'query', schema: { type: 'string' }, description: '按题库过滤' },
          { name: 'sheetId', in: 'query', schema: { type: 'string' }, description: '按题表过滤' },
          {
            name: 'types',
            in: 'query',
            schema: { type: 'string' },
            description: '题型，逗号分隔：single,multiple,judge,blank',
            example: 'single,judge',
          },
          {
            name: 'starred',
            in: 'query',
            schema: { type: 'string', enum: ['1', '0', 'true', 'false'] },
            description: '仅看已收藏 / 仅看未收藏',
          },
          { name: 'q', in: 'query', schema: { type: 'string' }, description: '题干关键字' },
          { name: 'tag', in: 'query', schema: { type: 'string' }, description: '知识点标签' },
        ],
        responses: { 200: ok(ref('QuestionPage')), 422: validationError() },
      },
      delete: {
        tags: ['题目'],
        summary: '批量删除题目',
        requestBody: jsonBody({
          type: 'object',
          required: ['ids'],
          properties: { ids: { type: 'array', items: { type: 'string' }, minItems: 1 } },
        }),
        responses: {
          200: ok({ type: 'object', properties: { deleted: { type: 'integer' } } }),
          422: validationError(),
        },
      },
    },
    '/api/questions/import': {
      post: {
        tags: ['题目'],
        summary: '批量导入题目',
        description: '逐条校验，任何一条不合法则整体失败，message 会指明第几条',
        requestBody: jsonBody({
          type: 'object',
          required: ['bankId', 'items'],
          properties: {
            bankId: { type: 'string' },
            items: { type: 'array', items: ref('QuestionInput'), minItems: 1, maxItems: 200 },
          },
        }),
        responses: {
          201: ok({ type: 'array', items: ref('Question') }, '导入成功'),
          404: errorResponse('题库不存在'),
          422: validationError(),
        },
      },
    },
    '/api/questions/{id}': {
      get: {
        tags: ['题目'],
        summary: '题目详情',
        parameters: [idParam()],
        responses: { 200: ok(ref('Question')), 404: errorResponse('题目不存在') },
      },
      patch: {
        tags: ['题目'],
        summary: '修改题目',
        parameters: [idParam()],
        requestBody: jsonBody(ref('QuestionPatch')),
        responses: {
          200: ok(ref('Question')),
          404: errorResponse('题目不存在'),
          422: validationError(),
        },
      },
      delete: {
        tags: ['题目'],
        summary: '删除单题',
        parameters: [idParam()],
        responses: {
          200: ok({ type: 'object', properties: { deleted: { type: 'integer' } } }),
        },
      },
    },
    '/api/questions/{id}/star': {
      put: {
        tags: ['题目'],
        summary: '收藏 / 取消收藏',
        description: '不传 starred 则切换当前状态',
        parameters: [idParam()],
        requestBody: jsonBody(
          { type: 'object', properties: { starred: { type: 'boolean' } } },
          false,
        ),
        responses: {
          200: ok({
            type: 'object',
            properties: { id: { type: 'string' }, starred: { type: 'boolean' } },
          }),
          404: errorResponse('题目不存在'),
        },
      },
    },
    '/api/sheets': {
      get: {
        tags: ['题表'],
        summary: '题表列表',
        responses: { 200: ok({ type: 'array', items: ref('SheetSummary') }) },
      },
      post: {
        tags: ['题表'],
        summary: '新建题表',
        requestBody: jsonBody({
          type: 'object',
          required: ['name', 'questionIds'],
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 60 },
            desc: { type: 'string', maxLength: 200 },
            questionIds: {
              type: 'array',
              items: { type: 'string' },
              minItems: 1,
              description: '顺序即题表内顺序；任何一个 id 不存在则整体拒绝',
            },
          },
        }),
        responses: { 201: ok(ref('SheetDetail'), '创建成功'), 422: validationError() },
      },
    },
    '/api/sheets/{id}': {
      get: {
        tags: ['题表'],
        summary: '题表详情',
        description: '按题表内顺序返回题目',
        parameters: [idParam()],
        responses: { 200: ok(ref('SheetDetail')), 404: errorResponse('题表不存在') },
      },
      patch: {
        tags: ['题表'],
        summary: '修改题表',
        description: '传 questionIds 则整体替换题表内容',
        parameters: [idParam()],
        requestBody: jsonBody({
          type: 'object',
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 60 },
            desc: { type: 'string', maxLength: 200 },
            questionIds: { type: 'array', items: { type: 'string' }, minItems: 1 },
          },
        }),
        responses: {
          200: ok(ref('SheetDetail')),
          404: errorResponse('题表不存在'),
          422: validationError(),
        },
      },
      delete: {
        tags: ['题表'],
        summary: '删除题表',
        parameters: [idParam()],
        responses: {
          200: ok({ type: 'object', properties: { deleted: { type: 'boolean' } } }),
          404: errorResponse('题表不存在'),
        },
      },
    },
    '/api/practices/prepare': {
      post: {
        tags: ['练习'],
        summary: '组卷',
        description:
          '不落库、不下发答案。三种入口互斥：sheetId 整表开刷 / questionIds 自选 / 都不给则按 bankId + types + scope 随机抽 count 道。',
        requestBody: jsonBody({
          type: 'object',
          properties: {
            bankId: { type: 'string' },
            sheetId: { type: 'string' },
            questionIds: { type: 'array', items: { type: 'string' } },
            types: { type: 'string', description: '逗号分隔' },
            count: { type: 'integer', minimum: 1, maximum: 100, default: 10 },
            scope: {
              type: 'string',
              enum: ['all', 'starred', 'unpracticed'],
              default: 'all',
              description: '全部 / 仅收藏 / 仅未练习过',
            },
            name: { type: 'string', maxLength: 60 },
          },
        }),
        responses: { 200: ok(ref('PrepareResult')), 422: validationError() },
      },
    },
    '/api/practices': {
      post: {
        tags: ['练习'],
        summary: '交卷',
        description: '一个事务里写记录与明细、判分、更新熟练度与累计作答次数',
        requestBody: jsonBody({
          type: 'object',
          required: ['answers'],
          properties: {
            name: { type: 'string', maxLength: 60 },
            answers: {
              type: 'array',
              minItems: 1,
              maxItems: 200,
              items: {
                type: 'object',
                required: ['questionId'],
                properties: {
                  questionId: { type: 'string' },
                  answer: ref('AnswerValue'),
                },
              },
            },
          },
        }),
        responses: {
          201: ok(ref('PracticeRecordDetail'), '交卷成功'),
          422: validationError(),
        },
      },
      get: {
        tags: ['练习'],
        summary: '练习记录列表',
        parameters: [
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
          },
        ],
        responses: { 200: ok({ type: 'array', items: ref('PracticeRecord') }) },
      },
    },
    '/api/practices/{publicId}': {
      get: {
        tags: ['练习'],
        summary: '练习明细',
        description: '含题目快照、正确答案与解析；题目被删除后依然可回看',
        parameters: [
          { name: 'publicId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        responses: { 200: ok(ref('PracticeRecordDetail')), 404: errorResponse('练习记录不存在') },
      },
    },
  },
}
