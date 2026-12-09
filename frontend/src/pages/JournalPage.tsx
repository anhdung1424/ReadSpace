import { Lock, NotebookPen, Plus, Quote as QuoteIcon } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'

import { Button, ButtonLink } from '@/components/ui/Button'
import { FilterChips, PageHeader } from '@/components/ui/Display'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { SelectField } from '@/components/ui/Field'
import { useUserTimeZone } from '@/features/auth/api'
import { useJournalEntries, useQuotes } from '@/features/journal/api'
import { JournalEntryPreview, QuoteBlock, QuoteFormDialog, useLibraryOptions } from '@/features/journal/components'
import { FeaturedQuote, JournalRail } from '@/features/journal/JournalHighlights'
import { vi } from '@/i18n/vi'
import { useDocumentTitle } from '@/lib/hooks'
import type { JournalEntry } from '@/types/api'

function monthKey(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric', timeZone }).format(new Date(iso))
}

function groupByMonth(entries: JournalEntry[], timeZone: string) {
  const groups: { label: string; entries: JournalEntry[] }[] = []
  for (const e of entries) {
    const label = monthKey(e.created_at, timeZone)
    const last = groups[groups.length - 1]
    if (last?.label === label) last.entries.push(e)
    else groups.push({ label, entries: [e] })
  }
  return groups
}

function ListSkeleton() {
  return (
    <div aria-hidden className="divide-y divide-line/70">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="grid gap-4 py-7 sm:grid-cols-[140px_1fr]">
          <Skeleton className="h-4 w-20" />
          <div>
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="mt-3 h-4 w-full" />
          </div>
        </div>
      ))}
    </div>
  )
}

function EntriesTab({ userBookId, onPickBook, onSeeQuotes }: { userBookId?: number; onPickBook: (id: number | null) => void; onSeeQuotes: () => void }) {
  const tz = useUserTimeZone()
  const q = useJournalEntries(userBookId)
  const all = useJournalEntries()
  const quotes = useQuotes(userBookId).data?.pages[0]?.results ?? []
  const entries = q.data?.pages.flatMap((p) => p.results) ?? []
  const [featured, ...otherQuotes] = quotes
  if (q.isPending) return <ListSkeleton />
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<NotebookPen className="size-7" aria-hidden />}
        title={vi.journal.emptyTitle}
        body={vi.journal.emptyBody}
        action={<ButtonLink to="/app/journal/new">{vi.journal.newEntry}</ButtonLink>}
      />
    )
  }
  return (
    <>
      {featured && <FeaturedQuote quote={featured} />}
      <div className="grid grid-cols-1 gap-14 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-14">
          {groupByMonth(entries, tz).map((g) => (
            <section key={g.label} aria-label={g.label}>
              <div className="section-rule">
                <h2 className="text-section first-letter:uppercase">{g.label}</h2>
                <span className="tabular text-small text-ink-muted">{vi.journal.entryCount(g.entries.length)}</span>
              </div>
              <div>
                {g.entries.map((e) => (
                  <JournalEntryPreview key={e.id} entry={e} timeZone={tz} />
                ))}
              </div>
            </section>
          ))}
          {q.hasNextPage && (
            <Button variant="secondary" className="self-center" onClick={() => void q.fetchNextPage()} loading={q.isFetchingNextPage}>
              {vi.common.loadMore}
            </Button>
          )}
        </div>
        <aside className="lg:sticky lg:top-10 lg:self-start">
          <JournalRail
            quotes={otherQuotes.slice(0, 3)}
            entries={all.data?.pages.flatMap((p) => p.results) ?? entries}
            activeBook={userBookId}
            onPickBook={onPickBook}
            onSeeQuotes={onSeeQuotes}
          />
        </aside>
      </div>
    </>
  )
}

function QuotesTab({ userBookId }: { userBookId?: number }) {
  const [open, setOpen] = useState(false)
  const q = useQuotes(userBookId)
  const quotes = q.data?.pages.flatMap((p) => p.results) ?? []
  if (q.isPending) return <ListSkeleton />
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
  return (
    <>
      {quotes.length === 0 ? (
        <EmptyState
          icon={<QuoteIcon className="size-7" aria-hidden />}
          title={vi.journal.emptyQuotesTitle}
          body={vi.journal.emptyQuotesBody}
          action={<Button onClick={() => setOpen(true)}>{vi.journal.newQuote}</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-x-16 gap-y-14 lg:grid-cols-2">
          {quotes.map((quote) => (
            <QuoteBlock key={quote.id} quote={quote} />
          ))}
        </div>
      )}
      {q.hasNextPage && (
        <div className="mt-10 flex justify-center">
          <Button variant="secondary" onClick={() => void q.fetchNextPage()} loading={q.isFetchingNextPage}>
            {vi.common.loadMore}
          </Button>
        </div>
      )}
      <QuoteFormDialog open={open} onClose={() => setOpen(false)} defaultUserBookId={userBookId} />
    </>
  )
}

export default function JournalPage() {
  useDocumentTitle(vi.journal.title)
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'quotes' ? 'quotes' : 'entries'
  const bookParam = params.get('book')
  const userBookId = bookParam ? Number(bookParam) : undefined
  const { options } = useLibraryOptions()
  const [quoteOpen, setQuoteOpen] = useState(false)

  const set = (key: string, value: string | null) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    })

  return (
    <div className="workspace-page">
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-1.5">
            <Lock className="size-3.5" aria-hidden /> {vi.journal.private}
          </span>
        }
        title={vi.journal.title}
        lead={vi.journal.lead}
        rule={false}
        className="mb-8 lg:mb-10"
        actions={
          tab === 'entries' ? (
            <ButtonLink to={`/app/journal/new${userBookId ? `?book=${userBookId}` : ''}`} icon={<Plus className="size-4" aria-hidden />}>
              {vi.journal.newEntry}
            </ButtonLink>
          ) : (
            <Button icon={<Plus className="size-4" aria-hidden />} onClick={() => setQuoteOpen(true)}>
              {vi.journal.newQuote}
            </Button>
          )
        }
      />

      <div className="mb-10 flex flex-col-reverse gap-4 sm:flex-row sm:items-end sm:gap-8">
        <FilterChips
          label="Loại nội dung"
          value={tab}
          onChange={(v) => set('tab', v === 'entries' ? null : v)}
          className="flex-1"
          options={[
            { value: 'entries', label: vi.journal.entriesTab },
            { value: 'quotes', label: vi.journal.quotesTab },
          ]}
        />
        {options.length > 0 && (
          <SelectField
            label={vi.journal.filterBook}
            hideLabel
            value={bookParam ?? ''}
            onChange={(e) => set('book', e.target.value || null)}
            containerClassName="sm:mb-1 sm:w-64"
          >
            <option value="">{vi.journal.allBooks}</option>
            {options.map((ub) => (
              <option key={ub.id} value={ub.id}>
                {ub.book.title}
              </option>
            ))}
          </SelectField>
        )}
      </div>

      {tab === 'entries' ? (
        <EntriesTab
          userBookId={userBookId}
          onPickBook={(id) => set('book', id ? String(id) : null)}
          onSeeQuotes={() => set('tab', 'quotes')}
        />
      ) : (
         <QuotesTab userBookId={userBookId} />
      )}
      <QuoteFormDialog open={quoteOpen} onClose={() => setQuoteOpen(false)} defaultUserBookId={userBookId} />
    </div>
  )
}
