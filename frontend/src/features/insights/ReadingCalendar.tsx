import { useLayoutEffect, useMemo, useRef } from 'react'

import { vi } from '@/i18n/vi'
import { formatCalendarDate, formatMinutes } from '@/lib/format'
import type { ReadingCalendar as Calendar } from '@/types/api'

const LEVELS = [0, 1, 15, 30, 60] // minute thresholds for levels 0..4
// One hue, light -> dark (sequential); level 0 is the empty paper tone.
const FILL = [
  'var(--color-surface-muted)',
  'color-mix(in srgb, var(--color-clay) 30%, var(--color-surface))',
  'color-mix(in srgb, var(--color-clay) 52%, var(--color-surface))',
  'color-mix(in srgb, var(--color-clay) 76%, var(--color-surface))',
  'var(--color-clay-dark)',
]

function level(minutes: number) {
  let l = 0
  LEVELS.forEach((t, i) => {
    if (minutes >= t && t > 0) l = i
  })
  return l
}

function parse(d: string) {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, day))
}

const iso = (d: Date) => d.toISOString().slice(0, 10)

/** GitHub-style reading calendar for the last 52 weeks (Monday-first rows), from real sessions only. */
export function ReadingCalendar({ data }: { data: Calendar }) {
  const { weeks, months, activeDays, best, totalMinutes } = useMemo(() => {
    const byDate = new Map(data.days.map((d) => [d.date, d]))
    const end = parse(data.end)
    const start = parse(data.start)
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7)) // back to Monday
    const weeks: { date: string; minutes: number; inRange: boolean }[][] = []
    const months: { index: number; label: string }[] = []
    for (let cursor = new Date(start); cursor <= end; ) {
      const week = []
      for (let d = 0; d < 7; d++) {
        const key = iso(cursor)
        week.push({ date: key, minutes: byDate.get(key)?.minutes ?? 0, inRange: key >= data.start && key <= data.end })
        cursor.setUTCDate(cursor.getUTCDate() + 1)
      }
      if (week[0].date.slice(8) <= '07') months.push({ index: weeks.length, label: formatCalendarDate(week[0].date, { day: undefined, month: 'short' }) })
      weeks.push(week)
    }
    const best = data.days.reduce<{ date: string; minutes: number } | null>((b, d) => (!b || d.minutes > b.minutes ? d : b), null)
    return { weeks, months, activeDays: data.days.length, best, totalMinutes: data.days.reduce((s, d) => s + d.minutes, 0) }
  }, [data])

  // Narrow screens scroll the year sideways: start at the latest weeks, not the oldest.
  const scrollRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [weeks])

  const summary = vi.insights.calendarSummary(activeDays, formatMinutes(totalMinutes), best ? formatCalendarDate(best.date, { day: 'numeric', month: 'numeric', year: 'numeric' }) : null)

  return (
    <figure>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-3">
        <span>
          <span className="block font-display text-section">{vi.insights.calendarTitle}</span>
          <span className="mt-1 block text-small text-ink-muted">{summary}</span>
        </span>
        {activeDays > 0 && (
          <span className="flex items-center gap-1.5 text-[12px] text-ink-muted" aria-hidden>
            {vi.insights.less}
            {FILL.map((f) => (
              <span key={f} className="size-3 rounded-[3px]" style={{ background: f }} />
            ))}
            {vi.insights.more}
          </span>
        )}
      </figcaption>
      {/* An empty year is just a wall of blank squares: the summary line says it all. */}
      {activeDays > 0 && (
      <div ref={scrollRef} className="no-scrollbar mt-6 overflow-x-auto pb-1">
        {/* Cells stretch with the column (square, 10–18px), so the year fills the available width. */}
        <div
          role="img"
          aria-label={summary}
          className="grid w-full min-w-[660px] gap-[3px] pr-7" /* room for the last month label, which overflows its column */
          style={{ gridTemplateColumns: `26px repeat(${weeks.length}, minmax(10px, 18px))`, justifyContent: 'space-between' }}
        >
          <span />
          {weeks.map((_, i) => {
            const m = months.find((x) => x.index === i)
            return (
              <span key={i} className="h-4 overflow-visible text-[10px] whitespace-nowrap text-ink-muted">
                {m?.label ?? ''}
              </span>
            )
          })}
          {[0, 1, 2, 3, 4, 5, 6].map((row) => (
            <Row key={row} row={row} weeks={weeks} />
          ))}
        </div>
      </div>
      )}
    </figure>
  )
}

const WEEKDAY = ['T2', '', 'T4', '', 'T6', '', 'CN']

function Row({ row, weeks }: { row: number; weeks: { date: string; minutes: number; inRange: boolean }[][] }) {
  return (
    <>
      <span className="self-center text-[10px] leading-3 text-ink-muted">{WEEKDAY[row]}</span>
      {weeks.map((w) => {
        const cell = w[row]
        if (!cell.inRange) return <span key={cell.date} className="aspect-square w-full" />
        return (
          <span
            key={cell.date}
            title={`${formatCalendarDate(cell.date, { day: 'numeric', month: 'numeric' })}: ${cell.minutes ? formatMinutes(cell.minutes) : vi.insights.noReading}`}
            className="aspect-square w-full rounded-[3px]"
            style={{ background: FILL[level(cell.minutes)] }}
          />
        )
      })}
    </>
  )
}
