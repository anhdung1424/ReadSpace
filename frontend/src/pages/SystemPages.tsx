import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

import { Logo } from '@/components/shared/Brand'
import { buttonClass } from '@/components/ui/Button'
import { vi } from '@/i18n/vi'
import { useAuthStore } from '@/stores/auth-store'

function SystemMessage({ code, title, body }: { code: string; title: string; body: string }) {
  const authed = useAuthStore((s) => s.status === 'authenticated')
  return (
    <div className="page-container flex min-h-[60vh] flex-col justify-center py-16">
      <p className="tabular font-display text-[96px] leading-none text-clay/30 sm:text-[140px]" aria-hidden>
        {code}
      </p>
      <h1 className="mt-4 max-w-xl text-[34px] leading-tight sm:text-[44px]">{title}</h1>
      <p className="mt-3 max-w-lg text-ink-muted">{body}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to={authed ? '/app' : '/'} className={buttonClass('primary')}>
          {authed ? vi.nav.dashboard : vi.nav.home}
        </Link>
        <Link to={authed ? '/app/discover' : '/discover'} className={buttonClass('secondary')}>
          {vi.nav.discover}
        </Link>
      </div>
    </div>
  )
}

export function NotFoundPage() {
  return <SystemMessage code="404" title={vi.errors.notFoundTitle} body={vi.errors.notFoundBody} />
}

export function RouteErrorPage() {
  const error = useRouteError()
  const is404 = isRouteErrorResponse(error) && error.status === 404
  return (
    <div className="min-h-dvh">
      <header className="page-container flex h-16 items-center">
        <Logo />
      </header>
      <main id="main">
        {is404 ? (
          <NotFoundPage />
        ) : (
          <SystemMessage code="!" title={vi.errors.generic} body="Hãy tải lại trang. Nếu lỗi vẫn tiếp diễn, vui lòng thử lại sau ít phút." />
        )}
      </main>
    </div>
  )
}
