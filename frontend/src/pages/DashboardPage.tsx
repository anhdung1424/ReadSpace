import { ArrowRight, Check, Compass, Library, NotebookPen, Target, Timer } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { Cover } from '@/components/shared/BookCover'
import { ButtonLink } from '@/components/ui/Button'
import { MetricDisplay, ProgressBar, SectionHeading } from '@/components/ui/Display'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { useMe, useUserTimeZone } from '@/features/auth/api'
import { GoalProgressItem } from '@/features/goals/GoalProgressItem'
import { useDashboard } from '@/features/insights/api'
import { useActiveSession, useElapsedSeconds } from '@/features/reading/api'
import { SessionTimer } from '@/features/reading/SessionTimer'
import { vi } from '@/i18n/vi'
import { bookColor, tintOverPaper } from '@/lib/color'
import { authorNames, cn, formatDate, formatDuration, formatMinutes, formatNumber } from '@/lib/format'
import { useDocumentTitle } from '@/lib/hooks'
import { useCoverBackdrop } from '@/stores/backdrop-store'
import type { ActivityEvent, DashboardSummary, UserBook } from '@/types/api'

function localHour(timeZone: string): number {
  return Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone }).format(new Date()))
}

/** Open session: the book under a reading lamp; the lamp dims while paused. */
function LampHero() {
  const { data: session, dataUpdatedAt } = useActiveSession()
  const elapsed = useElapsedSeconds(session, dataUpdatedAt)
  if (!session) return null
  const book = session.user_book.book
  const paused = session.status === 'PAUSED'
  return (
    <section aria-labelledby="active-heading" className="lamp-room rounded-[var(--radius-panel)] px-6 py-9 sm:px-10 sm:py-10" data-dim={paused}>
      <div className="flex flex-col gap-8 sm:flex-row sm:items-center">
        <Cover book={book} size="md" eager className="w-[112px] shrink-0 sm:w-[132px]" />
        <div className="min-w-0 flex-1">
          <p id="active-heading" className="text-[12px] font-semibold tracking-[0.14em] text-gold uppercase">
            {paused ? vi.reading.paused : vi.dashboard.activeSession}
          </p>
          <h2 className="mt-2 text-[1.75rem] leading-tight sm:text-[2rem]">{book.title}</h2>
          <p className="mt-1 text-small text-paper/70">{authorNames(book.authors)}</p>
          <SessionTimer seconds={elapsed} paused={paused} className="mt-5 text-[52px] sm:text-[64px]" />
        </div>
        <ButtonLink to="/app/reading" variant="inverse" className="self-start sm:self-end" icon={<Timer className="size-4" aria-hidden />}>
          {vi.library.openReadingRoom}
        </ButtonLink>
      </div>
    </section>
  )
}

/** The lead of the page: the book in hand, its progress, and the one obvious next step. */
function ContinueReading({ entry, others }: { entry: UserBook; others: UserBook[] }) {
  const book = entry.book
  const pct = entry.progress_percent
  const tint = tintOverPaper(bookColor(book.cover_color, book.title), 0.26)
  return (
    <section aria-labelledby="current-heading" className="paper overflow-hidden">
      <div className="grid sm:grid-cols-[minmax(0,240px)_1fr]">
        <div className="flex items-center justify-center px-8 pt-9 pb-8 sm:py-10" style={{ backgroundColor: tint }}>
          <Link to={`/app/library/${entry.id}`} tabIndex={-1} aria-hidden className="block w-[124px] transition-transform duration-300 hover:-translate-y-1 sm:w-[148px]">
            <Cover book={book} size="lg" eager />
          </Link>
        </div>
        <div className="flex min-w-0 flex-col justify-center px-6 py-8 sm:px-10 sm:py-10">
          <p id="current-heading" className="eyebrow">
            {vi.dashboard.currentReading}
          </p>
          <h2 className="mt-3 text-[1.875rem] leading-[1.1] sm:text-[2.25rem]">
            <Link to={`/app/library/${entry.id}`} className="hover:text-clay-dark">
              {book.title}
            </Link>
          </h2>
          <p className="mt-1.5 text-ink-muted">{authorNames(book.authors)}</p>
          <div className="mt-6 max-w-md">
            {pct !== null && <ProgressBar value={pct} size="sm" label={`${book.title}: ${pct}%`} />}
            <p className="tabular mt-2.5 text-small text-ink-muted">
              {vi.library.pageOf(entry.current_page, book.page_count)}
              {pct !== null && <span className="font-medium text-ink"> · {pct}%</span>}
            </p>
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <ButtonLink to={`/app/reading?book=${entry.id}`} icon={<Timer className="size-4" aria-hidden />}>
              {vi.library.continueReading}
            </ButtonLink>
            <ButtonLink to={`/app/journal/new?book=${entry.id}`} variant="tertiary" icon={<NotebookPen className="size-4" aria-hidden />}>
              {vi.dashboard.writeNote}
            </ButtonLink>
          </div>
        </div>
      </div>
      {others.length > 0 && <AlsoReading books={others} />}
    </section>
  )
}

