/**
 * 首页各区块共用的样式常量。
 *
 * 这些类是对齐 design/ 原型按钮体系的产物（.btn-ghost / 字距 .04em），
 * 绑定了原型的视觉规格，其他页面的按钮不要复用。
 */

/** 区块头右侧的文字链接（全部题目 →、查看全部 →）；单独用时靠 ml-auto 贴右 */
export const linkItemClass =
  "font-mono text-[11px] tracking-wide text-muted-foreground transition-colors hover:text-brand";

/** 单个动作链接；多个链接并排时用 linkItemClass，外面套 flex 容器 */
export const linkClass = `ml-auto ${linkItemClass}`;

// 对齐原型 .btn-ghost.btn-xs（管理/选题）：32px、12px 字、透明底 + 发丝线框，hover 边框变墨 + 底色 paper-raise
export const ghostXsClass =
  "h-8 sm:h-8 px-[11px] text-[12px]! tracking-[.04em] border-input! bg-transparent! hover:bg-card! hover:border-foreground!";

// 对齐原型 .btn-ghost.btn-sm（空状态出口按钮）：36px、13px 字，同上 hover
export const ghostSmClass =
  "h-9 sm:h-9 px-3.5 text-xs! tracking-[.04em] border-input! bg-transparent! hover:bg-card! hover:border-foreground!";
