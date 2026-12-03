import { AlertCircle, CheckCircle2, Info, RotateCcw, WifiOff, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'

import { vi } from '@/i18n/vi'
import { cn } from '@/lib/format'
import { useToastStore } from '@/stores/toast-store'

import { Button } from './Button'

export function Toaster() {
  const { toasts, dismiss } = useToastStore()
  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-8"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2 }}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex max-w-md items-center gap-3 rounded-full bg-ink py-2.5 pr-2 pl-4 text-[15px] text-paper shadow-lg"
          >
            {t.tone === 'success' && <CheckCircle2 className="size-4.5 shrink-0 text-[#a9c1a6]" aria-hidden />}
            {t.tone === 'error' && <AlertCircle className="size-4.5 shrink-0 text-[#e3a197]" aria-hidden />}
            {t.tone === 'info' && <Info className="size-4.5 shrink-0 text-gold" aria-hidden />}
            <span>{t.message}</span>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label={vi.common.close}
              className="inline-flex size-7 items-center justify-center rounded-full text-paper/70 hover:bg-white/10 hover:text-paper"
            >
              <X className="size-4" aria-hidden />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

interface InlineAlertProps {
  tone?: 'error' | 'info' | 'success' | 'warning'
  title?: ReactNode
  children: ReactNode
  className?: string
}

export function InlineAlert({ tone = 'info', title, children, className }: InlineAlertProps) {
  const Icon = tone === 'error' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex gap-3 rounded-[var(--radius-control)] border px-4 py-3 text-[15px]',
        tone === 'error' && 'border-danger/30 bg-danger/[0.06] text-ink',
        tone === 'info' && 'border-line bg-surface text-ink',
        tone === 'success' && 'border-success/30 bg-success/[0.07] text-ink',
        tone === 'warning' && 'border-warning/30 bg-warning/[0.07] text-ink',
        className,
      )}
    >
      <Icon
        className={cn(
          'mt-0.5 size-4.5 shrink-0',
          tone === 'error' && 'text-danger',
          tone === 'success' && 'text-success',
          tone === 'warning' && 'text-warning',
          tone === 'info' && 'text-olive',
        )}
        aria-hidden
      />
      <div>
        {title && <p className="font-medium">{title}</p>}
        <div className={cn(Boolean(title) && 'text-ink-muted')}>{children}</div>
      </div>
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-md bg-surface-muted', className)} />
}

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  body?: ReactNode
  action?: ReactNode
  className?: string
  compact?: boolean
}

export function EmptyState({ icon, title, body, action, className, compact }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-start', compact ? 'gap-2 py-6' : 'gap-3 py-12', className)}>
      {icon && <div className="mb-1 text-clay">{icon}</div>}
      <h3 className={cn(compact ? 'text-xl' : 'text-2xl sm:text-[28px]', 'leading-tight')}>{title}</h3>
      {body && <p className="max-w-prose text-[15px] text-ink-muted">{body}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry, className }: { message?: string; onRetry?: () => void; className?: string }) {
  return (
    <div className={cn('flex flex-col items-start gap-3 py-10', className)} role="alert">
      <h3 className="text-2xl">{vi.errors.loadFailed}</h3>
      <p className="max-w-prose text-[15px] text-ink-muted">{message ?? vi.errors.generic}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} icon={<RotateCcw className="size-4" aria-hidden />}>
          {vi.common.retry}
        </Button>
      )}
    </div>
  )
}

export function OfflineBanner() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  if (online) return null
  return (
    <div role="status" className="flex items-center justify-center gap-2 bg-ink px-4 py-2 text-sm text-paper">
      <WifiOff className="size-4" aria-hidden />
      {vi.errors.offline}
    </div>
  )
}
