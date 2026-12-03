import { CheckCircle2 } from 'lucide-react'

import { ProgressBar } from '@/components/ui/Display'
import { vi } from '@/i18n/vi'
import { cn, formatCalendarDate, formatNumber } from '@/lib/format'
import type { ReadingGoal } from '@/types/api'

import { expectedShare, paceSentence } from './pace'

export function goalTitle(goal: ReadingGoal): string {
  return `${formatNumber(goal.target_value)} ${vi.metricUnit[goal.metric]} ${goal.period === 'WEEKLY' ? 'mỗi tuần' : 'mỗi tháng'}`
}

function timeLabel(goal: ReadingGoal): string {
  const { progress } = goal
  return progress.is_current_window
    ? vi.goals.daysLeft(progress.days_remaining)
    : progress.days_remaining === 0
      ? vi.goals.ended
      : vi.goals.startsIn
}

/** Compact row for the dashboard's goal card. */
function CompactGoal({ goal, className }: { goal: ReadingGoal; className?: string }) {
  const { progress } = goal
  return (
    <div className={cn('flex flex-col', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 font-display text-[1.0625rem] leading-snug">{goalTitle(goal)}</p>
        <p className="tabular shrink-0 text-small">
          <span className="font-medium">{formatNumber(progress.current)}</span>
          <span className="text-ink-muted"> / {formatNumber(progress.target)}</span>
        </p>
      </div>
      <ProgressBar
        className="mt-3"
        value={progress.percent}
        size="sm"
        tone={progress.is_complete ? 'olive' : 'clay'}
        label={`${goalTitle(goal)}: ${progress.current} / ${progress.target}`}
      />
      <div className="mt-2 flex items-center justify-between gap-3 text-caption text-ink-muted">
        <span>{timeLabel(goal)}</span>
        {progress.is_complete && (
          <span className="inline-flex items-center gap-1 font-medium text-success">
            <CheckCircle2 className="size-3.5" aria-hidden /> {vi.goals.completed}
          </span>
        )}
      </div>
    </div>
  )
}

/**
 * A goal with its figure set large, a bar in the goal's colour and a tick where an even pace
 * would be by today, plus one calm sentence about what is left.
 */
export function GoalProgressItem({
  goal,
  compact,
  color,
  className,
}: {
  goal: ReadingGoal
  compact?: boolean
  /** The goal's ring colour on the Goals page; neutral when omitted. */
  color?: string
  className?: string
}) {
  if (compact) return <CompactGoal goal={goal} className={className} />
  const { progress } = goal
  const unit = vi.metricUnit[goal.metric]
  const share = expectedShare(goal)
  const window = `${formatCalendarDate(goal.start_date)} – ${formatCalendarDate(goal.end_date, { year: 'numeric' })}`
  const tickAt = share ? Math.min(96, Math.max(4, share * 100)) : null

  return (
    <div className={cn('flex flex-col', className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <p className="min-w-0 font-display text-[1.375rem] leading-snug tracking-[-0.01em]">{goalTitle(goal)}</p>
        <p className="tabular shrink-0 font-display leading-none">
          <span className="text-[2.25rem] tracking-[-0.03em]">{formatNumber(progress.current)}</span>
          <span className="font-sans text-[15px] text-ink-muted">
            {' '}
            / {formatNumber(progress.target)} {unit}
          </span>
        </p>
      </div>

      <div className="relative mt-4">
        <ProgressBar
          value={progress.percent}
          size="lg"
          color={color ?? 'var(--color-line-strong)'}
          label={`${goalTitle(goal)}: ${progress.current} / ${progress.target}`}
        />
        {tickAt !== null && share !== null && (
          <>
            <span aria-hidden className="absolute -top-1.5 h-[22px] w-0.5 -translate-x-1/2 rounded-full bg-ink/70" style={{ left: `${tickAt}%` }} />
            <span aria-hidden className="absolute top-5 -translate-x-1/2 text-[11px] tracking-wide text-ink-muted" style={{ left: `${tickAt}%` }}>
              {vi.goals.paceMarker}
            </span>
            <span className="sr-only">{vi.goals.paceMarkerSr(formatNumber(Math.round(share * progress.target)), unit)}</span>
          </>
        )}
      </div>

      <div className={cn('flex flex-wrap', tickAt !== null ? 'mt-9' : 'mt-4', 'items-baseline justify-between gap-x-6 gap-y-1')}>
        <p className={cn('inline-flex items-center gap-1.5 text-[15px]', progress.is_complete ? 'font-medium text-success' : 'text-ink')}>
          {progress.is_complete && <CheckCircle2 className="size-4" aria-hidden />}
          {paceSentence(goal)}
        </p>
        <p className="tabular text-caption text-ink-muted">
          {window} · {timeLabel(goal)}
        </p>
      </div>
    </div>
  )
}
