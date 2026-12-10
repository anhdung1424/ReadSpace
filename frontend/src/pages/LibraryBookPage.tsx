import { NotebookPen, Quote as QuoteIcon, Timer, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { BackButton } from '@/components/shared/BackButton'
import { BookCover } from '@/components/shared/BookCover'
import { StatusBadge } from '@/components/shared/Brand'
import { Button, ButtonLink } from '@/components/ui/Button'
import { ProgressBar, RatingInput } from '@/components/ui/Display'
import { ErrorState, InlineAlert, Skeleton } from '@/components/ui/Feedback'
import { useUserTimeZone } from '@/features/auth/api'
import { useJournalEntries, useQuotes } from '@/features/journal/api'
import { JournalEntryPreview, QuoteBlock, QuoteFormDialog } from '@/features/journal/components'
import { useUpdateUserBook, useUserBook } from '@/features/library/api'
import { ArchiveDialog, ProgressForm, StatusSelect } from '@/features/library/components'
import { useActiveSession, useSessionHistory } from '@/features/reading/api'
import { vi } from '@/i18n/vi'
import { authorNames, formatDateTime, formatDuration } from '@/lib/format'
import { useDocumentTitle } from '@/lib/hooks'
import { ApiError } from '@/services/api-client'
import type { UserBook } from '@/types/api'

import { NotFoundPage } from './SystemPages'

function SectionHeading({ id, title, action }: { id: string; title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4 border-b border-line pb-3">
      <h2 id={id} className="text-[24px]">
        {title}
      </h2>
      {action}
    </div>
  )
}

function Sessions({ userBookId }: { userBookId: number }) {
  const tz = useUserTimeZone()
  const { data, isPending } = useSessionHistory(userBookId)
  if (isPending) return <Skeleton className="mt-4 h-24 w-full" />
  const sessions = data?.results ?? []
  if (sessions.length === 0) return <p className="py-5 text-[15px] text-ink-muted">{vi.library.noSessions}</p>
  return (
    <table className="mt-2 w-full text-left text-[15px]">
      <caption className="sr-only">{vi.library.sessions}</caption>
      <thead className="text-[13px] text-ink-muted">
        <tr>
          <th scope="col" className="py-2 font-normal">{vi.reading.startedAt}</th>
          <th scope="col" className="py-2 font-normal">{vi.reading.duration}</th>
          <th scope="col" className="py-2 text-right font-normal">{vi.reading.pagesRead}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line/70">
        {sessions.map((s) => (
          <tr key={s.id}>
            <td className="py-3">{formatDateTime(s.started_at, tz)}</td>
            <td className="tabular py-3">{formatDuration(s.duration_seconds ?? 0)}</td>
            <td className="tabular py-3 text-right">{s.pages_end !== null ? `${s.pages_start}–${s.pages_end} (${s.pages_read})` : '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Quotes({ entry }: { entry: UserBook }) {
  const [open, setOpen] = useState(false)
  const { data, isPending } = useQuotes(entry.id)
  const quotes = data?.pages.flatMap((p) => p.results) ?? []
  return (
    <section aria-labelledby="quotes-heading">
      <SectionHeading
        id="quotes-heading"
        title={vi.library.quotes}
        action={
          <Button variant="tertiary" size="sm" icon={<QuoteIcon className="size-4" aria-hidden />} onClick={() => setOpen(true)} disabled={entry.is_archived}>
            {vi.library.addQuote}
          </Button>
        }
      />
      {isPending ? (
        <Skeleton className="mt-4 h-20 w-full" />
      ) : quotes.length === 0 ? (
        <p className="py-5 text-[15px] text-ink-muted">{vi.library.noQuotes}</p>
      ) : (
        <div className="mt-6 flex flex-col gap-8">
          {quotes.map((q) => (
            <QuoteBlock key={q.id} quote={q} showBook={false} />
          ))}
        </div>
      )}
      <QuoteFormDialog open={open} onClose={() => setOpen(false)} defaultUserBookId={entry.id} />
    </section>
  )
}

function Entries({ entry }: { entry: UserBook }) {
  const tz = useUserTimeZone()
  const { data, isPending } = useJournalEntries(entry.id)
  const entries = data?.pages.flatMap((p) => p.results) ?? []
  return (
    <section aria-labelledby="entries-heading">
      <SectionHeading
        id="entries-heading"
        title={vi.library.entries}
        action={
          <ButtonLink to={`/app/journal/new?book=${entry.id}`} variant="tertiary" size="sm" icon={<NotebookPen className="size-4" aria-hidden />}>
            {vi.library.newEntry}
          </ButtonLink>
        }
      />
      {isPending ? (
        <Skeleton className="mt-4 h-20 w-full" />
      ) : entries.length === 0 ? (
        <p className="py-5 text-[15px] text-ink-muted">{vi.library.noEntries}</p>
      ) : (
        <div className="divide-y divide-line/70">
          {entries.map((e) => (
            <JournalEntryPreview key={e.id} entry={e} timeZone={tz} />
          ))}
        </div>
      )}
    </section>
  )
}

function Overview({ entry }: { entry: UserBook }) {
  const navigate = useNavigate()
  const update = useUpdateUserBook(entry.id)
  const { data: active } = useActiveSession()
  const [archiveOpen, setArchiveOpen] = useState(false)
  const book = entry.book
  const isActiveHere = active?.user_book.id === entry.id
  const canStart = ['WANT_TO_READ', 'READING', 'PAUSED'].includes(entry.status)

  return (
    <article className="grid gap-10 md:grid-cols-[minmax(0,260px)_1fr] lg:gap-16">
      <div className="mx-auto w-48 sm:w-56 md:w-full">
        <BookCover title={book.title} author={authorNames(book.authors)} url={book.cover_url} size="xl" eager />
        <Link to={`/app/books/${book.id}`} className="link mt-4 inline-block text-sm">
          Xem thông tin sách
        </Link>
      </div>
      <div className="min-w-0">
        <StatusBadge status={entry.status} />
        <h1 className="mt-3 text-[36px] leading-[1.05] sm:text-[46px]">{book.title}</h1>
        <p className="mt-2 text-[17px] text-ink-muted">{authorNames(book.authors)}</p>

        {entry.is_archived ? (
          <InlineAlert className="mt-8" title={vi.library.archived}>
            <Link to={`/app/books/${book.id}`} className="link">
              {vi.book.addToLibrary}
            </Link>
          </InlineAlert>
        ) : (
          <>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {isActiveHere ? (
                <ButtonLink to="/app/reading" icon={<Timer className="size-4" aria-hidden />}>
                  {vi.library.openReadingRoom}
                </ButtonLink>
              ) : (
                canStart && (
                  <Button icon={<Timer className="size-4" aria-hidden />} onClick={() => navigate(`/app/reading?book=${entry.id}`)} disabled={Boolean(active)}>
                    {entry.status === 'READING' ? vi.library.continueReading : vi.library.startReading}
                  </Button>
                )
              )}
              <ButtonLink to={`/app/journal/new?book=${entry.id}`} variant="secondary" icon={<NotebookPen className="size-4" aria-hidden />}>
                {vi.library.newEntry}
              </ButtonLink>
            </div>
            {active && !isActiveHere && (
              <p className="mt-3 text-sm text-ink-muted">
                {vi.reading.activeIndicator}: <Link to="/app/reading" className="link">{active.user_book.book.title}</Link>
              </p>
            )}

            <div className="mt-10 grid gap-8 border-t border-line pt-8 sm:grid-cols-2">
              <div>
                <h2 className="mb-3 text-sm font-medium">{vi.library.progress}</h2>
                {entry.progress_percent !== null && (
                  <div className="mb-4 max-w-xs">
                    <ProgressBar value={entry.progress_percent} label={`${vi.library.progress} ${entry.progress_percent}%`} />
                    <p className="tabular mt-1.5 text-[13px] text-ink-muted">{entry.progress_percent}%</p>
                  </div>
                )}
                <ProgressForm key={entry.current_page} entry={entry} />
              </div>
              <div className="flex flex-col gap-6">
                <StatusSelect entry={entry} label={vi.library.status} className="max-w-56" />
                <div>
                  <p className="mb-1.5 text-sm font-medium">
                    {vi.library.rating} <span className="font-normal text-ink-muted">· {vi.library.ratingHint}</span>
                  </p>
                  <RatingInput label={vi.library.rating} value={entry.rating} disabled={update.isPending} onChange={(rating) => update.mutate({ rating })} />
                </div>
              </div>
            </div>

            <div className="mt-10">
              <Button variant="tertiary" size="sm" className="text-danger hover:bg-danger/10" icon={<Trash2 className="size-4" aria-hidden />} onClick={() => setArchiveOpen(true)}>
                {vi.library.remove}
              </Button>
            </div>
            <ArchiveDialog entry={entry} open={archiveOpen} onClose={() => setArchiveOpen(false)} onArchived={() => navigate('/app/library')} />
          </>
        )}
      </div>
    </article>
  )
}

export default function LibraryBookPage() {
  const id = Number(useParams().userBookId)
  const { data: entry, isPending, isError, error, refetch } = useUserBook(id)
  useDocumentTitle(entry?.book.title)

  if (isError && error instanceof ApiError && error.status === 404) return <NotFoundPage />

  return (
    <div className="workspace-page">
      <BackButton fallback="/app/library" />
      <div className="mt-8">
        {isPending ? (
          <div className="grid gap-10 md:grid-cols-[260px_1fr]" aria-hidden>
            <Skeleton className="aspect-[2/3] w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : isError ? (
          <ErrorState message={error.message} onRetry={() => void refetch()} />
        ) : (
          <>
            <Overview entry={entry} />
            {/* Quotes are short and often empty, notes run long: pair the sessions log with quotes to balance the columns. */}
            <div className="mt-20 grid grid-cols-1 gap-16 lg:grid-cols-2">
              <div className="flex flex-col gap-16">
                <Quotes entry={entry} />
                <section aria-labelledby="sessions-heading">
                  <SectionHeading id="sessions-heading" title={vi.library.sessions} />
                  <Sessions userBookId={entry.id} />
                </section>
              </div>
              <Entries entry={entry} />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
