import { createFileRoute } from '@tanstack/react-router'
import { Placeholder } from '../components/placeholder'

export const Route = createFileRoute('/import')({
  component: ImportPage,
})

function ImportPage() {
  return <Placeholder title="导入题目" note="粘贴 JSON 批量导入还没做。接口已生成：postApiQuestionsImport。" />
}
