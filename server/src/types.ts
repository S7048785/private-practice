/** 领域共享类型：schema / 校验 / 判分 / DTO 都从这里取，避免各层各定义一套 */

export type QuestionType = 'single' | 'multiple' | 'judge' | 'blank'

export type OptionItem = { key: string; text: string }

/**
 * 标准答案与作答的统一表示：
 * - single / multiple：选项键数组 ['A'] / ['A','C']
 * - judge：布尔数组 [true] / [false]
 * - blank：按空的顺序存文本 ['TCP', '19']
 * 用联合元素数组而不是 string[] | boolean[]，因为 JSON 列/请求体里两者混在一起的
 * 情况更常见，判分时再按题型 narrow。
 */
export type AnswerValue = (string | boolean)[]

/** 熟练度：0 未刷 / 1 生疏常错 / 2 模糊 / 3 较熟 / 4 已掌握 */
export type Familiarity = 0 | 1 | 2 | 3 | 4

/** 练习明细里保存的题目快照：题目被改或被删，回看仍然对得上 */
export type QuestionSnapshot = {
  type: QuestionType
  stem: string
  options: OptionItem[]
  answer: AnswerValue
  analysis: string | null
}
