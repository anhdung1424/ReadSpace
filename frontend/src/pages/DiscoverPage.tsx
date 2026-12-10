import { ArrowRight } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { BookCard, ShelfRow, ShelfRowItem } from '@/components/shared/BookCard'
import { Cover } from '@/components/shared/BookCover'
import { Bookcase3D } from '@/components/shared/Bookcase3D'
import { Button, ButtonLink } from '@/components/ui/Button'
import { FilterChips, PageHeader } from '@/components/ui/Display'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { SearchInput, SelectField } from '@/components/ui/Field'
import { useBooksInfinite, useCategories, useCategoryShelves, type BookFilters } from '@/features/catalog/api'
import { mixBooks } from '@/features/catalog/mix'
import type { CategoryShelf } from '@/types/api'
import { vi } from '@/i18n/vi'
import { authorNames, cn, languageName } from '@/lib/format'
import { useBookBasePath, useDebouncedValue, useDocumentTitle } from '@/lib/hooks'
import { useCoverBackdrop } from '@/stores/backdrop-store'

const LANGUAGES = ['vi', 'en', 'fr', 'es', 'de']

function ShelfSkeleton() {
  return (
    <div aria-hidden className="flex gap-7 overflow-hidden">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="w-[168px] shrink-0">
          <Skeleton className="aspect-[2/3] w-full" />
          <Skeleton className="mt-3.5 h-4 w-3/4" />
          <Skeleton className="mt-2 h-3 w-1/2" />
        </div>
      ))}
    </div>
  )
}

/**
 * The catalogue's showcase: a 3D bookcase of real books. Hovering or focusing a
 * book pulls it off the shelf, names it beside the case and tints the page with
 * its blurred cover.
 */
function Showcase({ shelves, base, onOpenCategory }: { shelves: CategoryShelf[]; base: string; onOpenCategory: (slug: string) => void }) {
  const books = useMemo(() => mixBooks(shelves, 34), [shelves])
  const [activeId, setActiveId] = useState<number | null>(null)
  const active = books.find((b) => b.id === activeId) ?? books[0]
  useCoverBackdrop(active)
  if (!active) return null
  const rows = [books.slice(0, 17), books.slice(17, 34)]
  const category = active.categories[0]
  return (
    // Hidden on phones: the case is driven by hover/Tab and would push the first shelf ~900px down.
    <section aria-labelledby="showcase-heading" className="grid grid-cols-1 items-center max-sm:hidden gap-12 xl:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] xl:gap-14">
      <div className="min-w-0">
        <p className="eyebrow">{vi.discover.showcaseEyebrow}</p>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            aria-live="polite"
          >
            <h2 id="showcase-heading" className="mt-3 text-[2.25rem] leading-[1.06] tracking-[-0.02em] xl:text-[2.75rem]">
              {active.title}
            </h2>
            <p className="mt-3 text-lead text-ink/80">{authorNames(active.authors)}</p>
            <p className="mt-2 text-small text-ink-muted">
              {[active.categories.map((c) => c.name).join(' · '), active.page_count ? `${active.page_count} ${vi.common.pages}` : null]
                .filter(Boolean)
                .join(' — ')}
            </p>
          </motion.div>
        </AnimatePresence>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink to={`${base}/${active.id}`} icon={<ArrowRight className="size-4" aria-hidden />}>
            {vi.discover.viewBook}
          </ButtonLink>
          {category && (
            <Button variant="secondary" onClick={() => onOpenCategory(category.slug)}>
              {vi.discover.shelfOf(category.name)}
            </Button>
          )}
        </div>
        <p className="mt-8 max-w-sm border-t border-ink/15 pt-4 text-caption text-ink-muted">{vi.discover.showcaseHint}</p>
      </div>
      <Bookcase3D
        rows={rows}
        label={vi.discover.showcaseEyebrow}
        hrefFor={(b) => `${base}/${b.id}`}
        activeId={active.id}
        onActive={(b) => setActiveId(b.id)}
        bayHeight={222}
      />
    </section>
  )
}

function CollectionHeader({ index, shelf, onOpen }: { index: number; shelf: CategoryShelf; onOpen: () => void }) {
  return (
    <div className="section-rule mb-7">
      <div className="flex min-w-0 items-baseline gap-3">
        <span className="tabular font-display text-small text-clay-dark" aria-hidden>
          {String(index).padStart(2, '0')}
        </span>
        <h2 id={`shelf-${shelf.slug}`} className="truncate text-[1.375rem] leading-tight sm:text-section">
          {shelf.name}
        </h2>
        <span className="hidden shrink-0 text-small text-ink-muted sm:inline">{vi.discover.results(shelf.book_count ?? shelf.books.length)}</span>
      </div>
      <button
        type="button"
        onClick={onOpen}
        className="group inline-flex shrink-0 items-center gap-1.5 text-small font-medium text-clay-dark hover:underline"
      >
        {vi.discover.openShelf}
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </button>
    </div>
  )
}

