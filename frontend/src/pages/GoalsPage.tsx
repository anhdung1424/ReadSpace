import { Archive, ArchiveRestore, Pencil, Plus, Target, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Button } from '@/components/ui/Button'
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog'
import { InfoTip, PageHeader, SegmentedControl } from '@/components/ui/Display'
import { EmptyState, ErrorState, InlineAlert, Skeleton } from '@/components/ui/Feedback'
import { TextField } from '@/components/ui/Field'
import { ActionMenu, type MenuAction } from '@/components/ui/Menu'
import { useUserTimeZone } from '@/features/auth/api'
import { periodWindow, todayIn, useCreateGoal, useDeleteGoal, useGoals, useUpdateGoal } from '@/features/goals/api'
import { GoalProgressItem, goalTitle } from '@/features/goals/GoalProgressItem'
import { goalColor, MAX_RINGS } from '@/features/goals/colors'
import { GoalRings } from '@/features/goals/GoalRings'
import { isOnPace } from '@/features/goals/pace'
import { vi } from '@/i18n/vi'
import { formatCalendarDate } from '@/lib/format'
import { useDocumentTitle, useMediaQuery } from '@/lib/hooks'
import { ApiError } from '@/services/api-client'
import { toast } from '@/stores/toast-store'
import type { GoalMetric, GoalPeriod, ReadingGoal } from '@/types/api'

const SUGGESTED: Record<GoalMetric, Record<GoalPeriod, number>> = {
  BOOKS: { WEEKLY: 1, MONTHLY: 2 },
  PAGES: { WEEKLY: 150, MONTHLY: 600 },
  MINUTES: { WEEKLY: 120, MONTHLY: 600 },
}

function CreateGoalDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return open ? <CreateGoalDialogBody onClose={onClose} /> : null
}

function CreateGoalDialogBody({ onClose }: { onClose: () => void }) {
  const open = true
  const tz = useUserTimeZone()
  const create = useCreateGoal()
  const [metric, setMetric] = useState<GoalMetric>('MINUTES')
  const [period, setPeriod] = useState<GoalPeriod>('WEEKLY')
  const [offset, setOffset] = useState<'0' | '1'>('0')
  const [target, setTarget] = useState(String(SUGGESTED.MINUTES.WEEKLY))
  const [error, setError] = useState<string>()
  const window = useMemo(() => periodWindow(period, todayIn(tz), Number(offset)), [period, offset, tz])

  const chooseMetric = (m: GoalMetric) => {
    setMetric(m)
    setTarget(String(SUGGESTED[m][period]))
  }
  const choosePeriod = (p: GoalPeriod) => {
    setPeriod(p)
    setTarget(String(SUGGESTED[metric][p]))
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = Number(target)
    if (!Number.isInteger(n) || n <= 0) return setError(vi.goals.targetPositive)
    setError(undefined)
    create.mutate(
      { metric, period, target_value: n, start_date: window.start, end_date: window.end },
      {
        onSuccess: () => {
          toast.success(vi.goals.created)
          onClose()
        },
      },
    )
  }

  const serverError = create.error instanceof ApiError ? create.error.message : null

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={vi.goals.create}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {vi.common.cancel}
          </Button>
          <Button type="submit" form="goal-form" loading={create.isPending}>
            {vi.goals.create}
          </Button>
        </>
      }
    >
      <form id="goal-form" onSubmit={submit} noValidate className="flex flex-col gap-6">
        {serverError && <InlineAlert tone="error">{serverError}</InlineAlert>}
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium" id="metric-label">
            {vi.goals.metric}
          </span>
          <SegmentedControl
            label={vi.goals.metric}
            value={metric}
            onChange={chooseMetric}
            options={(['MINUTES', 'PAGES', 'BOOKS'] as const).map((m) => ({ value: m, label: vi.metric[m] }))}
          />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">{vi.goals.period}</span>
          <SegmentedControl
            label={vi.goals.period}
            value={period}
            onChange={choosePeriod}
            options={(['WEEKLY', 'MONTHLY'] as const).map((p) => ({ value: p, label: vi.period[p] }))}
          />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">{vi.goals.window}</span>
          <SegmentedControl
            label={vi.goals.window}
            value={offset}
            onChange={setOffset}
            options={[
              { value: '0', label: period === 'WEEKLY' ? vi.goals.thisWeek : vi.goals.thisMonth },
              { value: '1', label: period === 'WEEKLY' ? vi.goals.nextWeek : vi.goals.nextMonth },
            ]}
          />
          <p className="tabular text-[13px] text-ink-muted">
            {formatCalendarDate(window.start)} – {formatCalendarDate(window.end, { year: 'numeric' })}
          </p>
        </div>
        <TextField
          label={`${vi.goals.target} (${vi.metricUnit[metric]})`}
          type="number"
          inputMode="numeric"
          min={1}
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          error={error}
          containerClassName="w-48"
        />
      </form>
    </Dialog>
  )
}

