import { Link } from 'react-router'

import { vi } from '@/i18n/vi'
import { cn } from '@/lib/format'
import type { ReadingStatus } from '@/types/api'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8', className)} aria-hidden>
      <rect width="32" height="32" rx="7" fill="#292F27" />
      <path d="M9 9.5c2.6-.9 5-.6 7 1v12.5c-2-1.6-4.4-1.9-7-1z" fill="#F4EFE6" />
      <path d="M23 9.5c-2.6-.9-5-.6-7 1v12.5c2-1.6 4.4-1.9 7-1z" fill="#A04E37" />
    </svg>
  )
}

export function Logo({ to = '/', className }: { to?: string; className?: string }) {
  return (
    <Link to={to} className={cn('inline-flex items-center gap-2.5', className)} aria-label={`${vi.brand.name} — ${to === "/app" ? vi.nav.dashboard : vi.nav.home}`}>
      <LogoMark />
      <span className="font-display text-[22px] font-medium tracking-tight">{vi.brand.name}</span>
    </Link>
  )
}

const STATUS_STYLES: Record<ReadingStatus, string> = {
  WANT_TO_READ: 'border-line-strong/50 text-ink',
  READING: 'border-clay/40 bg-clay/[0.08] text-clay-dark',
  COMPLETED: 'border-success/40 bg-success/[0.08] text-success',
  PAUSED: 'border-warning/40 bg-warning/[0.08] text-[#7d5525]',
  DROPPED: 'border-line-strong/50 text-ink-muted',
}

const STATUS_DOT: Record<ReadingStatus, string> = {
  WANT_TO_READ: 'bg-ink-muted',
  READING: 'bg-clay',
  COMPLETED: 'bg-success',
  PAUSED: 'bg-warning',
  DROPPED: 'bg-line-strong',
}

/** Status is conveyed by text, with color as a secondary cue only. */
export function StatusBadge({ status, className }: { status: ReadingStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium whitespace-nowrap',
        STATUS_STYLES[status],
        className,
      )}
    >
      <span className={cn('size-1.5 rounded-full', STATUS_DOT[status])} aria-hidden />
      {vi.status[status]}
    </span>
  )
}
