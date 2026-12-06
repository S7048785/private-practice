import '@testing-library/jest-dom/vitest'

// jsdom 缺 matchMedia，主题切换依赖它；这里补一个可配置的桩
if (!window.matchMedia) {
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })
}
