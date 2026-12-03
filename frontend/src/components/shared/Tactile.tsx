import { useRef, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router'

import { bookColor, hashString, readableTextOn, spineColor, spineWidth } from '@/lib/color'
import { authorNames, cn } from '@/lib/format'

import { BookCover } from './BookCover'

export interface BookLike {
  id: number
  title: string
  authors: { name: string }[] | string[]
  cover_url: string
  cover_color?: string
  page_count?: number | null
}

type CSSVars = CSSProperties & Record<`--${string}`, string | number>

export function bookCoverTransitionName(id: number) {
  return `book-cover-${id}`
}

/**
 * A 3D book object: cover, cloth spine and page block, angled to show its depth.
 * Thickness follows the page count. Hover/focus on an enclosing link turns it
 * toward the reader. Purely presentational (aria-hidden); the link carries the name.
 * With `interactive`, the book follows the pointer: it tilts towards it, lifts,
 * and a soft glare slides across the cover (disabled under reduced motion).
 */
export function Book3D({
  book,
  width = 150,
  className,
  angle = 26,
  eager,
  transitionName,
  interactive,
}: {
  book: BookLike
  width?: number
  className?: string
  angle?: number
  eager?: boolean
  transitionName?: string
  interactive?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const base = bookColor(book.cover_color, book.title)
  const spine = spineColor(base)
  const authors = authorNames(book.authors)
  const style: CSSVars = {
    '--w': `${width}px`,
    '--t': `${spineWidth(book.page_count, width / 150) * 0.8}px`,
    '--ry': `${angle}deg`,
    '--spine': spine,
    '--spine-ink': readableTextOn(spine),
  }
  const size = width >= 220 ? 'xl' : width >= 150 ? 'lg' : width >= 100 ? 'md' : 'sm'
  return (
    <div
      ref={ref}
      className={cn('book3d', interactive && 'book3d-tilt', className)}
      style={style}
      aria-hidden
      onPointerMove={interactive ? (e) => tilt(e, ref.current) : undefined}
      onPointerLeave={interactive ? () => untilt(ref.current) : undefined}
    >
      <div className="book3d-shadow" />
      <div className="book3d-inner">
        <div className="book3d-face book3d-back" />
        <div className="book3d-face book3d-pages" />
        <div className="book3d-face book3d-spine">
          <span className="truncate px-1 font-display text-[10px] [writing-mode:vertical-rl]">{book.title}</span>
        </div>
        <div className="book3d-face book3d-front" style={transitionName ? { viewTransitionName: transitionName } : undefined}>
          {interactive && <div className="book3d-glare" />}
          <BookCover title={book.title} author={authors} url={book.cover_url} color={book.cover_color || undefined} size={size} eager={eager} decorative flat className="h-full w-full" />
        </div>
      </div>
    </div>
  )
}

/** Pointer position (−0.5…0.5 on both axes) → tilt, glare and shadow offset, written as CSS variables. */
function tilt(e: PointerEvent<HTMLDivElement>, el: HTMLDivElement | null) {
  if (!el || e.pointerType === 'touch' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const r = el.getBoundingClientRect()
  const x = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5))
  const y = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5))
  el.classList.add('is-tracking')
  el.style.setProperty('--tilt-y', `${6 - x * 64}deg`)
  el.style.setProperty('--tilt-x', `${y * 22}deg`)
  el.style.setProperty('--glare-x', `${(x + 0.5) * 100}%`)
  el.style.setProperty('--glare-y', `${(y + 0.5) * 100}%`)
  el.style.setProperty('--shadow-x', `${-x * 26}px`)
}

function untilt(el: HTMLDivElement | null) {
  el?.classList.remove('is-tracking')
}

/** A standing spine: width from page count, height varies a little per title. */
export function BookSpine({ book, height = 210, className }: { book: BookLike; height?: number; className?: string }) {
  const base = bookColor(book.cover_color, book.title)
  const bg = spineColor(base)
  const h = hashString(book.title)
  const style: CSSVars = {
    '--sw': `${spineWidth(book.page_count)}px`,
    '--sh': `${Math.round(height * (0.8 + (h % 20) / 100))}px`,
    '--spine': bg,
    '--spine-ink': readableTextOn(bg),
  }
  return (
    <span className={cn('spine', className)} style={style} aria-hidden>
      <span className="spine-band" />
      <span className="spine-title">{book.title}</span>
      <span className="spine-ornament" />
      <span className="spine-band mt-2" />
    </span>
  )
}

/** A shelf: books stand on a plank against a faintly shaded wall. */
export function Shelf({ children, className, contentClassName }: { children: ReactNode; className?: string; contentClassName?: string }) {
  return (
    <div className={cn('relative', className)}>
      <div className={cn('shelf-wall flex items-end px-3 sm:px-6', contentClassName)}>{children}</div>
      <div className="shelf-plank" aria-hidden />
    </div>
  )
}

/** Bookmark ribbon whose visible length grows with reading progress (0–100). */
export function ProgressRibbon({ percent, className }: { percent: number; className?: string }) {
  const p = Math.max(0, Math.min(100, percent))
  return (
    <span
      aria-hidden
      className={cn('pointer-events-none absolute w-2.5 bg-clay [clip-path:polygon(0_0,100%_0,100%_100%,50%_82%,0_100%)]', className)}
      style={{ top: -6 - Math.round((p / 100) * 26), height: 30 + Math.round((p / 100) * 26) }}
    />
  )
}

/** A spine that is also a link; READING books show their progress ribbon. */
export function SpineLink({
  book,
  to,
  label,
  progress,
  height = 206,
  selected,
  onClick,
}: {
  book: BookLike
  to?: string
  label: string
  progress?: number | null
  height?: number
  selected?: boolean
  onClick?: (e: MouseEvent<HTMLElement>) => void
}) {
  const inner = (
    <>
      <BookSpine book={book} height={height} className={selected ? '-translate-y-[14px]' : undefined} />
      {progress !== null && progress !== undefined && <ProgressRibbon percent={progress} className="left-1/2 -translate-x-1/2" />}
    </>
  )
  if (to) {
    return (
      <Link to={to} onClick={onClick} aria-label={label} title={label} className="relative block rounded-sm">
        {inner}
      </Link>
    )
  }
  return (
    <button type="button" onClick={onClick} aria-label={label} aria-pressed={selected} title={label} className="relative block rounded-sm">
      {inner}
    </button>
  )
}

/** A simple metal bookend holding the row upright. */
export function Bookend() {
  return (
    <span aria-hidden className="ml-1 flex h-[120px] w-3 shrink-0 flex-col justify-end">
      <span className="h-full w-[5px] rounded-t-sm bg-[#6f6a62] shadow-[1px_0_0_rgba(255,255,255,.25)_inset]" />
      <span className="h-[5px] w-6 rounded-sm bg-[#6f6a62]" />
    </span>
  )
}