function EditTargetDialog({ goal, open, onClose }: { goal: ReadingGoal; open: boolean; onClose: () => void }) {
  return open ? <EditTargetDialogBody goal={goal} onClose={onClose} /> : null
}

function EditTargetDialogBody({ goal, onClose }: { goal: ReadingGoal; onClose: () => void }) {
  const open = true
  const update = useUpdateGoal()
  const [target, setTarget] = useState(String(goal.target_value))
  const [error, setError] = useState<string>()
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = Number(target)
    if (!Number.isInteger(n) || n <= 0) return setError(vi.goals.targetPositive)
    update.mutate({ id: goal.id, target_value: n }, { onSuccess: () => (toast.success(vi.goals.updated), onClose()) })
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={vi.goals.editTarget}
      description={goalTitle(goal)}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {vi.common.cancel}
          </Button>
          <Button type="submit" form={`edit-goal-${goal.id}`} loading={update.isPending}>
            {vi.common.save}
          </Button>
        </>
      }
    >
      <form id={`edit-goal-${goal.id}`} onSubmit={submit} noValidate>
        <TextField
          label={`${vi.goals.target} (${vi.metricUnit[goal.metric]})`}
          type="number"
          min={1}
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          error={error}
          autoFocus
        />
      </form>
    </Dialog>
  )
}

function GoalRow({ goal, color }: { goal: ReadingGoal; color?: string }) {
  const update = useUpdateGoal()
  const del = useDeleteGoal()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const title = goalTitle(goal)
  const actions: MenuAction[] = [
    ...(goal.is_archived
      ? []
      : [{ label: vi.goals.editTarget, icon: <Pencil className="size-4" aria-hidden />, onSelect: () => setEditing(true) }]),
    {
      label: goal.is_archived ? vi.goals.unarchive : vi.goals.archive,
      icon: goal.is_archived ? <ArchiveRestore className="size-4" aria-hidden /> : <Archive className="size-4" aria-hidden />,
      disabled: update.isPending,
      onSelect: () =>
        update.mutate({ id: goal.id, is_archived: !goal.is_archived }, { onSuccess: () => toast.success(vi.goals.updated) }),
    },
    { label: vi.common.delete, icon: <Trash2 className="size-4" aria-hidden />, tone: 'danger', onSelect: () => setDeleting(true) },
  ]
  return (
    <li className="float-row -mx-4 grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 px-4 py-8">
      <div className="min-w-0">
        <p className="mb-2 inline-flex items-center gap-2 text-[12px] font-semibold tracking-[0.14em] text-ink-muted uppercase">
          <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: color ?? 'var(--color-line-strong)' }} />
          {vi.metric[goal.metric]} · {vi.period[goal.period]}
        </p>
        <GoalProgressItem goal={goal} color={color} />
      </div>
      <ActionMenu label={`${vi.goals.actions}: ${title}`} actions={actions} className="-mt-1.5" />
      <EditTargetDialog goal={goal} open={editing} onClose={() => setEditing(false)} />
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title={vi.goals.deleteTitle}
        description={vi.goals.deleteBody}
        confirmLabel={vi.common.delete}
        destructive
        loading={del.isPending}
        onConfirm={() => del.mutate(goal.id, { onSuccess: () => (toast.success(vi.goals.deleted), setDeleting(false)) })}
      />
    </li>
  )
}

function GoalGroup({ title, goals, colored }: { title: string; goals: ReadingGoal[]; colored?: boolean }) {
  if (goals.length === 0) return null
  return (
    <section aria-label={title}>
      <div className="section-rule">
        <h2 className="text-section">{title}</h2>
        <span className="tabular text-small text-ink-muted">{goals.length}</span>
      </div>
      <ul className="divide-y divide-line/80">
        {goals.map((g, i) => (
          <GoalRow key={g.id} goal={g} color={colored && i < MAX_RINGS ? goalColor(i) : undefined} />
        ))}
      </ul>
    </section>
  )
}

