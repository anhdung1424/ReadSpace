import { Suspense } from 'react'
import { NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'

import { Logo } from '@/components/shared/Brand'
import { CoverBackdrop } from '@/components/shared/CoverBackdrop'
import { ButtonLink } from '@/components/ui/Button'
import { OfflineBanner } from '@/components/ui/Feedback'
import { vi } from '@/i18n/vi'
import { cn } from '@/lib/format'
import { useAuthStore } from '@/stores/auth-store'
import { useBackdropStore } from '@/stores/backdrop-store'

import { PageFallback, SkipLink } from './shared'

export function PublicLayout() {
  const authed = useAuthStore((s) => s.status === 'authenticated')
  const { pathname } = useLocation()
  const catalogue = pathname.startsWith('/discover') || pathname.startsWith('/books')
  const backdrop = useBackdropStore((s) => s.book)
  return (
    <div className="flex min-h-dvh flex-col" data-layout="public" data-section={catalogue ? 'discover' : undefined}>
      <SkipLink />
      <OfflineBanner />
      <header className="relative z-10 border-b border-line/70">
        <div className="page-container flex h-16 items-center justify-between gap-4 sm:h-[72px]">
          {/* phone: mark only, so Khám phá + Đăng nhập + Đăng ký fit on one line */}
          <Logo className="shrink-0 max-sm:[&>span]:hidden" />
          <nav aria-label={vi.nav.mainNav} className="flex min-w-0 items-center gap-1 sm:gap-2">
            <NavLink
              to="/discover"
              className={({ isActive }) =>
                cn('rounded-full px-2 py-2 text-[15px] whitespace-nowrap transition-colors hover:text-clay-dark sm:px-3', isActive && 'text-clay-dark')
              }
            >
              {vi.nav.discover}
            </NavLink>
            {authed ? (
              <ButtonLink to="/app" size="sm">
                <span className="sm:hidden">{vi.nav.dashboard}</span>
                <span className="hidden sm:inline">{vi.nav.openWorkspace}</span>
              </ButtonLink>
            ) : (
              <>
                <NavLink to="/login" className="inline-flex rounded-full px-2 py-2 text-[15px] whitespace-nowrap hover:text-clay-dark sm:px-3">
                  {vi.nav.login}
                </NavLink>
                <ButtonLink to="/register" size="sm">
                  <span className="sm:hidden">{vi.nav.registerShort}</span>
                  <span className="hidden sm:inline">{vi.nav.register}</span>
                </ButtonLink>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="main" className={cn('flex-1', catalogue && 'relative isolate pt-10 lg:pt-14')}>
        {catalogue && <div aria-hidden className={cn('section-wash -z-10', pathname.startsWith('/books') && "[--section-num:'']")} />}
        {catalogue && <div aria-hidden className="section-tint-fixed fixed inset-0 -z-10" />}
        {catalogue && <CoverBackdrop book={backdrop} fade="soft" scrim={0.4} className="fixed inset-0 -z-10" />}
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="mt-24 border-t border-line/70">
        <div className="page-container flex flex-col gap-3 py-10 text-sm text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="font-display text-base text-ink">{vi.brand.name}</span>
            <span aria-hidden>·</span>
            <span className="italic">{vi.brand.tagline}</span>
          </div>
          <p>{vi.landing.attribution}</p>
        </div>
      </footer>
      <ScrollRestoration />
    </div>
  )
}
