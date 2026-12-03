import { Timer } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import { Link } from 'react-router'

import { StatusBadge } from '@/components/shared/Brand'
import { Cover } from '@/components/shared/BookCover'
import { Bookend, Shelf, SpineLink } from '@/components/shared/Tactile'
import { ButtonLink } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { RatingInput, RatingStars, SectionHeading } from '@/components/ui/Display'
import { vi } from '@/i18n/vi'
import { authorNames } from '@/lib/format'
import type { ReadingStatus, UserBook } from '@/types/api'

import { useUpdateUserBook } from './api'
import { ProgressForm, StatusSelect } from './components'

const ORDER: ReadingStatus[] = ['READING', 'WANT_TO_READ', 'PAUSED', 'COMPLETED', 'DROPPED']

/** Accessible name shared by spines and grid covers: title — author — status — progress. */
function bookLabel(entry: UserBook) {
  const parts = [entry.book.title, authorNames(entry.book.authors), vi.status[entry.status]]
  if (entry.progress_percent !== null && entry.status === 'READING') parts.push(`${entry.progress_percent}%`)
  return parts.join(' — ')
}

function groupByStatus(entries: UserBook[]) {
  return ORDER.map((status) => ({ status, items: entries.filter((e) => e.status === status) })).filter((g) => g.items.length > 0)
}

/** Plain clicks open the quick sheet; modified clicks keep normal link behaviour (new tab). */
function useSheet(entries: UserBook[]) {
  const [openId, setOpenId] = useState<number | null>(null)
  const open = entries.find((e) => e.id === openId) ?? null
  const onClick = (e: MouseEvent<HTMLElement>, entry: UserBook) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    setOpenId(entry.id)
  }
  const sheet = open && <BookSheet entry={open} onClose={() => setOpenId(null)} />
  return { onClick, sheet }
}

/** Quick actions without leaving the library; the full record is one link away. */
export function BookSheet({ entry, onClose }: { entry: UserBook; onClose: () => void }) {
  const update = useUpdateUserBook(entry.id)
  const canStart = ['WANT_TO_READ', 'READING', 'PAUSED'].includes(entry.status)
  return (
    <Dialog open onClose={onClose} variant="sheet" title={entry.book.title} description={authorNames(entry.book.authors)}>
      <div className="flex flex-col gap-8 pb-6">
        <div className="flex items-end gap-6">
          <Cover book={entry.book} size="md" className="w-[104px] shrink-0" />
          <div className="flex flex-col gap-2 pb-1">
            <StatusBadge status={entry.status} />
            <p className="tabular text-sm text-ink-muted">
              {vi.library.pageOf(entry.current_page, entry.book.page_count)}
              {entry.progress_percent !== null && ` · ${entry.progress_percent}%`}
            </p>
          </div>
        </div>
        <StatusSelect entry={entry} className="max-w-60" />
        <ProgressForm key={entry.current_page} entry={entry} />
        <div>
          <p className="mb-1.5 text-sm font-medium">
            {vi.library.rating} <span className="font-normal text-ink-muted">· {vi.library.ratingHint}</span>
          </p>
          <RatingInput label={vi.library.rating} value={entry.rating} disabled={update.isPending} onChange={(rating) => update.mutate({ rating })} />
        </div>
        <div className="flex flex-wrap gap-3 border-t border-line pt-6">
          {canStart && (
            <ButtonLink to={`/app/reading?book=${entry.id}`} icon={<Timer className="size-4" aria-hidden />}>
              {entry.status === 'READING' ? vi.library.continueReading : vi.library.startReading}
            </ButtonLink>
          )}
          <ButtonLink to={`/app/library/${entry.id}`} variant="secondary">
            {vi.library.openRecord}
          </ButtonLink>
        </div>
      </div>
    </Dialog>
  )
}

