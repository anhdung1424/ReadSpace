import { InfoTip } from '@/components/ui/Display'
import { vi } from '@/i18n/vi'
import { formatCalendarDate, formatMinutes, formatNumber } from '@/lib/format'
import type { InsightPeriod, InsightsOverview } from '@/types/api'

function Figure({ label, value, unit, hint }: { label: React.ReactNode; value: string; unit?: string; hint?: string }) {
  return (
    <div className="border-b border-line py-5 pr-4">
      <dt className="text-caption text-ink-muted">{label}</dt>
      <dd className="mt-1.5 flex items-baseline gap-1.5">
        <span className="tabular font-display text-[2rem] leading-none tracking-[-0.02em]">{value}</span>
        {unit && <span className="text-small text-ink-muted">{unit}</span>}
      </dd>
      {hint && <dd className="mt-1 text-caption text-ink-muted">{hint}</dd>}
    </div>
  )
}

/** The period's reading time set as the headline, with the supporting figures beside it. */
export function StatsHero({ data, period }: { data: InsightsOverview; period: InsightPeriod }) {
  const { totals, streak } = data
  const range = data.start && data.end ? ` · ${formatCalendarDate(data.start)} – ${formatCalendarDate(data.end, { year: 'numeric' })}` : ''
  const avg = totals.active_days > 0 ? Math.round(totals.reading_minutes / totals.active_days) : 0
  return (
    <section aria-labelledby="stats-hero" className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center lg:gap-16">
      <div>
        <h2 id="stats-hero" className="eyebrow">
          {vi.insights.periods[period]}
          {range}
        </h2>
        <p className="tabular mt-5 font-display text-[3.5rem] leading-[0.95] tracking-[-0.035em] sm:text-[4.75rem]">{formatMinutes(totals.reading_minutes)}</p>
        <p className="mt-4 max-w-[40ch] text-lead text-ink-muted">{vi.insights.heroSentence(totals.sessions, totals.active_days)}</p>
      </div>
      <dl className="grid grid-cols-2 border-t border-ink/80">
        <Figure
          label={
            <span className="inline-flex items-center gap-0.5">
              {vi.insights.pagesRead}
              <InfoTip label={vi.insights.pagesRead}>{vi.insights.pagesDefinition}</InfoTip>
            </span>
          }
          value={formatNumber(totals.pages_read)}
        />
        <Figure label={vi.insights.booksCompleted} value={formatNumber(totals.books_completed)} />
        <Figure
          label={
            <span className="inline-flex items-center gap-0.5">
              {vi.insights.streak}
              <InfoTip label={vi.insights.streak}>{vi.insights.streakDefinition}</InfoTip>
            </span>
          }
          value={formatNumber(streak.current)}
          unit="ngày"
          hint={`${vi.insights.longestStreak}: ${streak.longest} ngày`}
        />
        <Figure label={vi.insights.avgPerDay} value={avg ? formatMinutes(avg) : '—'} />
      </dl>
    </section>
  )
}
