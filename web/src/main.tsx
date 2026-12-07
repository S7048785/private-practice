import { RouterProvider, createRouter } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { applyTheme, readTheme } from './lib/theme'
import { routeTree } from './routeTree.gen'
import './styles.css'

const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  scrollRestoration: true,
  // scrollRestoration 会追踪并恢复所有触发过 scroll 的元素（比如题库页的列表内滚区），
  // 标记了该属性的元素导航后不恢复旧位置、改为滚回顶部
  scrollToTopSelectors: ['[data-scroll-top-on-navigate]'],
})

// 让 useNavigate / Link 的 to 获得类型提示与校验
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

// index.html 里的内联脚本已经设过一次，这里兜底（SSR/脚本被 CSP 拦掉的情况）
applyTheme(readTheme())

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('index.html 缺少 #root 挂载点')

createRoot(rootElement).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
