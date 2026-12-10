import { ArrowRight, ChevronRight } from 'lucide-react'
import { Fragment, useState } from 'react'
import { Link, useParams } from 'react-router'

import { BackButton } from '@/components/shared/BackButton'
import { BookCard, ShelfRow, ShelfRowItem } from '@/components/shared/BookCard'
import { Book3D, bookCoverTransitionName } from '@/components/shared/Tactile'
import { ErrorState, Skeleton } from '@/components/ui/Feedback'
import { AddToLibrary } from '@/features/catalog/AddToLibrary'
import { useBook } from '@/features/catalog/api'
import { vi } from '@/i18n/vi'
import { bookColor, tintOverPaper } from '@/lib/color'
import { authorNames, formatPublishedDate, languageName } from '@/lib/format'
import { useBookBasePath, useDocumentTitle } from '@/lib/hooks'
import { ApiError } from '@/services/api-client'
import { useCoverBackdrop } from '@/stores/backdrop-store'
import type { BookDetail } from '@/types/api'

import { NotFoundPage } from './SystemPages'

function DetailSkeleton() {
  return (
    <div className="paper grid overflow-hidden md:grid-cols-[minmax(0,360px)_1fr]" aria-hidden>
      <div className="flex justify-center bg-surface-muted/60 px-10 py-14">
        <Skeleton className="aspect-[2/3] w-56" />
      </div>
      <div className="px-10 py-14">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-5 h-14 w-3/4" />
        <Skeleton className="mt-4 h-5 w-1/3" />
        <Skeleton className="mt-10 h-11 w-72" />
      </div>
    </div>
  )
}

function Description({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false)
  const long = text.length > 900
  return (
    <div>
      <p
        className={`font-display text-[1.125rem] leading-[1.85] whitespace-pre-line text-ink/90 first-letter:float-left first-letter:mt-2 first-letter:mr-3 first-letter:text-[4.5rem] first-letter:leading-[0.75] first-letter:font-normal first-letter:text-[var(--section-accent,var(--color-clay-dark))] ${long && !expanded ? 'line-clamp-[12]' : ''}`}
      >
        {text}
      </p>
      {long && (
        <button type="button" onClick={() => setExpanded((e) => !e)} className="link mt-4 text-[15px]" aria-expanded={expanded}>
          {expanded ? 'Thu gọn' : 'Đọc tiếp'}
        </button>
      )}
    </div>
  )
}

/** Derived shelf mark (category · author · year), as printed on a library spine label. */
function callNumber(book: BookDetail): string {
  const cat = book.categories[0]?.name
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w))
    .map((w) => w[0])
    .join('')
    .slice(0, 3)
    .toUpperCase()
  const author = book.authors[0]?.name.split(/\s+/).slice(-1)[0]?.slice(0, 3).toUpperCase()
  const year = book.published_date?.slice(0, 4)
  return [cat, author, year].filter(Boolean).join(' · ')
}

function sourceLabel(url: string): string {
  const host = new URL(url).hostname
  if (host.includes('nxbkimdong')) return 'NXB Kim Đồng'
  if (host.includes('nxbtre')) return 'NXB Trẻ'
  if (host.includes('nhanam')) return 'Nhã Nam'
  if (host.includes('alphabooks')) return 'Alpha Books'
  if (host.includes('ipm.vn')) return 'IPM'
  if (host.includes('thaihabooks')) return 'Thái Hà Books'
  if (host.includes('google')) return 'Google Books'
  if (host.includes('openlibrary')) return 'Open Library'
  return host
}

