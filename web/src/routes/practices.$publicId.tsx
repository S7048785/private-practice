import { createFileRoute } from '@tanstack/react-router'
import { Placeholder } from '../components/placeholder'

export const Route = createFileRoute('/practices/$publicId')({
  component: PracticeDetailPage,
})

function PracticeDetailPage() {
  const { publicId } = Route.useParams()

  return (
    <Placeholder
      title="练习回看"
      note={`答题卡与逐题解析还没做。接口已生成：getApiPracticesByPublicId，publicId = ${publicId}`}
    />
  )
}
