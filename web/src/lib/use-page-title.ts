import { useEffect } from 'react'

const SITE_NAME = '练习簿'

/**
 * 路由切换时同步浏览器标签页标题。
 * 每个页面组件调用一次；有会话名/练习名的页面传动态值，其余传固定页名。
 * 只改 document.title，不参与 React 渲染；无清理逻辑，后挂载的页面会覆盖前一个。
 */
export function usePageTitle(title?: string | null): void {
  useEffect(() => {
    document.title = title ? `${title} · ${SITE_NAME}` : SITE_NAME
  }, [title])
}
