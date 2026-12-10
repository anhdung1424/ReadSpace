import { ChartNoAxesColumn } from 'lucide-react'
import { useState } from 'react'

import { ButtonLink } from '@/components/ui/Button'
import { PageHeader, SegmentedControl } from '@/components/ui/Display'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { useUserTimeZone } from '@/features/auth/api'
import { ActivityChart } from '@/features/insights/ActivityChart'
import { CompletedShelf } from '@/features/insights/CompletedShelf'
import { useActivity, useHighlights, useInsightsOverview, useReadingCalendar } from '@/features/insights/api'
import { Highlights } from '@/features/insights/Highlights'
import { ReadingCalendar } from '@/features/insights/ReadingCalendar'
import { StatsHero } from '@/features/insights/StatsHero'
import { vi } from '@/i18n/vi'
import { useDocumentTitle } from '@/lib/hooks'
import type { InsightPeriod } from '@/types/api'

export default function InsightsPage() {
  useDocumentTitle(vi.insights.title)
  const tz = useUserTimeZone()
  const [period, setPeriod] = useState<InsightPeriod>('month')
  const overview = useInsightsOverview(period)
  const activity = useActivity(period === 'all' ? 'year' : period)
  const data = overview.data
  const highlights = useHighlights(period)
  const calendar = useReadingCalendar()

  const noData = data && data.totals.sessions === 0 && data.totals.books_completed === 0 && period === 'all'

  return (
    <div className="workspace-page">
      <PageHeader
        title={vi.insights.title}
        lead={vi.insights.lead}
        actions={
          <SegmentedControl
            label="Khoảng thời gian"
            value={period}
            onChange={setPeriod}
            options={(['week', 'month', 'year', 'all'] as const).map((p) => ({
              value: p,
              label: vi.insights.periods[p],
            }))}
          />
        }
      />

      {overview.isPending ? (
        <div aria-hidden className="grid gap-6 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
          <Skeleton className="h-64 w-full sm:col-span-4" />
        </div>
      ) : overview.isError ? (
        <ErrorState message={overview.error.message} onRetry={() => void overview.refetch()} />
      ) : noData ? (
        <EmptyState
          icon={<ChartNoAxesColumn className="size-7" aria-hidden />}
          title={vi.insights.emptyTitle}
          body={vi.insights.emptyBody}
          action={<ButtonLink to="/app/reading">{vi.library.openReadingRoom}</ButtonLink>}
        />
      ) : (
        data && (
          <div className="flex flex-col gap-16" aria-busy={overview.isFetching}>
            <StatsHero data={data} period={period} />

            <section aria-labelledby="highlights-heading">
              <h2 id="highlights-heading" className="mb-7 text-section">
                {vi.insights.highlightsTitle}
              </h2>
              {highlights.isPending ? <Skeleton className="h-32 w-full" /> : <Highlights items={highlights.data?.highlights ?? []} />}
            </section>

            <section aria-label={vi.insights.calendarTitle}>{calendar.isPending ? <Skeleton className="h-36 w-full" /> : calendar.data && <ReadingCalendar data={calendar.data} />}</section>

            <section aria-label={vi.insights.activity}>
              {activity.isPending ? (
                <Skeleton className="h-72 w-full" />
              ) : activity.isError ? (
                <ErrorState message={activity.error.message} onRetry={() => void activity.refetch()} />
              ) : activity.data.points.every((p) => p.minutes === 0) ? (
                <div>
                  <h2 className="text-section">{vi.insights.activity}</h2>
                  <p className="mt-3 text-[15px] text-ink-muted">{vi.insights.emptyActivity}</p>
                </div>
              ) : (
                <ActivityChart series={activity.data} />
              )}
              {period === 'all' && <p className="mt-3 text-[13px] text-ink-muted">Biểu đồ hiển thị năm nay.</p>}
            </section>

            <CompletedShelf data={data} period={period} timeZone={tz} onShowAllTime={() => setPeriod('all')} />
          </div>
        )
      )}
    </div>
  )
}
