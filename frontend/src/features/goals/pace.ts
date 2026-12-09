import { vi } from '@/i18n/vi'
import { formatCalendarDate, formatNumber } from '@/lib/format'
import type { ReadingGoal } from '@/types/api'

function days(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number)
  const [y2, m2, d2] = b.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000)
}

/** Calendar days in the goal window, both ends included. */
export function windowDays(goal: Pick<ReadingGoal, 'start_date' | 'end_date'>): number {
  return Math.max(1, days(goal.start_date, goal.end_date) + 1)
}

/**
 * Where an even pace would be by the start of today, as a share of the target (0–1).
 * Uses only the window and the server's `days_remaining` (which counts today), so the first
 * day of a window expects nothing yet and nobody is "behind" before they had a chance to read.
 */
export function expectedShare(goal: ReadingGoal): number | null {
  const { progress } = goal
  if (!progress.is_current_window || progress.is_complete) return null
  const total = windowDays(goal)
  const elapsed = Math.min(total, Math.max(0, total - progress.days_remaining))
  return elapsed / total
}

/** Done, or at least where an even pace would be today (the first day counts as on pace). */
export function isOnPace(goal: ReadingGoal): boolean {
  const { progress } = goal
  if (progress.is_complete) return true
  const share = expectedShare(goal)
  return share !== null && progress.target > 0 && progress.current / progress.target >= share
}

/** One calm sentence about where the goal stands. Never scolds. */
export function paceSentence(goal: ReadingGoal): string {
  const { progress, metric } = goal
  const unit = vi.metricUnit[metric]
  if (progress.is_complete) {
    const extra = progress.current - progress.target
    return extra > 0 ? vi.goals.paceDoneExtra(formatNumber(extra), unit) : vi.goals.paceDone
  }
  if (!progress.is_current_window) {
    return progress.days_remaining > 0
      ? vi.goals.paceStarts(formatCalendarDate(goal.start_date))
      : vi.goals.paceEnded(formatNumber(progress.current), formatNumber(progress.target), unit)
  }
  const left = Math.max(0, progress.target - progress.current)
  const daysLeft = Math.max(1, progress.days_remaining)
  const share = expectedShare(goal) ?? 0
  const ahead = progress.target > 0 && progress.current / progress.target >= share && share > 0
  if (metric === 'BOOKS') return vi.goals.paceBooks(formatNumber(left), daysLeft, ahead)
  return vi.goals.paceDaily(formatNumber(left), unit, daysLeft, formatNumber(Math.ceil(left / daysLeft)), ahead)
}
