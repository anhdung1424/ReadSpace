import { motion } from 'motion/react'

import { vi } from '@/i18n/vi'
import type { ReadingGoal } from '@/types/api'

import { goalColor, MAX_RINGS } from './colors'
import { goalTitle } from './GoalProgressItem'
import { isOnPace } from './pace'

/** Concentric progress rings (the chapter's ring motif), outermost = first goal. */
export function GoalRings({ goals, size = 272 }: { goals: ReadingGoal[]; size?: number }) {
  const shown = goals.slice(0, MAX_RINGS)
  const stroke = shown.length > 3 ? 11 : 14
  const gap = shown.length > 3 ? 6 : 8
  const c = size / 2
  const done = goals.filter((g) => g.progress.is_complete).length
  // Mid-period "0/3 achieved" reads as failure; count goals on pace until they are all done.
  const allDone = done === goals.length
  const shownCount = allDone ? done : goals.filter(isOnPace).length
  const label = vi.goals.ringsLabel(shown.map((g) => `${goalTitle(g)} ${g.progress.percent}%`).join('; '))

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={label} className="-rotate-90">
        {shown.map((g, i) => {
          const r = c - stroke / 2 - i * (stroke + gap)
          const pct = Math.max(0, Math.min(100, g.progress.percent)) / 100
          return (
            <g key={g.id}>
              <circle cx={c} cy={c} r={r} fill="none" stroke="var(--color-surface-muted)" strokeWidth={stroke} />
              {pct > 0 && (
                <motion.circle
                  cx={c}
                  cy={c}
                  r={r}
                  fill="none"
                  stroke={goalColor(i)}
                  strokeWidth={stroke}
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: pct }}
                  transition={{ duration: 1.1, delay: 0.15 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
                />
              )}
            </g>
          )
        })}
      </svg>
      <div aria-hidden className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="tabular font-display text-[2.5rem] leading-none tracking-[-0.03em]">
          {shownCount}
          <span className="text-[1.25rem] text-ink-muted">/{goals.length}</span>
        </span>
        <span className="mt-1.5 text-[12px] font-semibold tracking-[0.14em] text-ink-muted uppercase">
          {allDone ? vi.goals.doneThisPeriod : vi.goals.onPaceThisPeriod}
        </span>
      </div>
    </div>
  )
}
