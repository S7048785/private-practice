import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { preferencesScript } from '@ui-sdk/core'
import { defineConfig } from 'vite'
// 配置文件里必须带扩展名：Vite 未来的 configLoader: 'native' 不支持无扩展名导入
import { colorScheme } from './src/lib/color-scheme.ts'

export default defineConfig({
  // 顺序固定：路由插件必须在 react 之前，否则生成的路由文件不会进入 HMR 链路
  plugins: [
    {
      // 把已保存的配色选择写进 <head> 最前面：SPA 首屏不会先白后黑
      name: 'ui-sdk-preferences',
      transformIndexHtml: () => [
        {
          tag: 'script',
          children: preferencesScript([colorScheme]),
          injectTo: 'head-prepend' as const,
        },
      ],
    },
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
  ],
  server: {
    port: 5173,
    // 开发期把 /api 转发到 server/（Bun 默认 3000），前端代码里直接写相对路径即可
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
})
