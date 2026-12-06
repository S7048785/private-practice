import { createColorScheme, createLocalStorage } from '@ui-sdk/core'

/**
 * 浅色 / 深色 / 跟随系统 三态。
 *
 * - 选择存在 localStorage（key: pb.color-scheme），刷新后还在
 * - global: true 会把当前选择写到 <html data-color-scheme>，样式只需要改 color-scheme，
 *   ui-sdk 的 --ui-* 全是 light-dark()，会自动跟着切，不用维护两套色值
 * - 这个模块同时被 vite.config.ts 引用（生成首屏防闪脚本），所以不能碰 document
 */
export const colorScheme = createColorScheme({
  storage: createLocalStorage('pb.color-scheme'),
  global: true,
})