/** Layout A: a horizontally scrolling row of covers. */
function RowCollection({ shelf, base }: { shelf: CategoryShelf; base: string }) {
  return (
    <ShelfRow label={shelf.name}>
      {shelf.books.map((b) => (
        <ShelfRowItem key={b.id}>
          <BookCard book={b} to={`${base}/${b.id}`} size="lg" showCategory={false} />
        </ShelfRowItem>
      ))}
    </ShelfRow>
  )
}

/** Layout B: a numbered reading list, two columns on wide screens. */
function ListCollection({ shelf, base }: { shelf: CategoryShelf; base: string }) {
  return (
    <ol className="grid gap-x-12 md:grid-cols-2">
      {shelf.books.slice(0, 8).map((b, i) => (
        <li key={b.id} className="border-b border-line/80">
          <Link to={`${base}/${b.id}`} className="group float-row -mx-3 grid grid-cols-[1.75rem_3rem_minmax(0,1fr)] items-center gap-4 px-3 py-3.5">
            <span className="tabular font-display text-[1.375rem] text-clay/80" aria-hidden>
              {i + 1}
            </span>
            <Cover book={b} size="xs" className="w-12" />
            <span className="min-w-0">
              <span className="block truncate font-display text-[1.0625rem] group-hover:text-clay-dark">{b.title}</span>
              <span className="block truncate text-small text-ink-muted">
                {authorNames(b.authors)}
                {b.page_count ? ` · ${b.page_count} ${vi.common.pages}` : ''}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  )
}

/** Layout C: one book in the spotlight, the rest of the collection beside it. */
function SpotlightCollection({ shelf, base }: { shelf: CategoryShelf; base: string }) {
  const [lead, ...rest] = shelf.books
  if (!lead) return null
  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,240px)_minmax(0,1fr)] lg:gap-14">
      <Link to={`${base}/${lead.id}`} className="group flex gap-6 lg:flex-col">
        <Cover book={lead} size="lg" className="w-[132px] shrink-0 transition-transform duration-300 group-hover:-translate-y-1.5 lg:w-[200px]" />
        <span className="min-w-0 self-end lg:self-start">
          <span className="eyebrow block text-ink-muted">{vi.discover.spotlight}</span>
          <span className="mt-2 block font-display text-[1.5rem] leading-tight group-hover:text-clay-dark">{lead.title}</span>
          <span className="mt-1 block text-ink-muted">{authorNames(lead.authors)}</span>
        </span>
      </Link>
      <ul className="grid grid-cols-3 gap-x-4 gap-y-8 sm:grid-cols-4 sm:gap-x-7">
        {rest.slice(0, 4).map((b, i) => (
          <li key={b.id} className={cn(i >= 3 && 'hidden sm:block')}>
            <BookCard book={b} to={`${base}/${b.id}`} showCategory={false} />
          </li>
        ))}
      </ul>
    </div>
  )
}

const LAYOUTS = ['row', 'list', 'spotlight', 'list'] as const

/** Default view: the catalogue as a sequence of collections with varied layouts. */
function Bookcase({ base, onOpenCategory }: { base: string; onOpenCategory: (slug: string) => void }) {
  const { data, isPending, isError, error, refetch } = useCategoryShelves(10)
  if (isPending) {
    return (
      <div className="flex flex-col gap-16">
        <Skeleton className="h-80 w-full rounded-[var(--radius-panel)]" />
        <ShelfSkeleton />
      </div>
    )
  }
  if (isError) return <ErrorState message={error.message} onRetry={() => void refetch()} />
  const shelves = data.filter((s) => s.books.length > 0)
  return (
    <div className="flex flex-col gap-20">
      <Showcase shelves={data} base={base} onOpenCategory={onOpenCategory} />
      {shelves.map((shelf, i) => {
        const layout = LAYOUTS[i % LAYOUTS.length]
        return (
          <section key={shelf.slug} aria-labelledby={`shelf-${shelf.slug}`}>
            <CollectionHeader index={i + 1} shelf={shelf} onOpen={() => onOpenCategory(shelf.slug)} />
            {layout === 'list' ? (
              <ListCollection shelf={shelf} base={base} />
            ) : layout === 'spotlight' ? (
              <SpotlightCollection shelf={shelf} base={base} />
            ) : (
              <RowCollection shelf={shelf} base={base} />
            )}
          </section>
        )
      })}
    </div>
  )
}

