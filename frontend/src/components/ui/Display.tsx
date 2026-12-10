import { Check, ChevronDown, Info, Star } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

import { vi } from '@/i18n/vi'
import { cn, initials } from '@/lib/format'

/**
 * Editorial page header shared by every workspace screen:
 * eyebrow → title → lead, actions aligned to the title's baseline, an optional
 * meta line (counts, dates), and a hairline rule closing the masthead.
 */
export function PageHeader({
  eyebrow,
  title,
  lead,
  actions,
  meta,
  rule = true,
  className,
}: {
  eyebrow?: ReactNode
  title: ReactNode
  lead?: ReactNode
  actions?: ReactNode
  meta?: ReactNode
  rule?: boolean
  className?: string
}) {
  return (
    <header className={cn('mb-10 lg:mb-12', rule && 'border-b border-line pb-7 lg:pb-8', className)}>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[46rem] min-w-0">
          {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
          <h1 className="text-[2.25rem] leading-[1.08] tracking-[-0.02em] sm:text-title">{title}</h1>
          {lead && <p className="mt-3.5 max-w-[60ch] text-lead text-ink-muted">{lead}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>}
      </div>
      {meta && <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-small text-ink-muted">{meta}</div>}
    </header>
  )
}

/** Section heading on a hairline rule, with an optional trailing link/action. */
export function SectionHeading({
  id,
  title,
  eyebrow,
  action,
  as: Tag = 'h2',
  className,
}: {
  id?: string
  title: ReactNode
  eyebrow?: ReactNode
  action?: ReactNode
  as?: 'h2' | 'h3'
  className?: string
}) {
  return (
    <div className={cn('section-rule mb-6', className)}>
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <Tag id={id} className="text-section">
          {title}
        </Tag>
      </div>
      {action && <div className="shrink-0 text-small">{action}</div>}
    </div>
  )
}

export function ProgressBar({
  value,
  label,
  className,
  tone = 'clay',
  size = 'md',
  color,
}: {
  value: number
  label: string
  className?: string
  tone?: 'clay' | 'olive' | 'gold'
  size?: 'sm' | 'md' | 'lg'
  /** Overrides `tone` with an exact colour (e.g. a goal's ring colour). */
  color?: string
}) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn('w-full overflow-hidden rounded-full bg-surface-muted', size === 'sm' ? 'h-1.5' : size === 'lg' ? 'h-2.5' : 'h-2', className)}
    >
      <motion.div
        className={cn('h-full rounded-full', !color && tone === 'clay' && 'bg-clay', !color && tone === 'olive' && 'bg-olive', !color && tone === 'gold' && 'bg-gold')}
        style={color ? { backgroundColor: color } : undefined}
        initial={false}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  )
}

export function MetricDisplay({
  label,
  value,
  unit,
  hint,
  className,
}: {
  label: ReactNode
  value: ReactNode
  unit?: ReactNode
  hint?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <dt className="text-caption text-ink-muted">{label}</dt>
      <dd className="flex items-baseline gap-1.5">
        <span className="tabular font-display text-[2rem] leading-none tracking-[-0.02em] sm:text-[2.375rem]">{value}</span>
        {unit && <span className="text-small text-ink-muted">{unit}</span>}
      </dd>
      {hint && <dd className="text-caption text-ink-muted">{hint}</dd>}
    </div>
  )
}

export function RatingInput({
  value,
  onChange,
  label,
  disabled,
}: {
  value: number | null
  onChange: (value: number | null) => void
  label: string
  disabled?: boolean
}) {
  const [hover, setHover] = useState<number | null>(null)
  const shown = hover ?? value ?? 0
  const name = useId()
  return (
    <fieldset className="flex items-center gap-0.5" disabled={disabled} onMouseLeave={() => setHover(null)}>
      <legend className="sr-only">{label}</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className="cursor-pointer p-0.5" onMouseEnter={() => setHover(n)}>
          <input
            type="radio"
            name={name}
            value={n}
            checked={value === n}
            onChange={() => onChange(n)}
            onClick={() => {
              if (value === n) onChange(null)
            }}
            className="peer sr-only"
          />
          <span className="sr-only">{n} sao</span>
          <Star
            aria-hidden
            className={cn(
              'size-5 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-clay-dark',
              n <= shown ? 'fill-gold text-gold' : 'text-line-strong',
            )}
          />
        </label>
      ))}
    </fieldset>
  )
}

