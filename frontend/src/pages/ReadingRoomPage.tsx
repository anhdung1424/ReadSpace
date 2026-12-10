import { BookCheck, Maximize2, Minimize2, NotebookPen, Pause, Play, Quote as QuoteIcon, Square, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { Cover } from '@/components/shared/BookCover'
import { Book3D } from '@/components/shared/Tactile'
import { Button, ButtonLink } from '@/components/ui/Button'
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog'
import { PageHeader, ProgressBar, SectionHeading } from '@/components/ui/Display'
import { EmptyState, ErrorState, InlineAlert, Skeleton } from '@/components/ui/Feedback'
import { TextField } from '@/components/ui/Field'
import { useUserTimeZone } from '@/features/auth/api'
import { QuoteFormDialog } from '@/features/journal/components'
import { useLibrary, useUpdateUserBook } from '@/features/library/api'
import {
  useActiveSession,
  useCancelSession,
  useElapsedSeconds,
  useFinishSession,
  usePauseSession,
  useResumeSession,
  useStartSession,
} from '@/features/reading/api'
import { SessionTimer } from '@/features/reading/SessionTimer'
import { vi } from '@/i18n/vi'
import { bookColor, tintOverPaper } from '@/lib/color'
import { authorNames, cn, formatDateTime, formatDuration, formatNumber } from '@/lib/format'
import { useDocumentTitle, useMediaQuery } from '@/lib/hooks'
import { ApiError } from '@/services/api-client'
import { toast } from '@/stores/toast-store'
import type { ReadingSession } from '@/types/api'

// --- Idle: choose a book ----------------------------------------------------

function StartPanel({ preselect }: { preselect: number | null }) {
  const { data, isPending, isError, error, refetch } = useLibrary({ ordering: '-updated_at', page_size: 60 })
  const start = useStartSession()
  const candidates = useMemo(
    () =>
      (data?.results ?? [])
        .filter((ub) => ['READING', 'WANT_TO_READ', 'PAUSED'].includes(ub.status))
        .sort((a, b) => Number(b.status === 'READING') - Number(a.status === 'READING')),
    [data],
  )
  const [selectedId, setSelectedId] = useState<number | null>(preselect)
  const selected = candidates.find((c) => c.id === selectedId) ?? candidates[0]
  // Draft is tied to the selected book; switching books starts from its saved page.
  const selectedKey = selected ? `${selected.id}:${selected.current_page}` : ''
  const [draft, setDraft] = useState<{ key: string; value: string; error?: string } | null>(null)
  const current = draft?.key === selectedKey ? draft : null
  const pageInput = current?.value ?? String(selected?.current_page ?? 0)
  const pageError = current?.error
  const setPageInput = (value: string) => setDraft({ key: selectedKey, value })
  const setPageError = (error?: string) => setDraft({ key: selectedKey, value: pageInput, error })

  if (isPending) return <Skeleton className="h-80 w-full rounded-[var(--radius-panel)]" />
  if (isError) return <ErrorState message={error.message} onRetry={() => void refetch()} />
  if (candidates.length === 0) {
    return (
      <EmptyState
        title={vi.reading.noReadingBooks}
        body={vi.dashboard.emptyBody}
        action={
          <div className="flex gap-3">
            <ButtonLink to="/app/library">{vi.library.title}</ButtonLink>
            <ButtonLink to="/app/discover" variant="secondary">
              {vi.nav.discover}
            </ButtonLink>
          </div>
        }
      />
    )
  }

  const onStart = (e: React.FormEvent) => {
    e.preventDefault()
    if (!selected) return
    const n = Number(pageInput)
    const max = selected.book.page_count
    if (!Number.isInteger(n) || n < 0) return setPageError('Số trang phải là số nguyên không âm.')
    if (max && n > max) return setPageError(`Số trang không được vượt quá ${max}.`)
    start.mutate(
      { user_book_id: selected.id, pages_start: n },
      {
        onError: (err) => {
          if (err instanceof ApiError && err.fieldError('pages_start')) setPageError(err.fieldError('pages_start'))
        },
      },
    )
  }

  const tint = selected ? tintOverPaper(bookColor(selected.book.cover_color, selected.book.title), 0.26) : undefined

  return (
    <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16">
      {selected && (
        <form onSubmit={onStart} noValidate className="paper flex flex-col overflow-hidden lg:col-start-2 lg:row-start-1 lg:self-start">
          <div className="flex justify-center px-8 pt-10 pb-8" style={{ backgroundColor: tint }}>
            <Cover book={selected.book} size="lg" eager className="w-[120px] sm:w-[140px]" />
          </div>
          <div className="flex flex-col px-6 pt-7 pb-8 sm:px-9">
            <p className="eyebrow">{vi.reading.startTab}</p>
            <h2 className="mt-2.5 text-[1.75rem] leading-tight sm:text-[2rem]">{selected.book.title}</h2>
            <p className="mt-1 text-ink-muted">{authorNames(selected.book.authors)}</p>
            {selected.progress_percent !== null && (
              <ProgressBar value={selected.progress_percent} size="sm" className="mt-5 max-w-xs" label={`${vi.library.progress} ${selected.progress_percent}%`} />
            )}
            <p className="tabular mt-2 text-small text-ink-muted">
              {vi.library.pageOf(selected.current_page, selected.book.page_count)}
              {selected.progress_percent !== null && ` · ${selected.progress_percent}%`}
            </p>
            <div className="mt-7 flex flex-wrap items-end gap-4 border-t border-line pt-7">
              <TextField
                label={vi.reading.startingPage}
                type="number"
                inputMode="numeric"
                min={0}
                max={selected.book.page_count ?? undefined}
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                error={pageError}
                containerClassName="w-40"
              />
              <Button type="submit" size="lg" loading={start.isPending} icon={<Play className="size-4" aria-hidden />}>
                {vi.reading.start}
              </Button>
            </div>
            {selected.status !== 'READING' && <p className="mt-4 text-small text-ink-muted">{vi.reading.willMoveToReading}</p>}
            <p className="mt-5 text-caption text-ink-muted">{vi.reading.serverTimed}</p>
          </div>
        </form>
      )}

      <section aria-labelledby="choose-heading" className="min-w-0 lg:col-start-1 lg:row-start-1">
        <SectionHeading id="choose-heading" title={vi.reading.chooseBook} className="mb-2" />
        <p className="mb-4 text-small text-ink-muted">{vi.reading.chooseHint}</p>
        <ul className="flex flex-col">
          {candidates.map((ub) => {
            const active = ub.id === selected?.id
            return (
              <li key={ub.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedId(ub.id)}
                  className={cn(
                    'float-row relative grid w-full grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-4 border-b border-line/80 py-3 pr-2 pl-4 text-left transition-colors',
                    'before:absolute before:top-3 before:bottom-3 before:left-0 before:w-[3px] before:rounded-r-full',
                    active ? 'bg-surface before:bg-clay' : 'hover:bg-surface/60',
                  )}
                >
                  <Cover book={ub.book} size="xs" className="w-11" />
                  <span className="min-w-0">
                    <span className={cn('block truncate font-display text-[1.0625rem]', active && 'text-clay-dark')}>{ub.book.title}</span>
                    <span className="block truncate text-caption text-ink-muted">{authorNames(ub.book.authors)}</span>
                  </span>
                  <span className="tabular shrink-0 text-right text-caption text-ink-muted">
                    {ub.status === 'READING' && ub.progress_percent !== null ? `${ub.progress_percent}%` : vi.status[ub.status]}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

// --- Active / paused --------------------------------------------------------

interface FinishDialogProps {
  session: ReadingSession
  open: boolean
  onClose: () => void
  onFinished: (s: ReadingSession) => void
}

function FinishDialog(props: FinishDialogProps) {
  return props.open ? <FinishDialogBody {...props} /> : null
}

function FinishDialogBody({ session, open, onClose, onFinished }: FinishDialogProps) {
  const finish = useFinishSession()
  const [value, setValue] = useState(String(Math.max(session.user_book.current_page, session.pages_start)))
  const [error, setError] = useState<string>()
  const max = session.user_book.book.page_count

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    let pagesEnd: number | null = null
    if (value.trim() !== '') {
      const n = Number(value)
      if (!Number.isInteger(n) || n < 0) return setError('Số trang phải là số nguyên không âm.')
      if (n < session.pages_start) return setError(`Trang kết thúc không được nhỏ hơn trang bắt đầu (${session.pages_start}).`)
      if (max && n > max) return setError(`Số trang không được vượt quá ${max}.`)
      pagesEnd = n
    }
    finish.mutate(
      { id: session.id, pages_end: pagesEnd },
      {
        onSuccess: onFinished,
        onError: (err) => {
          if (err instanceof ApiError && err.fieldError('pages_end')) setError(err.fieldError('pages_end'))
        },
      },
    )
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={vi.reading.finish}
      description={session.user_book.book.title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {vi.reading.keepReading}
          </Button>
          <Button type="submit" form="finish-form" loading={finish.isPending}>
            {vi.reading.confirmFinish}
          </Button>
        </>
      }
    >
      <form id="finish-form" onSubmit={submit} noValidate>
        <TextField
          label={vi.reading.endingPage}
          type="number"
          inputMode="numeric"
          min={session.pages_start}
          max={max ?? undefined}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          error={error}
          hint={`${vi.reading.endingPageHint} ${max ? `(${session.pages_start}–${max})` : ''}`}
          autoFocus
        />
      </form>
    </Dialog>
  )
}

function ActivePanel({ session, syncedAt, onFinished }: { session: ReadingSession; syncedAt: number; onFinished: (s: ReadingSession) => void }) {
  const elapsed = useElapsedSeconds(session, syncedAt)
  const pause = usePauseSession()
  const resume = useResumeSession()
  const cancel = useCancelSession()
  const [finishOpen, setFinishOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const paused = session.status === 'PAUSED'
  const book = session.user_book.book
  const focus = useFocusMode()
  // Phones: a smaller book keeps pause/finish/cancel above the bottom nav on first view.
  const compact = useMediaQuery('(max-width: 639px)')
  const startPct = book.page_count ? Math.min(100, Math.round((session.pages_start * 100) / book.page_count)) : null

  return (
    <section
      ref={focus.ref}
      aria-label={vi.reading.title}
      data-dim={paused}
      className="lamp-room relative rounded-[var(--radius-panel)] px-6 pt-10 pb-10 sm:px-12 sm:pt-16"
    >
      {focus.supported && (
        <button
          type="button"
          onClick={focus.toggle}
          aria-pressed={focus.active}
          className="absolute top-4 right-4 inline-flex h-10 items-center gap-2 rounded-full border border-paper/20 px-4 text-sm text-paper/80 transition-colors hover:bg-white/10 hover:text-paper"
        >
          {focus.active ? <Minimize2 className="size-4" aria-hidden /> : <Maximize2 className="size-4" aria-hidden />}
          <span className="hidden sm:inline">{focus.active ? vi.reading.exitFocus : vi.reading.enterFocus}</span>
          <span className="sr-only sm:hidden">{focus.active ? vi.reading.exitFocus : vi.reading.enterFocus}</span>
        </button>
      )}
      <div className="mx-auto grid max-w-4xl grid-cols-1 items-end gap-7 sm:gap-10 md:grid-cols-[auto_minmax(0,1fr)] md:gap-16">
        <div className="flex flex-col items-center">
          <Book3D book={book} width={compact ? 120 : 170} angle={22} eager />
          <div className={cn('desk-plank -mt-px', compact ? 'w-[160px]' : 'w-[220px]')} aria-hidden />
        </div>
        <div className="text-center md:pb-2 md:text-left">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={session.status}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="inline-flex items-center gap-2 text-sm text-paper/80"
              role="status"
            >
              <span aria-hidden className={cn('size-2 rounded-full', paused ? 'bg-gold' : 'animate-[breathe_2s_ease-in-out_infinite] bg-[#e08a6b]')} />
              {paused ? vi.reading.paused : vi.reading.running}
            </motion.p>
          </AnimatePresence>
          <h2 className="mt-2 text-[26px] leading-tight text-balance sm:text-[32px]">{book.title}</h2>
          <p className="text-paper/70">{authorNames(book.authors)}</p>
          <SessionTimer seconds={elapsed} paused={paused} className="mt-4 text-[60px] sm:mt-6 sm:text-[104px]" />
          <p className="tabular mt-1 text-sm text-paper/60">
            {vi.reading.startingPage.toLowerCase()} {session.pages_start}
            {book.page_count ? ` / ${book.page_count}` : ''}
          </p>
          {startPct !== null && (
            // Page-edge meter: where this session began within the book.
            <div
              role="progressbar"
              aria-label={`${vi.library.progress}: ${startPct}%`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={startPct}
              className="mx-auto mt-3 h-1.5 w-56 overflow-hidden rounded-full bg-white/15 md:mx-0"
            >
              <div className="h-full rounded-full bg-gold/80" style={{ width: `${startPct}%` }} />
            </div>
          )}

          <div className="mt-6 flex flex-wrap justify-center gap-3 sm:mt-8 md:justify-start">
            {paused ? (
              <Button variant="inverse" size="lg" onClick={() => resume.mutate(session.id)} loading={resume.isPending} icon={<Play className="size-4" aria-hidden />}>
                {vi.reading.resume}
              </Button>
            ) : (
              <Button variant="inverse" size="lg" onClick={() => pause.mutate(session.id)} loading={pause.isPending} icon={<Pause className="size-4" aria-hidden />}>
                {vi.reading.pause}
              </Button>
            )}
            <Button
              size="lg"
              className="border border-paper/30 bg-transparent text-paper hover:bg-white/10"
              onClick={() => setFinishOpen(true)}
              icon={<Square className="size-3.5" aria-hidden />}
            >
              {vi.reading.finish}
            </Button>
          </div>
          <button
            type="button"
            onClick={() => setCancelOpen(true)}
            className="mt-5 inline-flex items-center gap-1.5 text-sm text-paper/60 underline-offset-4 hover:text-paper hover:underline"
          >
            <X className="size-3.5" aria-hidden /> {vi.reading.cancel}
          </button>
        </div>
      </div>
      <p className="mx-auto mt-12 max-w-sm text-center font-display text-[17px] text-paper/70 italic">
        {paused ? vi.reading.pausedCopy : vi.reading.focusCopy}
      </p>

      <FinishDialog session={session} open={finishOpen} onClose={() => setFinishOpen(false)} onFinished={onFinished} />
      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title={vi.reading.cancelTitle}
        description={vi.reading.cancelBody}
        confirmLabel={vi.reading.cancel}
        cancelLabel={vi.reading.keepReading}
        destructive
        loading={cancel.isPending}
        onConfirm={() => cancel.mutate(session.id, { onSuccess: () => setCancelOpen(false) })}
      />
    </section>
  )
}

/** Fullscreen focus mode for the session panel (Escape exits, as the browser provides). */
function useFocusMode() {
  const ref = useRef<HTMLElement>(null)
  const [active, setActive] = useState(false)
  const supported = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled)
  useEffect(() => {
    const node = ref.current // captured on mount; ref.current is null by unmount time
    const onChange = () => setActive(document.fullscreenElement === node)
    document.addEventListener('fullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      if (node && document.fullscreenElement === node) void document.exitFullscreen()
    }
  }, [])
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void ref.current?.requestFullscreen()
  }
  return { ref, active, supported, toggle }
}

// --- Finished summary -------------------------------------------------------

function FinishedPanel({ session, onDone }: { session: ReadingSession; onDone: () => void }) {
  const [quoteOpen, setQuoteOpen] = useState(false)
  const book = session.user_book.book
  const update = useUpdateUserBook(session.user_book.id)
  const [completed, setCompleted] = useState(false)
  const reachedEnd = Boolean(book.page_count && session.pages_end === book.page_count)
  const percent = book.page_count && session.pages_end !== null ? Math.round((session.pages_end * 100) / book.page_count) : null
  const tz = useUserTimeZone()

  return (
    <section aria-labelledby="finished-heading" className="mx-auto max-w-2xl">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <div className="paper relative px-6 py-7 sm:px-10 sm:py-9">
          <div className="flex items-baseline justify-between gap-4">
            <p className="eyebrow inline-flex items-center gap-2">
              <BookCheck className="size-4 text-success" aria-hidden />
              {vi.reading.slipLabel} · <span className="text-success">{vi.reading.savedStamp}</span>
            </p>
            <time dateTime={session.ended_at ?? undefined} className="tabular text-[12px] tracking-wider text-ink-muted">
              {session.ended_at ? formatDateTime(session.ended_at, tz) : ''}
            </time>
          </div>
          <h2 id="finished-heading" className="mt-4 font-display text-[1.75rem] leading-tight sm:text-[2.125rem]">
            {vi.reading.finishedTitle}
          </h2>
          <p className="mt-2 truncate text-lead">
            {book.title} <span className="text-ink-muted">· {authorNames(book.authors)}</span>
          </p>
          <dl className="mt-6 border-t border-line pt-4">
            {[
              [vi.reading.duration, formatDuration(session.duration_seconds ?? 0)],
              [vi.reading.pagesRead, `${formatNumber(session.pages_read)} ${vi.common.pages}`],
              [
                vi.reading.progressNow,
                session.pages_end !== null
                  ? `${vi.library.pageOf(session.pages_end, book.page_count)}${percent !== null ? ` · ${percent}%` : ''}`
                  : '—',
              ],
            ].map(([label, value]) => (
              <div key={label} className="flex h-10 items-baseline gap-2 text-[15px]">
                <dt className="shrink-0 text-ink-muted">{label}</dt>
                <span aria-hidden className="mb-1.5 flex-1 border-b border-dotted border-line-strong/60" />
                <dd className="tabular text-right">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        {reachedEnd && !completed && (
          <InlineAlert className="mt-8" tone="success" title={vi.reading.reachedEnd}>
            <Button
              size="sm"
              className="mt-3"
              loading={update.isPending}
              icon={<BookCheck className="size-4" aria-hidden />}
              onClick={() =>
                update.mutate(
                  { status: 'COMPLETED' },
                  {
                    onSuccess: () => {
                      setCompleted(true)
                      toast.success(vi.library.statusUpdated)
                    },
                  },
                )
              }
            >
              {vi.reading.markCompleted}
            </Button>
          </InlineAlert>
        )}

        <div className="mt-10 flex flex-wrap gap-3">
          <ButtonLink to={`/app/journal/new?book=${session.user_book.id}`} icon={<NotebookPen className="size-4" aria-hidden />}>
            {vi.reading.addNote}
          </ButtonLink>
          <Button variant="secondary" onClick={() => setQuoteOpen(true)} icon={<QuoteIcon className="size-4" aria-hidden />}>
            {vi.reading.addQuote}
          </Button>
          <ButtonLink to="/app" variant="tertiary">
            {vi.reading.backToDashboard}
          </ButtonLink>
        </div>
        <button type="button" onClick={onDone} className="link mt-8 text-sm">
          {vi.reading.start}
        </button>
      </motion.div>
      <QuoteFormDialog open={quoteOpen} onClose={() => setQuoteOpen(false)} defaultUserBookId={session.user_book.id} />
    </section>
  )
}

export default function ReadingRoomPage() {
  useDocumentTitle(vi.reading.title)
  const [params] = useSearchParams()
  const preselect = params.get('book') ? Number(params.get('book')) : null
  const { data: session, dataUpdatedAt, isPending, isError, error, refetch } = useActiveSession()
  const [finished, setFinished] = useState<ReadingSession | null>(null)

  return (
    <div className="workspace-page">
      {!session && !finished && <PageHeader title={vi.reading.title} lead={vi.reading.leadIdle} />}
      {isPending ? (
        <Skeleton className="h-96 w-full rounded-[var(--radius-panel)]" />
      ) : isError ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : (
        // Signature transition: the shelf fades and blurs away, the lamp room rises in.
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={session ? 'active' : finished ? 'finished' : 'idle'}
            initial={{ opacity: 0, scale: session ? 0.985 : 1, y: session ? 0 : 8 }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -10, filter: 'blur(6px)' }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          >
            {session ? (
              <ActivePanel session={session} syncedAt={dataUpdatedAt} onFinished={setFinished} />
            ) : finished ? (
              <FinishedPanel session={finished} onDone={() => setFinished(null)} />
            ) : (
              <StartPanel preselect={preselect} />
            )}
          </motion.div>
        </AnimatePresence>
      )}
      {session && (
        <p className="mt-6 text-center text-[13px] text-ink-muted">
          {vi.reading.serverTimed} <Link to="/app/library" className="link">{vi.library.title}</Link>
        </p>
      )}
    </div>
  )
}

