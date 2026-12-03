import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'

import { LogoMark } from '@/components/shared/Brand'
import { vi } from '@/i18n/vi'
import { useAuthStore } from '@/stores/auth-store'

export function FullPageSplash() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4" role="status">
      <LogoMark className="size-10 animate-[breathe_1.6s_ease-in-out_infinite]" />
      <span className="sr-only">{vi.common.loading}</span>
    </div>
  )
}

/** Protected routes: wait for session restore, then redirect guests to login. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const status = useAuthStore((s) => s.status)
  const expired = useAuthStore((s) => s.expiredReason)
  const location = useLocation()

  if (status === 'unknown') return <FullPageSplash />
  if (status === 'anonymous') {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}${expired ? '&reason=expired' : ''}`} replace />
  }
  return <>{children}</>
}

/** Login/register: signed-in readers go straight to their workspace. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const status = useAuthStore((s) => s.status)
  const location = useLocation()
  if (status === 'unknown') return <FullPageSplash />
  if (status === 'authenticated') {
    const next = new URLSearchParams(location.search).get('next')
    return <Navigate to={safeNext(next)} replace />
  }
  return <>{children}</>
}

/** Only allow same-app relative redirects (prevents open redirects). */
export function safeNext(next: string | null): string {
  if (next && next.startsWith('/') && !next.startsWith('//')) return next
  return '/app'
}