export default function DiscoverPage() {
  useDocumentTitle(vi.discover.title)
  const base = useBookBasePath()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState(params.get('q') ?? '')
  const debounced = useDebouncedValue(query.trim(), 350)
  const category = params.get('category') ?? ''
  const language = params.get('language') ?? ''
  const ordering = (params.get('ordering') as BookFilters['ordering']) ?? 'title'

  useEffect(() => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (debounced) next.set('q', debounced)
        else next.delete('q')
        return next
      },
      { replace: true },
    )
  }, [debounced, setParams])

  const setParam = (key: string, value: string) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    })

  const hasFilters = Boolean(debounced || category || language)
  const filters: BookFilters = useMemo(
    () => ({
      ...(debounced ? { search: debounced } : {}),
      ...(category ? { category } : {}),
      ...(language ? { language } : {}),
      ordering,
    }),
    [debounced, category, language, ordering],
  )
  const books = useBooksInfinite(filters)
  const categories = useCategories()
  const items = books.data?.pages.flatMap((p) => p.results) ?? []
  const total = books.data?.pages[0]?.count ?? 0
  const activeCategory = categories.data?.find((c) => c.slug === category)

  const clearFilters = () => {
    setQuery('')
    setParams(new URLSearchParams(), { replace: true })
  }

  return (
    <div className="workspace-page">
      <PageHeader
        eyebrow={vi.discover.eyebrow}
        title={activeCategory ? activeCategory.name : vi.discover.title}
        lead={vi.discover.lead}
        rule={false}
        className="mb-8 lg:mb-9"
      />

      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-[1fr_auto_auto]">
          <SearchInput
            containerClassName="col-span-2 md:col-span-1"
            label={vi.discover.searchLabel}
            placeholder={vi.discover.searchPlaceholder}
            value={query}
            onValueChange={setQuery}
            autoComplete="off"
          />
          <SelectField label={vi.discover.language} hideLabel value={language} onChange={(e) => setParam('language', e.target.value)} className="h-12 md:w-48">
            <option value="">{vi.discover.anyLanguage}</option>
            {LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {languageName(code)}
              </option>
            ))}
          </SelectField>
          <SelectField
            label={vi.discover.sort}
            hideLabel
            value={ordering}
            onChange={(e) => setParam('ordering', e.target.value === 'title' ? '' : e.target.value)}
            className="h-12 md:w-52"
          >
            <option value="title">{vi.discover.sortTitle}</option>
            <option value="-created_at">{vi.discover.sortRecent}</option>
          </SelectField>
        </div>
        <FilterChips
          label="Thể loại"
          value={category}
          onChange={(v) => setParam('category', v)}
          options={[{ value: '', label: vi.discover.allCategories }, ...(categories.data ?? []).map((c) => ({ value: c.slug, label: c.name }))]}
        />
      </div>

      <div className="mt-12">
        {!hasFilters ? (
          <Bookcase base={base} onOpenCategory={(slug) => setParam('category', slug)} />
        ) : (
          <>
            <div className="mb-8 flex items-baseline justify-between">
              <p className="text-[15px] text-ink-muted" aria-live="polite">
                {books.isPending ? vi.common.loading : vi.discover.results(total)}
              </p>
              <button type="button" onClick={clearFilters} className="link text-sm">
                {vi.discover.clearFilters}
              </button>
            </div>
            {books.isPending ? (
              <ShelfSkeleton />
            ) : books.isError ? (
              <ErrorState message={books.error.message} onRetry={() => void books.refetch()} />
            ) : items.length === 0 ? (
              <EmptyState
                title={debounced ? vi.discover.noResultsTitle : vi.discover.emptyCategory}
                body={debounced ? vi.discover.noResultsBody : undefined}
                action={
                  <Button variant="secondary" onClick={clearFilters}>
                    {vi.discover.clearFilters}
                  </Button>
                }
              />
            ) : (
              <>
                <ul className="grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 xl:gap-x-8">
                  {items.map((b) => (
                    <li key={b.id}>
                      <BookCard book={b} to={`${base}/${b.id}`} />
                    </li>
                  ))}
                </ul>
                {books.hasNextPage && (
                  <div className="mt-12 flex justify-center">
                    <Button variant="secondary" onClick={() => void books.fetchNextPage()} loading={books.isFetchingNextPage}>
                      {vi.common.loadMore}
                    </Button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
