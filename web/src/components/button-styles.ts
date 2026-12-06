// 对应原型 .btn-solid / .btn-ghost。
// delay-0 用来盖掉 web.css 给按钮设的 transition-delay: 0.3s（那是 pending 态用的），
// 否则 hover 要等 300ms 才开始变色；pending 时再把延迟还给 ui-sdk。
export const solidButton =
  'h-8 rounded-ui border-ink bg-ink px-3 text-xs font-medium tracking-[.04em] text-raise transition-colors delay-0 data-pending:delay-150 hover:border-accent hover:bg-accent'

export const ghostButton =
  'h-8 rounded-ui border-line-strong bg-transparent px-3 text-xs text-ink transition-colors delay-0 data-pending:delay-150 hover:border-ink hover:bg-raise'