export function RatingStars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} aria-label={`${value}/5 sao`} role="img">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} aria-hidden className={cn('size-3.5', n <= value ? 'fill-gold text-gold' : 'text-line-strong')} />
      ))}
    </span>
  )
}

interface ChipOption<T extends string> {
  value: T
  label: ReactNode
  count?: number
}

const TAB =
  'inline-flex h-11 shrink-0 items-center gap-1.5 border-b-2 text-[15px] whitespace-nowrap transition-colors focus-visible:outline-offset-[-2px]'
const TAB_ON = 'border-[var(--section-accent,var(--color-clay))] font-medium text-ink'
const TAB_OFF = 'border-transparent text-ink-muted hover:border-line-strong/60 hover:text-ink'

function ChipLabel<T extends string>({ opt, active }: { opt: ChipOption<T>; active: boolean }) {
  return (
    <>
      {opt.label}
      {opt.count !== undefined && (
        <span className={cn('tabular text-caption', active ? 'text-[var(--section-accent,var(--color-clay-dark))]' : 'text-ink-muted/80')}>{opt.count}</span>
      )}
    </>
  )
}

const RADIO_STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

/** Radio-group keys (WAI-ARIA): the group is one Tab stop; arrows/Home/End move focus and select. */
function onRadioKeys(e: KeyboardEvent<HTMLElement>) {
  const radios = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role=radio]'))
  const i = radios.indexOf(document.activeElement as HTMLElement)
  if (i < 0) return
  const next =
    e.key in RADIO_STEP ? (i + RADIO_STEP[e.key] + radios.length) % radios.length : e.key === 'Home' ? 0 : e.key === 'End' ? radios.length - 1 : -1
  if (next < 0) return
  e.preventDefault()
  radios[next].focus()
  radios[next].click()
}

/**
 * Single-choice filter rendered as editorial index tabs (text + count, the active one
 * underlined). Always one line ("priority+"): the tabs that fit are shown, the rest move
 * into a "Thêm" menu; when the active option is in the menu, the menu button takes its
 * name and the active underline. Re-measures on resize.
 */
