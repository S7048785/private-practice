import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import type { AnswerValue, Familiarity, OptionItem, QuestionSnapshot, QuestionType } from '../types'

/**
 * 表命名与字段命名跟数据库设计文档保持一致（单数表名 + snake_case 列）。
 * 设计文档里的 type_id 已按讨论移除：题型只有一个来源，即 question.type。
 */

const createdAt = (name = 'created_at') =>
  integer(name, { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date())

/** 题库：question_count 是冗余计数，由应用层在同一事务里重算（见 services/questions.ts） */
export const questionBank = sqliteTable('question_bank', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  desc: text('desc'),
  questionCount: integer('question_count').notNull().default(0),
  createdAt: createdAt(),
})

export const question = sqliteTable(
  'question',
  {
    id: text('id').primaryKey(),
    bankId: text('bank_id')
      .notNull()
      .references(() => questionBank.id, { onDelete: 'cascade' }),
    type: text('type', { enum: ['single', 'multiple', 'judge', 'blank'] })
      .$type<QuestionType>()
      .notNull(),
    stem: text('stem').notNull(),
    /** 仅选择题有值；判断题、填空题为 [] */
    optionsJson: text('options_json', { mode: 'json' }).$type<OptionItem[]>().notNull(),
    answerJson: text('answer_json', { mode: 'json' }).$type<AnswerValue>().notNull(),
    analysis: text('analysis'),
    /** 知识点标签；null 表示未标注 */
    tagsJson: text('tags_json', { mode: 'json' }).$type<string[]>(),
    familiarity: integer('familiarity').$type<Familiarity>().notNull().default(0),
    reviewCount: integer('review_count').notNull().default(0),
    starred: integer('starred', { mode: 'boolean' }).notNull().default(false),
    createdAt: createdAt(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
  },
  (t) => [
    index('question_bank_idx').on(t.bankId),
    index('question_created_idx').on(t.createdAt),
    index('question_starred_idx').on(t.starred),
    index('question_familiarity_idx').on(t.familiarity),
  ],
)

/** 一次练习记录：交卷时写入，计数由明细汇总得到 */
export const practiceRecord = sqliteTable(
  'practice_record',
  {
    id: text('id').primaryKey(),
    /** 对外标识（uuid），接口只用它，不暴露内部 id */
    publicId: text('public_id').notNull().unique(),
    name: text('name'),
    totalCount: integer('total_count').notNull().default(0),
    correctCount: integer('correct_count').notNull().default(0),
    errorCount: integer('error_count').notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index('practice_record_created_idx').on(t.createdAt)],
)

/**
 * 答题明细：每题一行。
 * question_id 刻意不建外键 —— 题目被删掉后，历史记录靠快照独立成立。
 */
export const practiceAnswerLog = sqliteTable(
  'practice_answer_log',
  {
    id: text('id').primaryKey(),
    practiceRecordId: text('practice_record_id')
      .notNull()
      .references(() => practiceRecord.id, { onDelete: 'cascade' }),
    questionId: text('question_id').notNull(),
    answerJson: text('answer_json', { mode: 'json' }).$type<AnswerValue>(),
    isCorrect: integer('is_correct', { mode: 'boolean' }).notNull(),
    questionSnapshotJson: text('question_snapshot_json', { mode: 'json' })
      .$type<QuestionSnapshot>()
      .notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (t) => [
    index('answer_log_record_idx').on(t.practiceRecordId, t.sortOrder),
    index('answer_log_question_idx').on(t.questionId),
  ],
)

/** 自建题表（题单） */
export const questionSheet = sqliteTable('question_sheet', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  desc: text('desc'),
  createdAt: createdAt(),
})

export const questionSheetItem = sqliteTable(
  'question_sheet_item',
  {
    id: text('id').primaryKey(),
    sheetId: text('sheet_id')
      .notNull()
      .references(() => questionSheet.id, { onDelete: 'cascade' }),
    questionId: text('question_id')
      .notNull()
      .references(() => question.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (t) => [
    uniqueIndex('sheet_item_uniq_idx').on(t.sheetId, t.questionId),
    index('sheet_item_order_idx').on(t.sheetId, t.sortOrder),
  ],
)
