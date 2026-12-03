import { CalendarClock, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'

import { vi } from '@/i18n/vi'
import { formatMinutes } from '@/lib/format'
import type { Highlight } from '@/types/api'

function sentence(h: Highlight): { icon: typeof Sparkles; text: string } {
  switch (h.kind) {
    case 'time_of_day':
      return {
        icon: CalendarClock,
        text: vi.insights.hlTimeOfDay(vi.insights.buckets[h.bucket], h.share),
      }
    case 'week_over_week':
      return {
        icon: h.change >= 0 ? TrendingUp : TrendingDown,
        text: vi.insights.hlWeek(h.change, formatMinutes(h.this_minutes), formatMinutes(h.previous_minutes)),
      }
    case 'top_category':
      return {
        icon: Sparkles,
        text: vi.insights.hlCategory(h.category, formatMinutes(h.minutes)),
      }
  }
}

/** Data-backed observations; the server only returns those with enough evidence. */
export function Highlights({ items }: { items: Highlight[] }) {
  if (items.length === 0) {
    return <p className="text-[15px] text-ink-muted">{vi.insights.hlEmpty}</p>
  }
  return (
    <ul className="grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((h) => {
        const { icon: Icon, text } = sentence(h)
        return (
          <li key={h.kind} className="border-l-2 border-[var(--section-accent)]/60 pl-6">
            <span aria-hidden className="inline-flex size-9 items-center justify-center rounded-full bg-[var(--section-accent)]/10 text-[var(--section-accent)]">
              <Icon className="size-[18px]" />
            </span>
            <p className="mt-4 font-display text-[1.3125rem] leading-[1.45] tracking-[-0.005em]">{text}</p>
          </li>
        )
      })}
    </ul>
  )
}
