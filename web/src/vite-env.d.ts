/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 后端地址；留空表示同源（开发期走 vite 的 /api 代理） */
  readonly VITE_API_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