function GridCard({ entry, onOpen }: { entry: UserBook; onOpen: (e: MouseEvent<HTMLElement>, entry: UserBook) => void }) {
  const book = entry.book
  const reading = entry.status === 'READING' && entry.progress_percent !== null
  return (
    <li className="group">
      <Link to={`/app/library/${entry.id}`} aria-label={bookLabel(entry)} onClick={(e) => onOpen(e, entry)} className="block rounded-[4px] focus-visible:outline-offset-4">
        <Cover book={book} size="md" className="transition-transform duration-300 ease-[var(--ease-out-soft)] group-hover:-translate-y-1.5" />
      </Link>
      {reading && (
        <div className="mt-3 h-[3px] overflow-hidden rounded-full bg-surface-muted" aria-hidden>
          <div className="h-full rounded-full bg-clay" style={{ width: `${entry.progress_percent}%` }} />
        </div>
      )}
      <div className={reading ? 'pt-2' : 'pt-3.5'} aria-hidden>
        <p className="line-clamp-2 font-display text-[1rem] leading-snug group-hover:text-clay-dark">{book.title}</p>
        <p className="mt-0.5 truncate text-caption text-ink-muted">
          {authorNames(book.authors)}
          {reading && ` · ${entry.progress_percent}%`}
        </p>
        {entry.rating && <RatingStars value={entry.rating} className="mt-1" />}
      </div>
    </li>
  )
}

const GRID = 'grid grid-cols-3 gap-x-4 gap-y-9 sm:grid-cols-4 sm:gap-x-6 lg:grid-cols-5 xl:grid-cols-6 xl:gap-x-8'

/** Default view: real covers, grouped by reading status when no status filter is set. */
export function LibraryGrid({ entries, grouped }: { entries: UserBook[]; grouped: boolean }) {
  const { onClick, sheet } = useSheet(entries)
  return (
    <div className="flex flex-col gap-16">
      {grouped ? (
        groupByStatus(entries).map(({ status, items }) => (
          <section key={status} aria-labelledby={`group-${status}`}>
            <SectionHeading
              id={`group-${status}`}
              title={
                <>
                  {vi.status[status]} <span className="tabular ml-1.5 font-sans text-small text-ink-muted">{items.length}</span>
                </>
              }
            />
            <ul className={GRID}>
              {items.map((entry) => (
                <GridCard key={entry.id} entry={entry} onOpen={onClick} />
              ))}
            </ul>
          </section>
        ))
      ) : (
        <ul className={GRID}>
          {entries.map((entry) => (
            <GridCard key={entry.id} entry={entry} onOpen={onClick} />
          ))}
        </ul>
      )}
      {sheet}
    </div>
  )
}

/** Optional view: the library as physical shelves, one per reading status. */
export function LibraryShelves({ entries }: { entries: UserBook[] }) {
  const { onClick, sheet } = useSheet(entries)
  const [hovered, setHovered] = useState<Partial<Record<ReadingStatus, UserBook>>>({})
  const groups = groupByStatus(entries)

  return (
    <div className="flex flex-col gap-14">
      <p className="text-small text-ink-muted">{vi.library.shelfHint}</p>
      {groups.map(({ status, items }) => {
        const label = hovered[status]
        return (
          <section key={status} aria-labelledby={`shelf-${status}`}>
            <SectionHeading
              id={`shelf-${status}`}
              title={
                <>
                  {vi.status[status]} <span className="tabular ml-1.5 font-sans text-small text-ink-muted">{items.length}</span>
                </>
              }
              action={
                label && (
                  <span className="text-ink-muted" aria-hidden>
                    <span className="font-display text-ink">{label.book.title}</span> · {vi.library.pageOf(label.current_page, label.book.page_count)}
                  </span>
                )
              }
            />
            <Shelf className="w-fit max-w-full min-w-[320px]" contentClassName="no-scrollbar min-h-[240px] gap-[3px] overflow-x-auto pt-10 pr-3 sm:pr-4">
              <ul className="flex items-end gap-[3px]">
                {items.map((entry) => (
                  <li
                    key={entry.id}
                    className="relative"
                    onMouseEnter={() => setHovered((h) => ({ ...h, [status]: entry }))}
                    onFocus={() => setHovered((h) => ({ ...h, [status]: entry }))}
                  >
                    <SpineLink
                      book={entry.book}
                      to={`/app/library/${entry.id}`}
                      label={bookLabel(entry)}
                      progress={entry.status === 'READING' ? entry.progress_percent : null}
                      onClick={(e) => onClick(e, entry)}
                    />
                  </li>
                ))}
              </ul>
              <Bookend />
            </Shelf>
          </section>
        )
      })}
      {sheet}
    </div>
  )
}
