import { motion } from 'motion/react'

import { cn, formatClock, formatDuration } from '@/lib/format'

/**
 * Large session clock. Uses role="timer" without live announcements so screen
 * readers aren't interrupted every second; the accessible label states the
 * elapsed time in words.
 */
export function SessionTimer({ seconds, paused, className }: { seconds: number; paused?: boolean; className?: string }) {
  return (
    <motion.p
      role="timer"
      aria-live="off"
      aria-label={formatDuration(seconds)}
      animate={{ opacity: paused ? 0.55 : 1 }}
      transition={{ duration: 0.25 }}
      className={cn('tabular font-display leading-none tracking-tight', className)}
    >
      {formatClock(seconds)}
    </motion.p>
  )
}