/** The current period at a glance: one ring per active goal, a sentence, and a legend that names each ring. */
function GoalsHero({ active }: { active: ReadingGoal[] }) {
  const compact = useMediaQuery('(max-width: 639px)')
  if (active.length === 0) return null
  const done = active.filter((g) => g.progress.is_complete).length
  const onPace = active.filter(isOnPace).length
  const nearest = active
    .filter((g) => !g.progress.is_complete)
    .reduce<ReadingGoal | null>((b, g) => (!b || g.progress.percent > b.progress.percent ? g : b), null)
  return (
    <section
      aria-labelledby="goals-overview"
      className="mb-16 grid grid-cols-1 items-center justify-items-center gap-8 sm:gap-10 md:grid-cols-[auto_minmax(0,1fr)] md:justify-items-stretch lg:mb-20 lg:gap-16"
    >
      <GoalRings goals={active} size={compact ? 200 : 300} />
      <div className="w-full min-w-0">
        <h2 id="goals-overview" className="eyebrow">
          {vi.goals.overview}
        </h2>
        <p className="mt-3 max-w-[28ch] font-display text-[1.875rem] leading-[1.2] tracking-[-0.015em]">
          {vi.goals.heroDone(done, onPace, active.length)}
        </p>
        {nearest && (
          <p className="mt-2 text-lead text-ink-muted">{vi.goals.heroNearest(goalTitle(nearest), nearest.progress.percent)}</p>
        )}
        <ul className="mt-8 max-w-[40rem] divide-y divide-line border-y border-line">
          {active.map((g, i) => (
            <li key={g.id} className="flex items-center gap-4 py-3">
              <span
                aria-hidden
                className="size-3 shrink-0 rounded-full"
                style={{ backgroundColor: i < MAX_RINGS ? goalColor(i) : 'var(--color-line-strong)' }}
              />
              <span className="min-w-0 flex-1 font-display text-[1.0625rem]">{goalTitle(g)}</span>
              <span className="text-caption text-ink-muted">
                {g.progress.is_complete ? vi.goals.completed : vi.goals.daysLeft(g.progress.days_remaining)}
              </span>
              <span className="tabular w-12 text-right font-medium">{g.progress.percent}%</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default function GoalsPage() {
  useDocumentTitle(vi.goals.title)
  const { data, isPending, isError, error, refetch } = useGoals()
  const [creating, setCreating] = useState(false)
  const goals = data ?? []
  // Furthest along first, so the outer (largest) ring carries the most colour.
  const active = goals
    .filter((g) => !g.is_archived && g.progress.is_current_window)
    .sort((a, b) => b.progress.percent - a.progress.percent)
  const upcoming = goals.filter((g) => !g.is_archived && !g.progress.is_current_window && g.progress.days_remaining > 0)
  const past = goals.filter((g) => !g.is_archived && !g.progress.is_current_window && g.progress.days_remaining === 0)
  const archived = goals.filter((g) => g.is_archived)

  return (
    <div className="workspace-page">
      <PageHeader
        title={vi.goals.title}
        lead={vi.goals.lead}
        meta={
          <span className="inline-flex items-center gap-1">
            Cách tính tiến độ <InfoTip label="Cách tính tiến độ">{vi.goals.howCounted}</InfoTip>
          </span>
        }
        actions={
          <Button icon={<Plus className="size-4" aria-hidden />} onClick={() => setCreating(true)}>
            {vi.goals.create}
          </Button>
        }
      />

      {isPending ? (
        <div aria-hidden className="flex flex-col gap-6">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : isError ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : goals.length === 0 ? (
        <EmptyState
          icon={<Target className="size-7" aria-hidden />}
          title={vi.goals.emptyTitle}
          body={vi.goals.emptyBody}
          action={<Button onClick={() => setCreating(true)}>{vi.goals.create}</Button>}
        />
      ) : (
        <>
          <GoalsHero active={active} />
          <div className="flex min-w-0 flex-col gap-16">
            <GoalGroup title={vi.goals.active} goals={active} colored />
            <GoalGroup title={vi.goals.upcoming} goals={upcoming} />
            <GoalGroup title={vi.goals.past} goals={past} />
            <GoalGroup title={vi.goals.archived} goals={archived} />
          </div>
        </>
      )}
      <CreateGoalDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  )
}
