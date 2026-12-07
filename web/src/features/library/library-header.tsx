import { Link } from '@tanstack/react-router'
import { Button } from '../../components/ui/button'
import { ghostSmClass, navLinkActiveClass, navLinkClass } from './shared'

/** 管理页顶栏：品牌 + 页名 + 题库/题表切换 + 返回工作台 */
export function LibraryHeader({
  title,
  active,
}: {
  title: string
  active: 'banks' | 'sheets'
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex min-h-13.5 w-full max-w-310 flex-wrap items-center gap-3 px-5 py-1.5 sm:px-8">
        <Link to="/" className="flex flex-none items-center gap-2.5">
          <span
            aria-hidden
            className="grid grid-cols-2 gap-0.75 rounded-md border border-border-strong p-1.25"
          >
            <i className="size-1.5 rounded-full bg-primary" />
            <i className="size-1.5 rounded-full border border-border-strong" />
            <i className="size-1.5 rounded-full border border-border-strong" />
            <i className="size-1.5 rounded-full border border-border-strong" />
          </span>
          <span className="font-heading text-base font-semibold tracking-[.06em]">
            练习簿
          </span>
        </Link>

        <h1 className="hidden font-heading text-sm font-semibold tracking-[.04em] min-[720px]:block">
          {title}
        </h1>

        <nav className="ml-auto flex items-center gap-3" aria-label="资料管理">
          <Link
            to="/banks"
            className={active === 'banks' ? navLinkActiveClass : navLinkClass}
            aria-current={active === 'banks' ? 'page' : undefined}
          >
            题库
          </Link>
          <Link
            to="/sheets"
            className={active === 'sheets' ? navLinkActiveClass : navLinkClass}
            aria-current={active === 'sheets' ? 'page' : undefined}
          >
            题表
          </Link>
          <Button variant="ghost" className={ghostSmClass} render={<Link to="/" />}>
            返回工作台
          </Button>
        </nav>
      </div>
    </header>
  )
}