/** Short facts shown under the title: pages · language · year · publisher (only those we have). */
function QuickFacts({ book }: { book: BookDetail }) {
  const facts = [
    book.page_count ? { label: vi.book.pages, value: `${book.page_count} ${vi.common.pages}` } : null,
    book.language ? { label: vi.book.language, value: languageName(book.language) } : null,
    book.published_date ? { label: vi.book.published, value: book.published_date.slice(0, 4) } : null,
    book.publisher ? { label: vi.book.publisher, value: book.publisher } : null,
  ].filter((f): f is { label: string; value: string } => Boolean(f?.value))
  if (facts.length === 0) return null
  return (
    <dl className="mt-8 flex flex-wrap border-y border-line">
      {facts.map((f, i) => (
        <div key={f.label} className={`min-w-0 py-3.5 pr-7 ${i > 0 ? 'border-l border-line pl-7' : ''}`}>
          <dt className="text-[12px] font-semibold tracking-[0.12em] text-ink-muted uppercase">{f.label}</dt>
          <dd className="mt-1 max-w-[16rem] truncate font-display text-[1.0625rem]">{f.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function PublicationDetails({ book }: { book: BookDetail }) {
  const isbn = book.isbn_13 || book.isbn_10
  const rows = [
    [vi.book.originalTitle, book.original_title && book.original_title !== book.title ? book.original_title : null],
    [vi.book.publisher, book.publisher || null],
    [vi.book.published, formatPublishedDate(book.published_date) || null],
    [vi.book.pages, book.page_count ? `${book.page_count} ${vi.common.pages}` : null],
    [vi.book.language, languageName(book.language) || null],
    [vi.book.isbn, isbn || null],
    [vi.book.callNumber, callNumber(book) || null],
  ].filter(([, v]) => v) as [string, string][]
  return (
    <aside className="paper px-7 py-7" aria-labelledby="catalog-card-heading">
      <h2 id="catalog-card-heading" className="eyebrow">
        {vi.book.catalogCard}
      </h2>
      <dl className="mt-4 divide-y divide-line/80">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-4 py-2.5 text-[15px]">
            <dt className="text-ink-muted">{label}</dt>
            <dd className="tabular min-w-0 break-words">{value}</dd>
          </div>
        ))}
        {book.source_url && (
          <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-4 py-2.5 text-[15px]">
            <dt className="text-ink-muted">{vi.book.dataSource}</dt>
            <dd>
              <a href={book.source_url} target="_blank" rel="noopener noreferrer" className="link">
                {sourceLabel(book.source_url)}
              </a>
            </dd>
          </div>
        )}
      </dl>
      {book.cover_from_original && <p className="mt-4 border-t border-line pt-4 text-caption text-ink-muted">{vi.book.coverFromOriginal}</p>}
    </aside>
  )
}

export default function BookDetailPage() {
  const id = Number(useParams().bookId)
  const base = useBookBasePath()
  const { data: book, isPending, isError, error, refetch } = useBook(id)
  useDocumentTitle(book?.title)
  useCoverBackdrop(book)
  const discover = base === '/books' ? '/discover' : '/app/discover'

  if (isError && error instanceof ApiError && error.status === 404) return <NotFoundPage />

  const category = book?.categories[0]
  const crumbs = (
    <div className="mb-6 flex min-w-0 items-center gap-4">
      <BackButton fallback={discover} />
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-small text-ink-muted">
      <Link to={discover} viewTransition className="hover:text-ink">
        {vi.nav.discover}
      </Link>
      {category && (
        <>
          <ChevronRight className="size-3.5 shrink-0" aria-hidden />
          <Link to={`${discover}?category=${category.slug}`} className="truncate hover:text-ink">
            {category.name}
          </Link>
        </>
      )}
      {book && (
        <>
          <ChevronRight className="size-3.5 shrink-0" aria-hidden />
          <span aria-current="page" className="truncate text-ink">
            {book.title}
          </span>
        </>
      )}
    </nav>
    </div>
  )

  if (isPending) {
    return (
      <div className="workspace-page">
        {crumbs}
        <DetailSkeleton />
      </div>
    )
  }
  if (isError) {
    return (
      <div className="workspace-page">
        {crumbs}
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      </div>
    )
  }

  const tint = tintOverPaper(bookColor(book.cover_color, book.title), 0.32)

  return (
    <article className="workspace-page">
      {crumbs}

      {/* Spread: the book itself on a tint of its cover, the title page beside it */}
      <header className="grid overflow-hidden rounded-[var(--radius-panel)] border border-white/50 bg-surface/70 shadow-[var(--shadow-lift)] backdrop-blur-xl md:grid-cols-[minmax(0,340px)_1fr] xl:grid-cols-[minmax(0,380px)_1fr]">
        <div className="relative flex flex-col items-center justify-center px-8 py-12 lg:py-16" style={{ backgroundColor: `color-mix(in srgb, ${tint} 55%, transparent)` }}>
          <Book3D book={book} width={230} angle={20} eager interactive transitionName={bookCoverTransitionName(book.id)} />
        </div>
        <div className="flex min-w-0 flex-col justify-center px-7 py-10 sm:px-10 lg:px-14 lg:py-14">
          {book.categories.length > 0 && (
            <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              {book.categories.map((c, i) => (
                <Fragment key={c.slug}>
                  {i > 0 && (
                    <span aria-hidden className="eyebrow text-ink-muted/60">
                      ·
                    </span>
                  )}
                  <Link to={`${discover}?category=${c.slug}`} className="eyebrow hover:underline">
                    {c.name}
                  </Link>
                </Fragment>
              ))}
            </p>
          )}
          <h1 className="mt-4 text-[2.5rem] leading-[1.04] tracking-[-0.025em] sm:text-[3.25rem] xl:text-[3.75rem]">{book.title}</h1>
          {book.subtitle && <p className="mt-3 font-display text-[1.375rem] leading-snug text-ink/70 italic">{book.subtitle}</p>}
          <p className="mt-5 text-lead">
            <span className="text-ink-muted">{vi.common.by} </span>
            <span className="font-medium">{authorNames(book.authors)}</span>
          </p>
          {book.original_title && book.original_title !== book.title && (
            <p className="mt-1 text-[15px] text-ink-muted">
              {vi.book.originalTitle}: <span className="font-display italic">{book.original_title}</span>
            </p>
          )}
          <QuickFacts book={book} />
          <div className="mt-8">
            <AddToLibrary book={book} />
          </div>
        </div>
      </header>

      <div className="mt-16 grid grid-cols-1 gap-14 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-20">
        <section aria-labelledby="about" className="min-w-0">
          <div className="section-rule mb-7">
            <h2 id="about" className="text-section">
              {vi.book.about}
            </h2>
          </div>
          <div className="max-w-[66ch]">
            {book.description ? <Description text={book.description} /> : <p className="text-ink-muted">{vi.book.noDescription}</p>}
          </div>
        </section>
        <div className="lg:pt-[3.6rem]">
          <PublicationDetails book={book} />
        </div>
      </div>

      {book.related.length > 0 && (
        <section className="mt-24" aria-labelledby="related">
          <div className="section-rule mb-7">
            <div className="flex min-w-0 items-baseline gap-3">
              <h2 id="related" className="text-section">
                {vi.book.related}
              </h2>
              {category && <span className="truncate text-small text-ink-muted">{category.name}</span>}
            </div>
            {category && (
              <Link
                to={`${discover}?category=${category.slug}`}
                className="group inline-flex shrink-0 items-center gap-1.5 text-small font-medium text-clay-dark hover:underline"
              >
                {vi.discover.openShelf}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            )}
          </div>
          <ShelfRow label={vi.book.related}>
            {book.related.map((b) => (
              <ShelfRowItem key={b.id}>
                <BookCard book={b} to={`${base}/${b.id}`} size="lg" showCategory={false} />
              </ShelfRowItem>
            ))}
          </ShelfRow>
        </section>
      )}
    </article>
  )
}
