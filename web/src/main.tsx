import { RouterProvider, createRouter } from '@tanstack/react-router'
import { Preferences } from '@ui-sdk/react/preferences'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { colorScheme } from './lib/color-scheme'
import { routeTree } from './routeTree.gen'
import './styles.css'

const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  scrollRestoration: true,
})

// 让 useNavigate / Link 的 to 获得类型提示与校验
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('index.html 缺少 #root 挂载点')

createRoot(rootElement).render(
  <StrictMode>
    <Preferences preferences={[colorScheme]}>
      <RouterProvider router={router} />
    </Preferences>
  </StrictMode>,
)
