import { Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { Link } from 'react-router'

import { useAddToLibrary } from '@/features/library/api'
import { vi } from '@/i18n/vi'
import { authorNames, cn } from '@/lib/format'
import { useAuthStore } from '@/stores/auth-store'
import { toast } from '@/stores/toast-store'
import type { BookSummary } from '@/types/api'

import { BookCover } from './BookCover'
import { bookCoverTransitionName } from './Tactile'

interface BookCardProps {
  book: BookSummary
  to: string
  size?: 'md' | 'lg'
  showCategory?: boolean
  className?: string
}

/**
 * Name only the clicked cover for the View Transition, so the same book can
 * appear in several collections without duplicate transition names.
 */
function markForTransition(e: MouseEvent<HTMLAnchorElement>, id: number) {
  const face = e.currentTarget.querySelector<HTMLElement>('[data-cover]')
  face?.style.setProperty('view-transition-name', bookCoverTransitionName(id))
}

/** One-tap "want to read" for signed-in readers; shown on hover/focus, always on touch screens. */
function QuickAdd({ book }: { book: BookSummary }) {
  const authed = useAuthStore((s) => s.status === 'authenticated')
  const add = useAddToLibrary()
  if (!authed || book.library_entry) return null
  return (
    <button
      type="button"
      onClick={() =>
        add.mutate({ book_id: book.id, status: 'WANT_TO_READ' }, { onSuccess: () => toast.success(`${vi.book.added} (${vi.status.WANT_TO_READ})`) })
      }
      disabled={add.isPending}
      aria-label={`${vi.book.quickAdd}: ${book.title}`}
      className="absolute top-2 left-2 z-10 inline-flex h-8 items-center gap-1 rounded-full bg-ink/90 px-3 text-[12px] font-medium text-paper opacity-0 shadow-md transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-ink focus-visible:opacity-100 disabled:opacity-60 [@media(hover:none)]:opacity-100"
    >
      <Plus className="size-3.5" aria-hidden />
      {vi.status.WANT_TO_READ}
    </button>
  )
}

/** A face-out book: flat printed cover with a real shadow, title and author set beneath. */
export function BookCard({ book, to, size = 'md', showCategory = true, className }: BookCardProps) {
  const authors = authorNames(book.authors)
  return (
    <article className={cn('group relative flex flex-col', className)}>
      <QuickAdd book={book} />
      <Link to={to} viewTransition onClick={(e) => markForTransition(e, book.id)} className="flex flex-col rounded-[4px] focus-visible:outline-offset-4">
        <div className="relative transition-transform duration-300 ease-[var(--ease-out-soft)] group-hover:-translate-y-1.5" data-cover>
          <BookCover
            title={book.title}
            author={authors}
            url={book.cover_url}
            color={book.cover_color || undefined}
            size={size === 'lg' ? 'lg' : 'md'}
            decorative
            className="w-full"
          />
          {book.library_entry && (
            <span className="absolute right-2 bottom-2 z-10 inline-flex items-center gap-1 rounded-full bg-paper/95 px-2 py-0.5 text-[12px] font-medium text-ink shadow-sm">
              <Check className="size-3 text-success" aria-hidden />
              {vi.status[book.library_entry.status]}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-0.5 pt-3.5">
          <h3 className={cn('font-display leading-snug text-ink transition-colors group-hover:text-clay-dark', size === 'lg' ? 'text-[1.0625rem]' : 'text-[1rem]')}>
            <span className="line-clamp-2">{book.title}</span>
          </h3>
          <p className="line-clamp-1 text-small text-ink-muted">{authors}</p>
          {showCategory && (book.categories[0] || book.page_count) && (
            <p className="mt-0.5 line-clamp-1 text-[12px] text-ink-muted/90">
              {[book.categories[0]?.name, book.page_count ? `${book.page_count} ${vi.common.pages}` : null]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>
      </Link>
    </article>
  )
}

/**
 * A horizontally scrolling shelf of book cells (snap scrolling, no gaps between planks).
 * Desktop gets previous/next buttons; touch and keyboard users scroll natively
 * (focusing a book scrolls it into view).
 */
export function ShelfRow({ children, label, className }: { children: ReactNode; label: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  const update = useCallback(() => {
    const el = ref.current
    if (!el) return
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 })
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [update, children])

  const page = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' })
  const arrow =
    'absolute top-[112px] z-10 hidden size-10 sm:top-[126px] -translate-y-1/2 items-center justify-center rounded-full border border-line-strong/40 bg-surface/95 text-ink shadow-md transition-opacity hover:bg-white sm:inline-flex disabled:pointer-events-none disabled:opacity-0'

  return (
    <div className="relative">
      <div
        ref={ref}
        role="list"
        aria-label={label}
        onScroll={update}
        className={cn('no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-5 overflow-x-auto scroll-smooth px-5 pt-2 pb-2 motion-reduce:scroll-auto sm:mx-0 sm:scroll-px-0 sm:gap-7 sm:px-0', className)}
      >
        {children}
      </div>
      <button type="button" onClick={() => page(-1)} disabled={edges.start} aria-label={`${label}: xem các cuốn trước`} className={cn(arrow, '-left-3')}>
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <button type="button" onClick={() => page(1)} disabled={edges.end} aria-label={`${label}: xem các cuốn tiếp theo`} className={cn(arrow, '-right-3')}>
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  )
}

export function ShelfRowItem({ children }: { children: ReactNode }) {
  return (
    <div role="listitem" className="w-[148px] shrink-0 snap-start sm:w-[168px]">
      {children}
    </div>
  )
}
