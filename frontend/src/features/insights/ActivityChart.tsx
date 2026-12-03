import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { vi } from '@/i18n/vi'
import { formatCalendarDate, formatMinutes } from '@/lib/format'
import type { ActivitySeries } from '@/types/api'

type Point = ActivitySeries['points'][number]

function label(point: Point, granularity: ActivitySeries['granularity'], long = false) {
  if (granularity === 'month') return formatCalendarDate(point.date, { month: long ? 'long' : 'short' })
  return formatCalendarDate(point.date, long ? { weekday: 'long', day: 'numeric', month: 'numeric' } : { day: 'numeric', month: 'numeric' })
}

interface ChartTooltipProps {
  active?: boolean
  payload?: ReadonlyArray<{ payload?: unknown }>
  granularity: ActivitySeries['granularity']
}

function ChartTooltip({ active, payload, granularity }: ChartTooltipProps) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload as Point
  return (
    <div className="rounded-[var(--radius-control)] bg-ink px-3 py-2 text-[13px] text-paper shadow-lg">
      <p className="font-medium first-letter:uppercase">{label(point, granularity, true)}</p>
      <p className="tabular">{formatMinutes(point.minutes)}</p>
      {point.pages > 0 && (
        <p className="tabular text-paper/75">
          {point.pages} {vi.common.pages}
        </p>
      )}
      <p className="tabular text-paper/75">
        {point.sessions} {vi.insights.sessions.toLowerCase()}
      </p>
    </div>
  )
}

/**
 * With only a few reading days in a long range, a bar chart is mostly empty axis. The same data
 * is then listed day by day, each with a bar on a common scale.
 */
function ActiveDays({ points, granularity }: { points: (Point & { label: string })[]; granularity: ActivitySeries['granularity'] }) {
  const days = points.filter((p) => p.minutes > 0)
  const max = Math.max(...days.map((p) => p.minutes), 1)
  return (
    <ol className="mt-6 max-w-[52rem] divide-y divide-line/70 border-y border-line/70">
      {days.map((p) => (
        <li key={p.date} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto] items-center gap-5 py-3.5">
          <span className="text-[15px] first-letter:uppercase">{label(p, granularity, true)}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-surface-muted" aria-hidden>
            <span className="block h-full rounded-full bg-clay" style={{ width: `${(p.minutes / max) * 100}%` }} />
          </span>
          <span className="tabular text-small text-ink-muted">
            <span className="font-medium text-ink">{formatMinutes(p.minutes)}</span>
            {p.pages > 0 && ` · ${p.pages} ${vi.common.pages}`}
          </span>
        </li>
      ))}
    </ol>
  )
}

/** Single-series bar chart (minutes read). One hue; the heading names the series, so no legend. */
export function ActivityChart({ series }: { series: ActivitySeries }) {
  const [showTable, setShowTable] = useState(false)
  const data = series.points.map((p) => ({
    ...p,
    label: label(p, series.granularity),
  }))
  const total = data.reduce((s, p) => s + p.minutes, 0)
  const activeDays = data.filter((p) => p.minutes > 0).length
  const title = series.granularity === 'month' ? vi.insights.minutesPerMonth : vi.insights.minutesPerDay
  const dense = data.length > 14
  const sparse = series.granularity === 'day' && data.length > 7 && activeDays < 5

  return (
    <figure>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-3">
        <span>
          <span className="block font-display text-section">{title}</span>
          <span className="mt-1 block text-small text-ink-muted">
            {vi.insights.chartSummary(total, activeDays, series.granularity === 'month')}
            {sparse && ` ${vi.insights.sparseNote(activeDays)}`}
          </span>
        </span>
        {!sparse && (
          <button type="button" className="link text-sm" onClick={() => setShowTable((s) => !s)} aria-expanded={showTable}>
            {showTable ? 'Xem biểu đồ' : 'Xem dạng bảng'}
          </button>
        )}
      </figcaption>

      {sparse ? (
        <ActiveDays points={data} granularity={series.granularity} />
      ) : showTable ? (
        <div className="mt-5 max-h-80 overflow-y-auto">
          <table className="w-full text-left text-[14px]">
            <thead className="sticky top-0 bg-paper text-[13px] text-ink-muted">
              <tr>
                <th scope="col" className="py-2 font-normal">
                  Ngày
                </th>
                <th scope="col" className="py-2 text-right font-normal">
                  {vi.common.minutes}
                </th>
                <th scope="col" className="py-2 text-right font-normal">
                  {vi.common.pages}
                </th>
                <th scope="col" className="py-2 text-right font-normal">
                  {vi.insights.sessions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {data.map((p) => (
                <tr key={p.date}>
                  <td className="py-2 first-letter:uppercase">{label(p, series.granularity, true)}</td>
                  <td className="tabular py-2 text-right">{p.minutes}</td>
                  <td className="tabular py-2 text-right">{p.pages}</td>
                  <td className="tabular py-2 text-right">{p.sessions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={activeDays < 3 ? 'mt-6 h-48' : 'mt-6 h-64'} aria-hidden>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -6 }} barCategoryGap={dense ? 2 : '28%'}>
              <CartesianGrid vertical={false} stroke="var(--color-line)" strokeDasharray="0" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={{ stroke: 'var(--color-line-strong)' }}
                tick={{ fill: 'var(--color-ink-muted)', fontSize: 12 }}
                interval={dense ? 'preserveStartEnd' : 0}
                minTickGap={8}
              />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'var(--color-ink-muted)', fontSize: 12 }} width={52} />
              <Tooltip
                cursor={{ fill: 'var(--color-surface-muted)', opacity: 0.7 }}
                content={(props) => <ChartTooltip active={props.active} payload={props.payload} granularity={series.granularity} />}
              />
              <Bar dataKey="minutes" fill="var(--color-clay)" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </figure>
  )
}
