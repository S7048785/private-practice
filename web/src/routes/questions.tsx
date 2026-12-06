import { createFileRoute } from '@tanstack/react-router'
import { Placeholder } from '../components/placeholder'

export const Route = createFileRoute('/questions')({
  component: QuestionsPage,
})

function QuestionsPage() {
  return <Placeholder title="题目列表" note="筛选、勾选、加入题表都还没做。接口已生成：getApiQuestions。" />
}