function AlsoReading({ books }: { books: UserBook[] }) {
  return (
    <div className="border-t border-line px-6 py-6 sm:px-10">
      <h3 id="also-reading" className="mb-4 font-sans text-caption font-semibold tracking-[0.12em] text-ink-muted uppercase">
        {vi.dashboard.alsoReading}
      </h3>
      <ul aria-labelledby="also-reading" className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {books.map((ub) => (
          <li key={ub.id}>
            <Link to={`/app/library/${ub.id}`} className="group float-row -m-2 flex items-center gap-4 p-2">
              <Cover book={ub.book} size="xs" className="w-10 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium group-hover:text-clay-dark">{ub.book.title}</span>
                <span className="block truncate text-caption text-ink-muted">
                  {authorNames(ub.book.authors)}
                  {ub.progress_percent !== null && ` · ${ub.progress_percent}%`}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ledgerLine(event: ActivityEvent): { href: string; subject: string; detail: string | null } {
  if (event.type === 'journal_entry') {
    return { href: `/app/journal/${event.entry_id}`, subject: event.title || event.book?.title || vi.journal.untitled, detail: null }
  }
  const detail =
    event.type === 'session_completed'
      ? [formatDuration(event.seconds), event.pages_read ? `${event.pages_read} ${vi.common.pages}` : null].filter(Boolean).join(' · ')
      : null
  return { href: `/app/library/${event.user_book_id}`, subject: event.book.title, detail }
}

/** Recent activity as a dated log: date column, verb, linked subject. */
function Ledger({ events, timeZone }: { events: ActivityEvent[]; timeZone: string }) {
  return (
    <section aria-labelledby="ledger-heading">
      <SectionHeading id="ledger-heading" title={vi.dashboard.ledger} />
      {events.length === 0 ? (
        <p className="text-ink-muted">{vi.dashboard.noRecent}</p>
      ) : (
        <ol className="divide-y divide-line/80">
          {events.map((e, i) => {
            const { href, subject, detail } = ledgerLine(e)
            return (
              <li key={`${e.type}-${e.at}-${i}`} className="float-row -mx-3 grid grid-cols-[3.75rem_minmax(0,1fr)] items-baseline gap-4 px-3 py-3 sm:grid-cols-[4.5rem_minmax(0,1fr)]">
                <time dateTime={e.at} className="tabular text-caption text-ink-muted">
                  {formatDate(e.at, timeZone, { day: 'numeric', month: 'short', year: undefined })}
                </time>
                <p className="min-w-0 text-[15px] leading-6">
                  <span className="text-ink-muted">{vi.dashboard.events[e.type]} </span>
                  <Link to={href} className="font-medium hover:text-clay-dark">
                    {subject}
                  </Link>
                  {detail && <span className="text-ink-muted"> · {detail}</span>}
                </p>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

/** The reader's own latest quote and note: reflection next to the numbers. */
function FromNotebook({ data, timeZone }: { data: DashboardSummary; timeZone: string }) {
  const { latest_quote: quote, latest_entry: entry } = data
  if (!quote && !entry) return null
  return (
    <section aria-labelledby="keepsakes-heading">
      <SectionHeading
        id="keepsakes-heading"
        title={vi.dashboard.fromNotebook}
        action={
          <Link to="/app/journal" className="link">
            {vi.nav.journal}
          </Link>
        }
      />
      <div className="grid gap-10 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {quote && (
          <figure>
            <p className="eyebrow mb-4 text-ink-muted">{vi.dashboard.latestQuote}</p>
            <blockquote className="border-l-2 border-clay pl-5 font-display text-[1.375rem] leading-[1.45] text-ink italic sm:text-[1.5rem]">
              {quote.content}
            </blockquote>
            <figcaption className="mt-4 pl-5 text-small text-ink-muted">
              <Link to={`/app/library/${quote.user_book_id}`} className="font-medium text-ink hover:text-clay-dark">
                {quote.book.title}
              </Link>
              {quote.page_number && ` · tr. ${quote.page_number}`}
            </figcaption>
          </figure>
        )}
        {entry && (
          <div>
            <p className="eyebrow mb-4 text-ink-muted">{vi.dashboard.latestEntryTab}</p>
            <Link to={`/app/journal/${entry.id}`} className="group block border-t border-line pt-4">
              <p className="font-display text-item group-hover:text-clay-dark">{entry.title || vi.journal.untitled}</p>
              <p className="mt-2 line-clamp-4 text-[15px] leading-relaxed text-ink/80">{entry.excerpt}</p>
              <p className="mt-3 text-caption text-ink-muted">
                {formatDate(entry.created_at, timeZone, { day: 'numeric', month: 'short' })}
                {entry.book_title && ` · ${entry.book_title}`}
              </p>
            </Link>
          </div>
        )}
      </div>
    </section>
  )
}

function GoalsColumn({ data }: { data: DashboardSummary }) {
  return (
    <section aria-labelledby="goals-heading">
      <SectionHeading
        id="goals-heading"
        title={vi.dashboard.goals}
        action={
          <Link to="/app/goals" className="link">
            {vi.common.seeAll}
          </Link>
        }
      />
      {data.goals.length === 0 ? (
        <div>
          <p className="text-[15px] text-ink-muted">{vi.dashboard.noGoals}</p>
          <ButtonLink to="/app/goals" variant="secondary" size="sm" className="mt-4" icon={<Target className="size-4" aria-hidden />}>
            {vi.dashboard.setGoal}
          </ButtonLink>
        </div>
      ) : (
        <ul className="flex flex-col gap-7">
          {data.goals.map((g) => (
            <li key={g.id}>
              <GoalProgressItem goal={g} compact />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function MonthColumn({ data, hasHistory }: { data: DashboardSummary; hasHistory: boolean }) {
  return (
    <section aria-labelledby="month-heading">
      <SectionHeading
        id="month-heading"
        title={vi.dashboard.thisMonth}
        action={
          hasHistory && (
            <Link to="/app/insights" className="link inline-flex items-center gap-1">
              {vi.nav.insights} <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          )
        }
      />
      {hasHistory ? (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-7">
          {/* "6 giờ 38 phút" needs the full width; labels say which figures are this month and which are all-time. */}
          <MetricDisplay label={vi.insights.readingTime} value={formatMinutes(data.this_month.reading_minutes)} className="col-span-2" />
          <MetricDisplay label={vi.insights.pagesRead} value={formatNumber(data.this_month.pages_read)} />
          <MetricDisplay label={vi.dashboard.completedThisMonth} value={formatNumber(data.this_month.books_completed)} />
          <MetricDisplay label={vi.dashboard.longestStreak} value={formatNumber(data.streak.longest)} unit="ngày" hint={vi.dashboard.allTime} />
        </dl>
      ) : (
        <p className="text-[15px] text-ink-muted">{vi.insights.emptyBody}</p>
      )}
    </section>
  )
}

/** First-run checklist: shown until the first completed session; each step ticks itself from real data. */
function FirstSteps({ data }: { data: DashboardSummary }) {
  const done = [
    Object.values(data.library_counts).some((n) => n > 0),
    data.totals.sessions > 0,
    data.goals.length > 0,
  ]
  const links = ['/app/discover', '/app/reading', '/app/goals']
  const next = done.indexOf(false)
  const t = vi.dashboard.firstSteps
  return (
    <section aria-labelledby="first-steps">
      <p className="eyebrow">{t.eyebrow}</p>
      <div className="mt-2 flex items-baseline justify-between gap-4">
        <h2 id="first-steps" className="text-section">
          {t.title}
        </h2>
        <span className="tabular text-small text-ink-muted">{t.progress(done.filter(Boolean).length)}</span>
      </div>
      <ol className="mt-6 divide-y divide-line/80 border-y border-line/80">
        {t.steps.map((step, i) => (
          <li key={step.title} className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:gap-6">
            <span
              aria-hidden
              className={cn(
                'inline-flex size-9 shrink-0 items-center justify-center rounded-full font-display text-lg',
                done[i] ? 'bg-success/15 text-success' : i === next ? 'bg-clay text-paper' : 'border border-line-strong/50 text-ink-muted',
              )}
            >
              {done[i] ? <Check className="size-4" /> : i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn('block font-display text-[1.1875rem]', done[i] && 'text-ink-muted line-through decoration-1')}>
                {step.title}
                {done[i] && <span className="sr-only"> — {t.done}</span>}
              </span>
              {!done[i] && <span className="mt-1 block text-[15px] text-ink-muted">{step.body}</span>}
            </span>
            {!done[i] && (
              <ButtonLink to={links[i]} variant={i === next ? 'primary' : 'secondary'} size="sm" className="self-start sm:self-auto">
                {step.cta}
              </ButtonLink>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

function Shortcuts() {
  return (
    <section aria-labelledby="quick-heading">
      <SectionHeading id="quick-heading" title={vi.dashboard.quickActions} />
      <ul className="-mt-2 divide-y divide-line/80">
        {[
          { to: '/app/discover', label: vi.nav.discover, icon: Compass },
          { to: '/app/journal/new', label: vi.journal.newEntry, icon: NotebookPen },
          { to: '/app/library', label: vi.library.title, icon: Library },
        ].map((a) => (
          <li key={a.to}>
            <Link to={a.to} className="group float-row -mx-3 flex h-12 items-center gap-3 px-3 text-[15px] hover:text-clay-dark">
              <a.icon className="size-4 text-ink-muted group-hover:text-clay-dark" aria-hidden />
              <span className="flex-1">{a.label}</span>
              <ArrowRight className="size-4 text-ink-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function DashboardContent({ data }: { data: DashboardSummary }) {
  const tz = useUserTimeZone()
  const { data: activeSession } = useActiveSession()
  const current = data.currently_reading[0]
  useCoverBackdrop(activeSession?.user_book.book ?? current?.book)
  const hasLibrary = Object.values(data.library_counts).some((n) => n > 0)
  const hasHistory = data.totals.sessions > 0 || data.totals.books_completed > 0

  return (
    <div className="flex flex-col gap-16">
      {activeSession ? (
        <LampHero />
      ) : current ? (
        <ContinueReading entry={current} others={data.currently_reading.slice(1)} />
      ) : !hasHistory ? (
        <FirstSteps data={data} />
      ) : hasLibrary ? (
        <EmptyState
          icon={<Library className="size-7" aria-hidden />}
          title={vi.dashboard.nextUp}
          body={vi.dashboard.startFirst}
          action={<ButtonLink to="/app/reading">{vi.library.openReadingRoom}</ButtonLink>}
        />
      ) : (
        <EmptyState
          icon={<Compass className="size-7" aria-hidden />}
          title={vi.dashboard.emptyTitle}
          body={vi.dashboard.emptyBody}
          action={<ButtonLink to="/app/discover">{vi.nav.discover}</ButtonLink>}
        />
      )}

      {/* DOM order = small-screen order (notebook → goals/month → log); xl places the aside in its own column. */}
      <div className="grid grid-cols-1 gap-16 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] xl:grid-rows-[auto_1fr] xl:gap-x-20">
        {(data.latest_quote || data.latest_entry) && (
          <div className="min-w-0 xl:col-start-1">
            <FromNotebook data={data} timeZone={tz} />
          </div>
        )}
        <aside className="grid content-start gap-14 md:grid-cols-2 md:gap-12 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:grid-cols-1 xl:gap-14">
          <GoalsColumn data={data} />
          <MonthColumn data={data} hasHistory={hasHistory} />
          <Shortcuts />
        </aside>
        <div className="min-w-0 xl:col-start-1">
          <Ledger events={data.recent_activity} timeZone={tz} />
        </div>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  useDocumentTitle(vi.nav.dashboard)
  const { data: me } = useMe()
  const tz = useUserTimeZone()
  const { data, isPending, isError, error, refetch } = useDashboard()
  const name = me?.display_name.split(' ').slice(-1)[0] ?? ''
  const [nowIso] = useState(() => new Date().toISOString())

  const reading = data?.library_counts.READING ?? 0
  const streak = data?.streak.current ?? 0

  return (
    <div className="workspace-page">
      <header className="mb-10 lg:mb-12">
        <p className="eyebrow first-letter:uppercase">{formatDate(nowIso, tz, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1 className="mt-3 text-[2.375rem] leading-[1.08] tracking-[-0.02em] sm:text-[3.25rem]">
          {vi.dashboard.greeting(localHour(tz))}
          {name && <span className="text-clay italic">, {name}</span>}.
        </h1>
        {data && (reading > 0 || streak > 0) && (
          <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-small text-ink-muted">
            {reading > 0 && <span>{vi.dashboard.readingCount(reading)}</span>}
            {streak > 0 && <span>{vi.dashboard.streakMeta(streak)}</span>}
            {data.library_counts.COMPLETED > 0 && <span>{vi.dashboard.completedCount(data.library_counts.COMPLETED)}</span>}
          </p>
        )}
      </header>
      {isPending ? (
        <div className="flex flex-col gap-16" aria-hidden>
          <Skeleton className="h-72 w-full rounded-[var(--radius-card)]" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : isError ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : (
        <DashboardContent data={data} />
      )}
    </div>
  )
}