export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: ChipOption<T>[]
  value: T
  onChange: (value: T) => void
  label: string
  className?: string
}) {
  const barRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState(options.length)
  const [open, setOpen] = useState(false)
  const menuId = useId()

  useLayoutEffect(() => {
    const bar = barRef.current
    const measure = measureRef.current
    if (!bar || !measure) return
    const compute = () => {
      const avail = bar.clientWidth
      const items = Array.from(measure.children) as HTMLElement[]
      if (avail === 0 || items.length === 0) return setFit(options.length) // no layout (tests, hidden)
      const gap = parseFloat(getComputedStyle(measure).columnGap) || 0
      const moreWidth = (items[items.length - 1]?.offsetWidth ?? 90) + gap // last child is the "Thêm" probe
      const tabs = items.slice(0, -1)
      const total = tabs.reduce((sum, el, i) => sum + el.offsetWidth + (i ? gap : 0), 0)
      if (total <= avail) return setFit(tabs.length)
      let used = 0
      let n = 0
      for (const el of tabs) {
        const w = el.offsetWidth + (n ? gap : 0)
        if (used + w + moreWidth > avail) break
        used += w
        n++
      }
      setFit(Math.max(1, n))
    }
    compute()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(compute)
    ro.observe(bar)
    return () => ro.disconnect()
  }, [options])

  useEffect(() => {
    if (!open) return
    const onDown = (e: globalThis.PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const visible = options.slice(0, fit)
  const hidden = options.slice(fit)
  const activeHidden = hidden.find((o) => o.value === value)
  const checkedShown = visible.some((o) => o.value === value)
  const choose = (v: T) => {
    onChange(v)
    setOpen(false)
  }

  return (
    <div className={cn('relative border-b border-line', className)}>
      {/* invisible measuring row: natural width of every tab + the menu button.
          Clipped wrapper so its full width never widens the page (horizontal scroll). */}
      <div aria-hidden className="pointer-events-none invisible absolute inset-x-0 top-0 h-0 overflow-hidden">
        <div ref={measureRef} className="absolute top-0 left-0 flex w-max gap-6 sm:gap-7">
          {options.map((opt) => (
            <span key={opt.value} className={cn(TAB, TAB_OFF)}>
              <ChipLabel opt={opt} active={false} />
            </span>
          ))}
          <span className={cn(TAB, TAB_OFF, 'pr-5')}>{vi.nav.more} ▾</span>
        </div>
      </div>

      <div ref={barRef} className="-mb-px flex min-w-0 items-stretch gap-6 sm:gap-7">
        <div role="radiogroup" aria-label={label} onKeyDown={onRadioKeys} className="flex min-w-0 gap-6 sm:gap-7">
          {visible.map((opt, i) => {
            const active = opt.value === value
            // one Tab stop: the checked tab, or the first one when the checked option isn't shown (e.g. in "Thêm")
            const tabbable = checkedShown ? active : i === 0
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={tabbable ? 0 : -1}
                onClick={() => onChange(opt.value)}
                className={cn(TAB, active ? TAB_ON : TAB_OFF)}
              >
                <ChipLabel opt={opt} active={active} />
              </button>
            )
          })}
        </div>
        {hidden.length > 0 && (
          <div ref={menuRef} className="relative">
            <button
              type="button"
              aria-haspopup="true"
              aria-expanded={open}
              aria-controls={menuId}
              onClick={() => setOpen((o) => !o)}
              className={cn(TAB, activeHidden ? TAB_ON : TAB_OFF)}
            >
              {activeHidden ? <ChipLabel opt={activeHidden} active /> : vi.nav.more}
              <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
            </button>
            {open && (
              <div
                id={menuId}
                role="group"
                aria-label={`${label}: ${vi.nav.more.toLowerCase()}`}
                className="absolute top-full right-0 z-30 mt-2 max-h-[26rem] w-72 overflow-y-auto rounded-[var(--radius-card)] border border-line bg-surface p-1.5 shadow-[var(--shadow-lift)]"
              >
                {hidden.map((opt) => {
                  const active = opt.value === value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => choose(opt.value)}
                      className={cn(
                        'flex w-full items-center justify-between gap-3 rounded-[8px] px-3 py-2 text-left text-[15px] transition-colors',
                        active ? 'bg-surface-muted font-medium text-ink' : 'text-ink-muted hover:bg-surface-muted/60 hover:text-ink',
                      )}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <ChipLabel opt={opt} active={active} />
                      </span>
                      {active && <Check className="size-4 text-[var(--section-accent,var(--color-clay))]" aria-hidden />}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onRadioKeys} className="inline-flex rounded-full border border-line-strong/40 bg-surface/80 p-[3px] backdrop-blur-sm">
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(opt.value)}
            className={cn(
              'h-8 rounded-full px-2.5 text-sm whitespace-nowrap transition-colors sm:px-3.5',
              active ? 'bg-ink font-medium text-paper' : 'text-ink-muted hover:text-ink',
            )}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-olive font-medium text-paper text-sm',
        className,
      )}
    >
      {initials(name)}
    </span>
  )
}

/** Small disclosure for definitions (accessible alternative to hover-only tooltips). */
export function InfoTip({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setOpen(false)}
        className="inline-flex size-6 items-center justify-center rounded-full text-ink-muted hover:text-ink"
      >
        <Info className="size-4" aria-hidden />
      </button>
      <span
        id={id}
        role="note"
        hidden={!open}
        className="absolute top-7 left-1/2 z-20 w-64 -translate-x-1/2 rounded-[var(--radius-control)] bg-ink px-3 py-2 text-[13px] leading-snug text-paper shadow-lg"
      >
        {children}
      </span>
    </span>
  )
}
