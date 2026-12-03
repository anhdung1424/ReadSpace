import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '@/services/api-client'
import type { GoalMetric, GoalPeriod, ReadingGoal } from '@/types/api'

export const goalKeys = {
  all: ['goals'] as const,
  list: ['goals', 'list'] as const,
}

export function useGoals() {
  return useQuery({
    queryKey: goalKeys.list,
    queryFn: ({ signal }) => api.get<ReadingGoal[]>('/goals/', undefined, signal),
  })
}

export interface GoalInput {
  metric: GoalMetric
  period: GoalPeriod
  target_value: number
  start_date: string
  end_date: string
}

function useGoalInvalidation() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: goalKeys.all })
    void qc.invalidateQueries({ queryKey: ['dashboard'] })
  }
}

export function useCreateGoal() {
  const onSettled = useGoalInvalidation()
  return useMutation({ mutationFn: (input: GoalInput) => api.post<ReadingGoal>('/goals/', input), onSettled })
}

export function useUpdateGoal() {
  const onSettled = useGoalInvalidation()
  return useMutation({
    mutationFn: ({ id, ...input }: { id: number } & Partial<GoalInput & { is_archived: boolean }>) =>
      api.patch<ReadingGoal>(`/goals/${id}/`, input),
    onSettled,
  })
}

export function useDeleteGoal() {
  const onSettled = useGoalInvalidation()
  return useMutation({ mutationFn: (id: number) => api.delete(`/goals/${id}/`), onSettled })
}

// --- Calendar helpers (date-only, in the reader's timezone) ---------------

/** Today's calendar date in a timezone, as YYYY-MM-DD. */
export function todayIn(timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

function parse(d: string): Date {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, day))
}

function iso(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function periodWindow(period: GoalPeriod, reference: string, offset = 0): { start: string; end: string } {
  const ref = parse(reference)
  if (period === 'WEEKLY') {
    const weekday = (ref.getUTCDay() + 6) % 7 // Monday = 0
    const start = new Date(ref)
    start.setUTCDate(ref.getUTCDate() - weekday + offset * 7)
    const end = new Date(start)
    end.setUTCDate(start.getUTCDate() + 6)
    return { start: iso(start), end: iso(end) }
  }
  const start = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() + offset, 1))
  const end = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() + offset + 1, 0))
  return { start: iso(start), end: iso(end) }
}
