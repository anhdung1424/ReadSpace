import { Skeleton } from '@/components/ui/Feedback'
import { vi } from '@/i18n/vi'

export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only z-[70] rounded-md bg-ink px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
    >
      {vi.nav.skipToContent}
    </a>
  )
}

export function PageFallback() {
  return (
    <div className="page-container py-10" role="status" aria-label={vi.common.loading}>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-4 h-11 w-2/3 max-w-md" />
      <Skeleton className="mt-4 h-4 w-full max-w-xl" />
      <div className="mt-10 grid grid-cols-2 gap-6 sm:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="aspect-[2/3] w-full" />
        ))}
      </div>
    </div>
  )
}
