import type { CSSProperties } from 'react'
import { Link } from 'react-router'

import { authorNames, cn } from '@/lib/format'

import { BookCover } from './BookCover'
import { BookSpine, type BookLike } from './Tactile'

interface CaseBook extends BookLike {
  categories?: { name: string }[]
}

/**
 * A walnut bookcase in perspective: bays lit from above, spines standing, a
 * few books displayed face-out. Hovering or focusing a book pulls it towards the
 * reader and reports it through `onActive` (used to drive the cover backdrop).
 * Every book is a real link with an accessible name.
 */
export function Bookcase3D<T extends CaseBook>({
  rows,
  hrefFor,
  activeId,
  onActive,
  label,
  bayHeight = 248,
  faceOutEvery = 7,
  className,
  style,
}: {
  rows: T[][]
  hrefFor: (book: T) => string
  activeId?: number
  onActive?: (book: T) => void
  label: string
  bayHeight?: number
  /** Show every n-th book face-out (0 = never). */
  faceOutEvery?: number
  className?: string
  style?: CSSProperties
}) {
  return (
    <div className={cn('bookcase', className)} style={style}>
      <div className="bookcase-crown" aria-hidden />
      <div className="bookcase-frame">
        {rows.map((row, r) => (
          <div key={r}>
            <div className="bookcase-bay" style={{ height: bayHeight }}>
              <ul aria-label={r === 0 ? label : `${label} (${r + 1})`} className="bookcase-row">
                {row.map((book, i) => {
                  const faceOut = faceOutEvery > 0 && book.cover_url && (i + r * 3) % faceOutEvery === faceOutEvery - 3
                  return (
                    <li key={book.id} className="bookcase-item" data-active={activeId === book.id || undefined}>
                      <Link
                        to={hrefFor(book)}
                        aria-label={`${book.title} — ${authorNames(book.authors)}`}
                        onMouseEnter={() => onActive?.(book)}
                        onFocus={() => onActive?.(book)}
                        className="block rounded-[3px] focus-visible:outline-offset-4"
                      >
                        {faceOut ? (
                          <span className="bookcase-faceout" style={{ width: Math.round(bayHeight * 0.52) }}>
                            <BookCover
                              title={book.title}
                              author={authorNames(book.authors)}
                              url={book.cover_url}
                              color={book.cover_color || undefined}
                              size="md"
                              decorative
                              flat
                              className="w-full rounded-[2px_4px_4px_2px]"
                            />
                          </span>
                        ) : (
                          <BookSpine book={book} height={bayHeight - 44} />
                        )}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
            <div className="bookcase-board" aria-hidden />
          </div>
        ))}
      </div>
      <div className="bookcase-plinth" aria-hidden />
    </div>
  )
}
