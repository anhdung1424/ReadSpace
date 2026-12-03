import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router'

import { vi } from '@/i18n/vi'
import { cn } from '@/lib/format'

/**
 * "Quay lại": returns to the previous page in this tab (keeping its filters and
 * scroll), or to `fallback` when the page was opened directly (new tab, shared link).
 */
export function BackButton({ fallback, label = vi.common.back, className }: { fallback: string; label?: string; className?: string }) {
  const navigate = useNavigate()
  const goBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate(fallback)
  }
  return (
    <button
      type="button"
      onClick={goBack}
      className={cn(
        'float-card inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line-strong/40 bg-surface/80 pr-3.5 pl-2.5 text-small font-medium text-ink backdrop-blur-sm hover:border-ink',
        className,
      )}
    >
      <ArrowLeft className="size-4" aria-hidden /> {label}
    </button>
  )
}
