import { ArrowDown, ArrowRight } from 'lucide-react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'

import { Bookcase3D } from '@/components/shared/Bookcase3D'
import { Book3D } from '@/components/shared/Tactile'
import { ButtonLink } from '@/components/ui/Button'
import { vi } from '@/i18n/vi'
import { authorNames, cn, formatClock } from '@/lib/format'
import type { BookSummary } from '@/types/api'

export const STOPS = ['cua', 'hanh-lang', 'rut-sach', 'phong-doc', 'so-tay', 'the-thu-vien'] as const
export type Stop = (typeof STOPS)[number]

const ease = [0.22, 1, 0.36, 1] as const

/** Which journey stop is in the middle of the viewport. */
export function useActiveStop(ready: boolean): Stop {
  const [active, setActive] = useState<Stop>('cua')
  useEffect(() => {
    if (!ready) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id as Stop)
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )
    for (const id of STOPS) {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    }
    return () => observer.disconnect()
  }, [ready])
  return active
}

/** Fixed route map on the left edge: where you are in the library tour. */
export function JourneyRail({ active }: { active: Stop }) {
  const dark = active === 'phong-doc'
  return (
    <nav aria-label={vi.landing.journey.railLabel} className="group/rail fixed top-1/2 left-4 z-30 hidden -translate-y-1/2 xl:block">
      <ol className="flex flex-col gap-1">
        {STOPS.map((id, i) => {
          const on = id === active
          return (
            <li key={id}>
              <a
                href={`#${id}`}
                aria-current={on ? 'step' : undefined}
                className={cn('flex h-8 items-center gap-3 rounded-full pr-3 transition-colors', dark ? 'text-paper/60 hover:text-paper' : 'text-ink-muted hover:text-ink')}
              >
                <span
                  className={cn(
                    'tabular inline-flex size-8 items-center justify-center rounded-full border font-display text-[13px] italic transition-all',
                    on ? (dark ? 'border-gold bg-gold text-ink' : 'border-clay bg-clay text-white') : dark ? 'border-paper/25' : 'border-line-strong/50 bg-paper/60',
                  )}
                >
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-[12px] font-semibold tracking-[0.12em] whitespace-nowrap uppercase opacity-0 transition-opacity group-hover/rail:opacity-100',
                    dark ? 'bg-black/40' : 'bg-paper/85',
                  )}
                >
                  {vi.landing.journey.stops[i]}
                </span>
              </a>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/** Stop heading shared by every chapter of the tour. */
export function StopHeading({ index, title, lead, dark, children }: { index: number; title: ReactNode; lead?: ReactNode; dark?: boolean; children?: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ duration: 0.6, ease }}>
      <p className={cn('text-[12px] font-semibold tracking-[0.16em] uppercase', dark ? 'text-gold' : 'text-[var(--section-accent,var(--color-clay-dark))]')}>
        {vi.landing.journey.stopLabel} {String(index).padStart(2, '0')} · {vi.landing.journey.stops[index - 1]}
      </p>
      <h2 className="mt-4 text-[2.5rem] leading-[1.05] tracking-[-0.025em] lg:text-[3.25rem]">{title}</h2>
      {lead && <p className={cn('mt-5 max-w-[34rem] text-lead', dark ? 'text-paper/75' : 'text-ink/75')}>{lead}</p>}
      {children}
    </motion.div>
  )
}

/* ---------------------------------------------------------------------------
 * Stop 1 — the library doors. A sticky scene: scrolling swings both doors open
 * and walks you towards the bookcase standing behind them.
 * ------------------------------------------------------------------------- */
export function DoorScene({ rows, base }: { rows: BookSummary[][]; base: string }) {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const open = useTransform(scrollYProgress, [0.04, 0.55], reduce ? [1, 1] : [0, 1])
  const leftDoor = useTransform(open, [0, 1], [0, 104])
  const rightDoor = useTransform(open, [0, 1], [0, -104])
  const caseScale = useTransform(scrollYProgress, [0.1, 0.9], reduce ? [1, 1] : [0.9, 1.06])
  const glow = useTransform(open, [0, 1], [0.25, 1])
  const hint = useTransform(scrollYProgress, [0, 0.12], [1, 0])
  const welcome = useTransform(scrollYProgress, [0.45, 0.7], [0, 1])

  return (
    <section id="cua" ref={ref} className="relative h-[230vh]" aria-labelledby="journey-title">
      <div className="sticky top-0 flex h-dvh flex-col items-center justify-center overflow-hidden px-6 pt-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }} className="text-center">
          <p className="eyebrow">{vi.landing.eyebrow}</p>
          <h1 id="journey-title" className="mt-3 text-[2.5rem] leading-[1] tracking-[-0.03em] sm:text-[3.25rem] lg:text-[3.75rem]">
            {vi.landing.journey.doorTitle} <em className="font-light text-clay">{vi.landing.journey.doorTitleEm}</em>
          </h1>
        </motion.div>

        {/* arched doorway */}
        <div className="doorway mt-10 h-[min(52vh,520px)] w-[min(86vw,720px)]">
          <motion.div className="absolute inset-x-6 top-10 bottom-0 flex items-end justify-center" style={{ scale: caseScale }}>
            <motion.div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_10%,rgb(255_214_150/0.55),transparent_70%)]" style={{ opacity: glow }} aria-hidden />
            <Bookcase3D rows={rows} label={vi.landing.journey.doorShelf} hrefFor={(b) => `${base}/${b.id}`} bayHeight={170} faceOutEvery={6} className="w-full max-w-[640px]" />
          </motion.div>
          <motion.div className="door door-left" style={{ rotateY: leftDoor }} aria-hidden>
            <span className="door-panel" />
            <span className="door-panel door-panel-low" />
            <span className="door-knob right-5" />
          </motion.div>
          <motion.div className="door door-right" style={{ rotateY: rightDoor }} aria-hidden>
            <span className="door-panel" />
            <span className="door-panel door-panel-low" />
            <span className="door-knob left-5" />
          </motion.div>
        </div>

        <div className="relative mt-6 h-10">
          <motion.p style={{ opacity: hint }} className="absolute inset-x-0 flex items-center justify-center gap-2 text-small whitespace-nowrap text-ink-muted">
            <ArrowDown className="size-4 animate-bounce motion-reduce:animate-none" aria-hidden /> {vi.landing.journey.scrollHint}
          </motion.p>
          <motion.p style={{ opacity: welcome }} className="absolute inset-x-0 text-center font-display text-[1.375rem] whitespace-nowrap text-ink italic">
            {vi.landing.journey.welcome}
          </motion.p>
        </div>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------------------
 * Stop 2 — the aisle: a large bookcase; the book you point at tints the room.
 * ------------------------------------------------------------------------- */
export function AisleStop({ rows, base, active, onActive }: { rows: BookSummary[][]; base: string; active?: BookSummary; onActive: (b: BookSummary) => void }) {
  return (
    <section id="hanh-lang" className="page-container grid min-h-dvh grid-cols-1 items-center gap-14 py-28 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:gap-16" aria-label={vi.landing.journey.stops[1]}>
      <div>
        <StopHeading index={2} title={vi.landing.journey.aisleTitle} lead={vi.landing.journey.aisleLead} />
        {active && (
          <motion.div key={active.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="mt-10 border-t border-ink/15 pt-6" aria-live="polite">
            <p className="text-caption tracking-[0.12em] text-ink-muted uppercase">{vi.landing.journey.inHand}</p>
            <p className="mt-2 font-display text-[1.75rem] leading-tight">{active.title}</p>
            <p className="mt-1 text-ink-muted">{authorNames(active.authors)}</p>
          </motion.div>
        )}
      </div>
      <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-120px' }} transition={{ duration: 0.8, ease }}>
        <Bookcase3D rows={rows} label={vi.landing.journey.stops[1]} hrefFor={(b) => `${base}/${b.id}`} activeId={active?.id} onActive={onActive} bayHeight={212} />
      </motion.div>
    </section>
  )
}

/* ---------------------------------------------------------------------------
 * Stop 3 — the chosen book turns in your hands as you scroll.
 * ------------------------------------------------------------------------- */
export function BookStop({ book, base, authed }: { book?: BookSummary; base: string; authed: boolean }) {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const turn = useTransform(scrollYProgress, [0, 1], reduce ? [18, 18] : [48, -26])
  const lift = useTransform(scrollYProgress, [0, 0.5, 1], reduce ? [0, 0, 0] : [40, 0, -30])
  return (
    <section id="rut-sach" ref={ref} className="page-container grid min-h-dvh grid-cols-1 items-center gap-16 py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" aria-label={vi.landing.journey.stops[2]}>
      <motion.div className="flex justify-center [perspective:1600px]" style={{ y: lift }}>
        {book && (
          <motion.div style={{ rotateY: turn }} className="[transform-style:preserve-3d]">
            <Book3D book={book} width={300} angle={0} eager />
          </motion.div>
        )}
      </motion.div>
      <div>
        <StopHeading index={3} title={book?.title ?? vi.landing.journey.bookTitle} lead={book ? authorNames(book.authors) : undefined}>
          {book && (
            <>
              <p className="mt-3 text-small text-ink-muted">
                {[book.categories.map((c) => c.name).join(' · '), book.page_count ? `${book.page_count} ${vi.common.pages}` : null].filter(Boolean).join(' — ')}
              </p>
              <p className="mt-8 max-w-md text-[15px] leading-relaxed text-ink/75">{vi.landing.journey.bookBody}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink to={`${base}/${book.id}`} icon={<ArrowRight className="size-4" aria-hidden />}>
                  {vi.discover.viewBook}
                </ButtonLink>
                {!authed && (
                  <ButtonLink to="/register" variant="secondary">
                    {vi.landing.ctaStart}
                  </ButtonLink>
                )}
              </div>
            </>
          )}
        </StopHeading>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------------------
 * Stop 4 — the reading room: the lights go down, the clock starts.
 * ------------------------------------------------------------------------- */
export function ReadingStop({ book, running }: { book?: BookSummary; running: boolean }) {
  const [seconds, setSeconds] = useState(24 * 60 + 10)
  useEffect(() => {
    if (!running) return
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => window.clearInterval(t)
  }, [running])
  return (
    <section id="phong-doc" className="page-container grid min-h-dvh grid-cols-1 items-center gap-16 py-28 text-paper lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]" aria-label={vi.landing.journey.stops[3]}>
      <StopHeading index={4} dark title={vi.landing.previewTitle} lead={vi.landing.previewBody} />
      <motion.figure initial={{ opacity: 0, scale: 0.97 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true, margin: '-120px' }} transition={{ duration: 0.8, ease }}>
        <div className="lamp-room rounded-[var(--radius-panel)] border border-white/10 px-10 py-12" aria-hidden>
          <div className="flex items-end gap-10">
            {book && <Book3D book={book} width={150} angle={20} />}
            <div className="min-w-0 pb-2">
              <p className="text-[12px] font-semibold tracking-[0.14em] text-gold uppercase">{vi.reading.running}</p>
              <p className="mt-2 font-display text-[1.75rem] leading-tight">{book?.title}</p>
              <p className="tabular mt-5 font-display text-[64px] leading-none tracking-tight">{formatClock(seconds)}</p>
            </div>
          </div>
          <div className="desk-plank mt-0 w-[200px]" />
          <p className="mt-10 text-center font-display text-[15px] text-paper/65 italic">{vi.reading.focusCopy}</p>
        </div>
        <figcaption className="mt-4 text-center text-caption text-paper/55">{vi.landing.previewLabel}</figcaption>
      </motion.figure>
    </section>
  )
}

/** Deterministic, clearly-labelled illustration of the 12-week reading calendar. */
function CalendarSketch() {
  const cells = Array.from({ length: 12 * 7 }, (_, i) => {
    const v = (Math.sin(i * 12.9898) * 43758.5453) % 1
    const x = Math.abs(v)
    return x > 0.78 ? 4 : x > 0.6 ? 3 : x > 0.42 ? 2 : x > 0.3 ? 1 : 0
  })
  const fill = ['var(--color-surface-muted)', '#e3b9a7', '#cf8f73', '#b4674b', 'var(--color-clay-dark)']
  return (
    <div className="grid grid-flow-col grid-rows-7 gap-[3px]" aria-hidden>
      {cells.map((l, i) => (
        <span key={i} className="size-3.5 rounded-[3px]" style={{ background: fill[l] }} />
      ))}
    </div>
  )
}

/* ---------------------------------------------------------------------------
 * Stop 5 — the notebook: notes stay private, the calendar fills itself in.
 * ------------------------------------------------------------------------- */
export function NotebookStop() {
  return (
    <section id="so-tay" data-section="journal" className="page-container grid min-h-dvh grid-cols-1 items-center gap-16 py-28 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]" aria-label={vi.landing.journey.stops[4]}>
      <StopHeading index={5} title={vi.landing.journey.notebookTitle} lead={vi.landing.journey.notebookLead} />
      <motion.figure
        initial={{ opacity: 0, rotateX: 18, y: 30 }}
        whileInView={{ opacity: 1, rotateX: 0, y: 0 }}
        viewport={{ once: true, margin: '-120px' }}
        transition={{ duration: 0.9, ease }}
        className="[perspective:1400px]"
      >
        <div className="notebook-spread grid grid-cols-2 overflow-hidden rounded-[10px]" aria-hidden>
          <div className="px-9 py-10">
            <p className="eyebrow">{vi.nav.journal}</p>
            <p className="mt-5 font-display text-[1.375rem] leading-snug">{vi.landing.journey.noteTitle}</p>
            <p className="mt-4 font-display text-[1.0625rem] leading-[1.9] text-ink/80 italic">{vi.landing.journey.noteBody}</p>
          </div>
          <div className="border-l border-black/5 px-9 py-10">
            <p className="eyebrow">{vi.insights.calendarTitle}</p>
            <div className="mt-6">
              <CalendarSketch />
            </div>
            <p className="mt-6 text-caption text-ink-muted">{vi.landing.journey.calendarNote}</p>
          </div>
        </div>
        <figcaption className="mt-4 text-center text-caption text-ink-muted">{vi.landing.journey.illustration}</figcaption>
      </motion.figure>
    </section>
  )
}

/* ---------------------------------------------------------------------------
 * Stop 6 — your library card: flip it, then walk in.
 * ------------------------------------------------------------------------- */
export function CardStop({ authed }: { authed: boolean }) {
  const [flipped, setFlipped] = useState(false)
  return (
    <section id="the-thu-vien" data-section="dashboard" className="page-container grid min-h-[90dvh] grid-cols-1 items-center gap-16 py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" aria-label={vi.landing.journey.stops[5]}>
      <StopHeading index={6} title={vi.landing.closingTitle} lead={vi.landing.journey.cardLead}>
        <div className="mt-9 flex flex-wrap gap-3">
          <ButtonLink to={authed ? '/app' : '/register'} size="lg">
            {authed ? vi.nav.openWorkspace : vi.landing.ctaStart}
          </ButtonLink>
          <ButtonLink to={authed ? '/app/discover' : '/discover'} size="lg" variant="secondary">
            {vi.landing.ctaDiscover}
          </ButtonLink>
        </div>
      </StopHeading>
      <div className="flex flex-col items-center">
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          aria-pressed={flipped}
          aria-label={vi.landing.journey.flipCard}
          className="library-card-3d group h-[260px] w-[min(100%,420px)]"
          data-flipped={flipped || undefined}
        >
          <span className="library-card-inner">
            <span className="library-card-face library-card-front">
              <span className="text-[11px] font-semibold tracking-[0.2em] text-gold uppercase">{vi.landing.journey.cardKicker}</span>
              <span className="mt-auto font-display text-[2rem] leading-none">ReadSpace</span>
              <span className="mt-2 text-small text-paper/70">{vi.landing.journey.cardHolder}</span>
              <span className="mt-6 flex items-end justify-between text-[11px] tracking-[0.14em] text-paper/60 uppercase">
                <span>{vi.landing.journey.cardNo}</span>
                <span className="tabular font-display text-[1.25rem] tracking-normal text-paper normal-case italic">№ 0001</span>
              </span>
            </span>
            <span className="library-card-face library-card-back">
              <span className="text-[11px] font-semibold tracking-[0.2em] text-clay-dark uppercase">{vi.landing.journey.cardPerks}</span>
              <ul className="mt-4 flex flex-col gap-2.5 text-left text-[15px]">
                {vi.landing.journey.perks.map((p) => (
                  <li key={p} className="flex gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rotate-45 bg-clay" aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
            </span>
          </span>
        </button>
        <p className="mt-5 text-caption text-ink-muted">{vi.landing.journey.flipHint}</p>
        <Link to={authed ? '/app' : '/login'} className="link mt-2 text-small">
          {authed ? vi.nav.openWorkspace : vi.nav.login}
        </Link>
      </div>
    </section>
  )
}
