import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

export default defineConfig({
  // 产物直接落到后端目录，由 server 同端口托管（不再拷贝到 server 里）
  build: {
    outDir: '../server/public',
    emptyOutDir: true,
  },
  resolve: {
    // shadcn 注册表的组件内部写死了 @/lib/utils，别名是硬性前提
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
  ],
  server: {
    // 3000 被 WorkBuddy 桌面应用占用：后端挪到 9901，前端 dev 挪到 9902
    port: 9902,
    proxy: {
      '/api': {
        target: 'http://localhost:9901',
        changeOrigin: true,
      },
    },
  },
})
