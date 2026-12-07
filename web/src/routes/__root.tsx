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
      </div>
    </ToastProvider>
  )
}
