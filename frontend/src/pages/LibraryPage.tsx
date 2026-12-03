import { BookOpen, Compass, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { Cover } from '@/components/shared/BookCover'
import { ButtonLink, IconButton } from '@/components/ui/Button'
import { FilterChips, PageHeader, ProgressBar, RatingStars, SegmentedControl } from '@/components/ui/Display'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { SearchInput, SelectField } from '@/components/ui/Field'
import { useLibrary, useLibrarySummary, type LibraryFilters } from '@/features/library/api'
import { LibraryGrid, LibraryShelves } from '@/features/library/LibraryShelves'
import { ArchiveDialog, ProgressDialog, StatusSelect } from '@/features/library/components'
import { vi } from '@/i18n/vi'
import { authorNames } from '@/lib/format'
import { useDebouncedValue, useDocumentTitle } from '@/lib/hooks'
import type { ReadingStatus, UserBook } from '@/types/api'

type Tab = 'ALL' | ReadingStatus

function LibraryRow({ entry }: { entry: UserBook }) {
  const [progressOpen, setProgressOpen] = useState(false)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const book = entry.book
  return (
    <li className="float-row -mx-3 grid grid-cols-[56px_1fr] gap-x-4 gap-y-3 px-3 py-5 sm:grid-cols-[64px_minmax(0,1fr)_200px_170px_auto] sm:items-center sm:gap-x-6">
      <Link to={`/app/library/${entry.id}`} tabIndex={-1} aria-hidden className="row-span-2 sm:row-span-1">
        <Cover book={book} size="xs" />
      </Link>
      <div className="min-w-0">
        <h3 className="font-display text-item leading-snug">
          <Link to={`/app/library/${entry.id}`} className="hover:text-clay-dark">
            {book.title}
          </Link>
        </h3>
        <p className="truncate text-sm text-ink-muted">{authorNames(book.authors)}</p>
        {entry.rating && <RatingStars value={entry.rating} className="mt-1" />}
      </div>
      <div className="col-start-2 sm:col-start-auto">
        <button
          type="button"
          onClick={() => setProgressOpen(true)}
          className="group w-full rounded-md text-left"
          aria-label={`${vi.library.updateProgress} ${vi.library.progress.toLowerCase()}: ${book.title}`}
        >
          {entry.progress_percent !== null ? (
            <ProgressBar value={entry.progress_percent} size="sm" label={`${vi.library.progress} ${entry.progress_percent}%`} />
          ) : (
            <div className="h-1.5 w-full rounded-full border border-dashed border-line-strong/50" aria-hidden />
          )}
          <span className="tabular mt-1.5 block text-[13px] text-ink-muted group-hover:text-ink">
            {vi.library.pageOf(entry.current_page, book.page_count)}
            {entry.progress_percent !== null && ` · ${entry.progress_percent}%`}
          </span>
        </button>
      </div>
      <div className="col-start-2 flex items-center gap-2 sm:col-start-auto">
        <StatusSelect entry={entry} hideLabel className="flex-1" />
        <IconButton label={`${vi.library.remove}: ${book.title}`} tone="danger" onClick={() => setArchiveOpen(true)} className="sm:hidden">
          <Trash2 className="size-4" aria-hidden />
        </IconButton>
      </div>
      <div className="hidden sm:block">
        <IconButton label={`${vi.library.remove}: ${book.title}`} tone="danger" onClick={() => setArchiveOpen(true)}>
          <Trash2 className="size-4" aria-hidden />
        </IconButton>
      </div>
      <ProgressDialog entry={entry} open={progressOpen} onClose={() => setProgressOpen(false)} />
      <ArchiveDialog entry={entry} open={archiveOpen} onClose={() => setArchiveOpen(false)} />
    </li>
  )
}

export default function LibraryPage() {
  useDocumentTitle(vi.library.title)
  const [params, setParams] = useSearchParams()
  const tab = (params.get('status') as Tab | null) ?? 'ALL'
  const ordering = (params.get('ordering') as LibraryFilters['ordering']) ?? '-added_at'
  const viewParam = params.get('view')
  const view = viewParam === 'list' || viewParam === 'shelf' ? viewParam : 'grid'
  const [query, setQuery] = useState('')
  const search = useDebouncedValue(query.trim(), 300)

  const summary = useLibrarySummary()
  const list = useLibrary({
    ...(tab !== 'ALL' ? { status: tab } : {}),
    ...(search ? { search } : {}),
    ordering,
  })

  const set = (key: string, value: string | null) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    })

  const counts = summary.data
  const tabs: { value: Tab; label: string; count?: number }[] = [
    { value: 'ALL', label: vi.library.all, count: counts?.total },
    ...(['WANT_TO_READ', 'READING', 'COMPLETED', 'PAUSED', 'DROPPED'] as const).map((s) => ({
      value: s,
      label: vi.status[s],
      count: counts?.[s],
    })),
  ]
  const firstUse = counts?.total === 0

  return (
    <div className="workspace-page">
      <PageHeader
        rule={false}
        className="mb-8 lg:mb-10"
        title={vi.library.title}
        lead={counts ? vi.library.count(counts.total) : undefined}
        actions={
          <>
            {!firstUse && (
              <SegmentedControl
                label={vi.library.viewLabel}
                value={view}
                onChange={(v) => set('view', v === 'grid' ? null : v)}
                options={[
                  { value: 'grid', label: vi.library.viewGrid },
                  { value: 'list', label: vi.library.viewList },
                  { value: 'shelf', label: vi.library.viewShelf },
                ]}
              />
            )}
            <ButtonLink to="/app/discover" variant="secondary" icon={<Compass className="size-4" aria-hidden />}>
              {vi.nav.discover}
            </ButtonLink>
          </>
        }
      />

      {firstUse ? (
        <EmptyState
          icon={<BookOpen className="size-7" aria-hidden />}
          title={vi.library.emptyTitle}
          body={vi.library.emptyBody}
          action={<ButtonLink to="/app/discover">{vi.nav.discover}</ButtonLink>}
        />
      ) : (
        <>
          <div className="flex flex-col gap-5">
            <FilterChips label="Trạng thái" options={tabs} value={tab} onChange={(v) => set('status', v === 'ALL' ? null : v)} />
            <div className="grid gap-3 sm:grid-cols-[minmax(0,420px)_220px] sm:justify-between">
              <SearchInput label={vi.library.searchPlaceholder} placeholder={vi.library.searchPlaceholder} value={query} onValueChange={setQuery} />
              <SelectField
                label="Sắp xếp"
                hideLabel
                value={ordering}
                onChange={(e) => set('ordering', e.target.value === '-added_at' ? null : e.target.value)}
                className="h-12"
              >
                <option value="-added_at">{vi.library.sortRecent}</option>
                <option value="title">{vi.library.sortTitle}</option>
                <option value="-progress">{vi.library.sortProgress}</option>
                <option value="-updated_at">{vi.library.sortUpdated}</option>
              </SelectField>
            </div>
          </div>

          <div className={view === 'list' ? 'mt-8 border-t border-line' : 'mt-12'}>
            {list.isPending ? (
              <ul aria-hidden>
                {Array.from({ length: 4 }, (_, i) => (
                  <li key={i} className="flex gap-4 py-5">
                    <Skeleton className="h-20 w-14" />
                    <div className="flex-1">
                      <Skeleton className="h-5 w-1/2" />
                      <Skeleton className="mt-2 h-4 w-1/3" />
                    </div>
                  </li>
                ))}
              </ul>
            ) : list.isError ? (
              <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />
            ) : list.data.results.length === 0 ? (
              <EmptyState compact title={vi.library.emptyFiltered} />
            ) : view === 'shelf' ? (
              <LibraryShelves entries={list.data.results} />
            ) : view === 'grid' ? (
              <LibraryGrid entries={list.data.results} grouped={tab === 'ALL' && !search} />
            ) : (
              <ul className="divide-y divide-line/80" aria-busy={list.isFetching}>
                {list.data.results.map((entry) => (
                  <LibraryRow key={entry.id} entry={entry} />
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  )
}
