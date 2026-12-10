import { useState } from 'react'

import { Bookend, Shelf, SpineLink } from '@/components/shared/Tactile'
import { Button } from '@/components/ui/Button'
import { RatingStars } from '@/components/ui/Display'
import { vi } from '@/i18n/vi'
import { formatDate } from '@/lib/format'
import type { InsightPeriod, InsightsOverview } from '@/types/api'

type Completed = InsightsOverview['completed_books'][number]

function CategoryBars({ categories, completed }: { categories: InsightsOverview['categories']; completed: number }) {
  const max = Math.max(...categories.map((c) => c.count), 1)
  return (
    <ul className="flex flex-col gap-4">
      {categories.map((c) => (
        <li key={c.slug} className="grid grid-cols-[minmax(0,11rem)_1fr_2rem] items-center gap-4 text-[14px]">
          <span className="truncate">{c.name}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-surface-muted" aria-hidden>
            <span className="block h-full rounded-full bg-[var(--section-accent)]" style={{ width: `${(c.count / max) * 100}%` }} />
          </span>
          <span className="tabular text-right text-ink-muted">
            {c.count}
            <span className="sr-only"> / {completed} sách</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/**
 * The period's finished books standing on a shelf (spines link to the library entry; the focused
 * one is named underneath), with the category breakdown beside it. One calm sentence when empty.
 */
export function CompletedShelf({ data, period, timeZone, onShowAllTime }: { data: InsightsOverview; period: InsightPeriod; timeZone: string; onShowAllTime: () => void }) {
  const books = data.completed_books
  const [current, setCurrent] = useState<Completed | null>(null)
  const shown = current && books.some((b) => b.user_book_id === current.user_book_id) ? current : books[0]
  const when = (c: Completed) =>
    formatDate(c.completed_at, timeZone, {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    })

  return (
    <section aria-labelledby="completed-heading">
      <div className="section-rule">
        <h2 id="completed-heading" className="text-section">
          {vi.insights.completedTitle}
        </h2>
        {books.length > 0 && <span className="tabular text-small text-ink-muted">{books.length}</span>}
      </div>

      {books.length === 0 ? (
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          <p className="text-[15px] text-ink-muted">{vi.insights.noneCompleted(period === 'all' ? null : vi.insights.periods[period])}</p>
          {period !== 'all' && (
            <Button variant="secondary" size="sm" onClick={onShowAllTime}>
              {vi.insights.showAllTime}
            </Button>
          )}
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-14 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-16">
          <div className="min-w-0">
            <Shelf className="w-fit max-w-full min-w-[280px]" contentClassName="no-scrollbar min-h-[236px] gap-[3px] overflow-x-auto pt-8 pr-3 sm:pr-4">
              <ul className="flex items-end gap-[3px]">
                {books.map((c) => (
                  <li key={c.user_book_id} onMouseEnter={() => setCurrent(c)} onFocus={() => setCurrent(c)}>
                    <SpineLink book={c.book} to={`/app/library/${c.user_book_id}`} label={`${c.book.title}, ${vi.insights.finishedOn(when(c))}`} selected={shown?.user_book_id === c.user_book_id} />
                  </li>
                ))}
              </ul>
              <Bookend />
            </Shelf>
            {shown && (
              <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1" aria-live="polite">
                <p className="font-display text-[1.25rem] leading-snug">{shown.book.title}</p>
                <p className="text-small text-ink-muted">
                  {shown.book.authors.join(', ')} · {vi.insights.finishedOn(when(shown))}
                </p>
                {shown.rating && <RatingStars value={shown.rating} />}
              </div>
            )}
          </div>
          {data.categories.length > 0 && (
            <div>
              <h3 className="font-display text-[1.25rem]">{vi.insights.byCategory}</h3>
              <p className="mt-1.5 mb-6 text-caption text-ink-muted">{vi.insights.categoriesNote}</p>
              <CategoryBars categories={data.categories} completed={data.totals.books_completed} />
            </div>
          )}
        </div>
      )}
    </section>
  )
}
