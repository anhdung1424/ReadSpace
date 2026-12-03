import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'

import { BookCover } from '@/components/shared/BookCover'
import { CoverBackdrop } from '@/components/shared/CoverBackdrop'
import { vi } from '@/i18n/vi'
import { authorNames, cn } from '@/lib/format'
import type { JournalEntry, Quote } from '@/types/api'

/** The latest quote set as a large pull-quote, on a wash made from its book's own cover. */
export function FeaturedQuote({ quote }: { quote: Quote }) {
  const book = quote.user_book.book
  const author = authorNames(book.authors)
  return (
    <section aria-labelledby="featured-quote" className="relative isolate mb-16 overflow-hidden rounded-[var(--radius-panel)] border border-line/60 lg:mb-20">
      <CoverBackdrop book={{ id: book.id, title: book.title, cover_url: book.cover_url }} tint={false} strength={0.6} scrim={0.55} fade="none" />
      <div className="relative grid items-center gap-10 px-7 py-11 sm:px-12 md:grid-cols-[minmax(0,1fr)_auto] lg:gap-16 lg:px-16 lg:py-14">
        <figure className="min-w-0">
          <h2 id="featured-quote" className="eyebrow">
            {vi.journal.featuredQuote}
          </h2>
          <span aria-hidden className="mt-5 block h-10 font-display text-[5.5rem] leading-none text-[var(--section-accent)]/70">
            “
          </span>
          <blockquote className="max-w-[34ch] font-display text-[1.625rem] leading-[1.4] tracking-[-0.01em] text-ink italic sm:text-[2rem]">
            {quote.content}
          </blockquote>
          <figcaption className="mt-6 text-small text-ink-muted">
            <Link to={`/app/library/${quote.user_book.id}`} className="font-medium text-ink hover:text-clay-dark">
              {book.title}
            </Link>
            {author && <span> · {author}</span>}
            {quote.page_number && <span> · {vi.journal.page(quote.page_number)}</span>}
          </figcaption>
          {quote.personal_note && (
            <p className="mt-5 max-w-[60ch] border-l border-ink/25 pl-4 text-[15px] whitespace-pre-line text-ink/85">{quote.personal_note}</p>
          )}
        </figure>
        <div className="hidden w-[132px] md:block lg:w-[150px]" aria-hidden>
          <BookCover title={book.title} url={book.cover_url} size="lg" decorative />
        </div>
      </div>
    </section>
  )
}

/** Books the loaded entries talk about, most-written-about first. */
function booksOf(entries: JournalEntry[]) {
  const map = new Map<number, { userBookId: number; title: string; cover: string; count: number }>()
  for (const e of entries) {
    if (!e.user_book) continue
    const hit = map.get(e.user_book.id)
    if (hit) hit.count += 1
    else map.set(e.user_book.id, { userBookId: e.user_book.id, title: e.user_book.book.title, cover: e.user_book.book.cover_url, count: 1 })
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.title.localeCompare(b.title, 'vi'))
}

/** Side column: the other recent quotes and the books this journal is about (each one filters the list). */
export function JournalRail({
  quotes,
  entries,
  activeBook,
  onPickBook,
  onSeeQuotes,
}: {
  quotes: Quote[]
  entries: JournalEntry[]
  activeBook?: number
  onPickBook: (userBookId: number | null) => void
  onSeeQuotes: () => void
}) {
  const books = booksOf(entries)
  if (quotes.length === 0 && books.length === 0) return null
  return (
    <div className="flex flex-col gap-12">
      {quotes.length > 0 && (
        <section aria-labelledby="rail-quotes">
          <div className="section-rule">
            <h2 id="rail-quotes" className="font-display text-[1.25rem]">
              {vi.journal.moreQuotes}
            </h2>
          </div>
          <ul className="divide-y divide-line/80">
            {quotes.map((q) => (
              <li key={q.id} className="py-5">
                <blockquote className="line-clamp-4 font-display text-[1.0625rem] leading-[1.5] text-ink italic">“{q.content}”</blockquote>
                <p className="mt-2 truncate text-caption text-ink-muted">
                  {q.user_book.book.title}
                  {q.page_number && ` · ${vi.journal.page(q.page_number)}`}
                </p>
              </li>
            ))}
          </ul>
          <button type="button" onClick={onSeeQuotes} className="link mt-1 inline-flex items-center gap-1.5 text-small">
            {vi.journal.seeAllQuotes} <ArrowRight className="size-3.5" aria-hidden />
          </button>
        </section>
      )}

      {books.length > 0 && (
        <section aria-labelledby="rail-books">
          <div className="section-rule">
            <h2 id="rail-books" className="font-display text-[1.25rem]">
              {vi.journal.booksInJournal}
            </h2>
            {activeBook !== undefined && (
              <button type="button" onClick={() => onPickBook(null)} className="link text-small">
                {vi.journal.clearBook}
              </button>
            )}
          </div>
          <ul className="mt-4 flex flex-col gap-1">
            {books.map((b) => {
              const active = activeBook === b.userBookId
              return (
                <li key={b.userBookId}>
                  <button
                    type="button"
                    aria-pressed={active}
                    aria-label={vi.journal.showBook(b.title)}
                    onClick={() => onPickBook(active ? null : b.userBookId)}
                    className={cn(
                      '-mx-2 flex w-[calc(100%+1rem)] items-center gap-4 rounded-[10px] px-2 py-2 text-left transition-colors',
                      active ? 'bg-surface' : 'hover:bg-surface/70',
                    )}
                  >
                    <span className="w-10 shrink-0" aria-hidden>
                      <BookCover title={b.title} url={b.cover} size="xs" decorative />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('line-clamp-2 font-display text-[15px] leading-snug', active && 'text-clay-dark')}>{b.title}</span>
                      <span className="mt-0.5 block text-caption text-ink-muted">{vi.journal.entryCount(b.count)}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
