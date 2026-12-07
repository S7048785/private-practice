import { Outlet, createRootRoute } from '@tanstack/react-router'
import { ToastProvider } from '../components/ui/toast'

export const Route = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  return (
    <ToastProvider>
      <div className="min-h-dvh bg-background font-sans text-foreground">
        <Outlet />
        {/* 全局纸面噪声：只负责纹理，不接收指针事件 */}
        <div aria-hidden className="bg-noise" />
      </div>
    </ToastProvider>
  )
}
