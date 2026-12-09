import {

  ChartNoAxesColumn,
  House,
  Compass,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  NotebookPen,
  Settings,
  Target,
  Timer,
  type LucideIcon,
} from 'lucide-react'
import { motion } from 'motion/react'
import { Suspense, useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router'

import { Logo, LogoMark } from '@/components/shared/Brand'
import { CoverBackdrop } from '@/components/shared/CoverBackdrop'
import { Dialog } from '@/components/ui/Dialog'
import { Avatar } from '@/components/ui/Display'
import { OfflineBanner } from '@/components/ui/Feedback'
import { useLogout, useMe } from '@/features/auth/api'
import { useActiveSession, useElapsedSeconds } from '@/features/reading/api'
import { vi } from '@/i18n/vi'
import { cn, formatClock } from '@/lib/format'
import { useBackdropStore } from '@/stores/backdrop-store'

import { PageFallback, SkipLink } from './shared'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

const NAV: NavItem[] = [
  { to: '/app', label: vi.nav.dashboard, icon: LayoutDashboard, end: true },
  { to: '/app/discover', label: vi.nav.discover, icon: Compass },
  { to: '/app/library', label: vi.nav.library, icon: Library },
  { to: '/app/reading', label: vi.nav.reading, icon: Timer },
  { to: '/app/journal', label: vi.nav.journal, icon: NotebookPen },
  { to: '/app/goals', label: vi.nav.goals, icon: Target },
  { to: '/app/insights', label: vi.nav.insights, icon: ChartNoAxesColumn },
]

// Phones: the daily loop (library → reading room → journal) up front; browsing the catalogue sits under "Thêm".
const MOBILE_PRIMARY: NavItem[] = [
  { to: '/app', label: vi.nav.dashboard, icon: LayoutDashboard, end: true },
  { to: '/app/library', label: vi.nav.library, icon: Library },
  { to: '/app/reading', label: vi.nav.reading, icon: Timer },
  { to: '/app/journal', label: vi.nav.journal, icon: NotebookPen },
]

const MOBILE_MORE: NavItem[] = [
  { to: '/app/discover', label: vi.nav.discover, icon: Compass },
  { to: '/app/goals', label: vi.nav.goals, icon: Target },
  { to: '/app/insights', label: vi.nav.insights, icon: ChartNoAxesColumn },
  { to: '/app/settings', label: vi.nav.settings, icon: Settings },
]

type Section = 'dashboard' | 'discover' | 'library' | 'reading' | 'journal' | 'goals' | 'insights' | 'settings'

/** Which chapter of the workspace a path belongs to (drives tint, accent and numeral). */
function sectionOf(pathname: string): Section {
  if (pathname.startsWith('/app/discover') || pathname.startsWith('/app/books')) return 'discover'
  if (pathname.startsWith('/app/library')) return 'library'
  if (pathname.startsWith('/app/reading')) return 'reading'
  if (pathname.startsWith('/app/journal')) return 'journal'
  if (pathname.startsWith('/app/goals')) return 'goals'
  if (pathname.startsWith('/app/insights')) return 'insights'
  if (pathname.startsWith('/app/settings')) return 'settings'
  return 'dashboard'
}

function useSignOut() {
  const logout = useLogout()
  const navigate = useNavigate()
  return {
    pending: logout.isPending,
    signOut: () => logout.mutate(undefined, { onSettled: () => navigate('/', { replace: true }) }),
  }
}

/** Persistent indicator of an open session — restored from the server. */
function ActiveSessionPill({ variant }: { variant: 'sidebar' | 'mobile' }) {
  const { data: session, dataUpdatedAt } = useActiveSession()
  const elapsed = useElapsedSeconds(session, dataUpdatedAt)
  const location = useLocation()
  // The Reading Room and the Dashboard's lamp hero already show the open session.
  if (!session || location.pathname.startsWith('/app/reading') || location.pathname === '/app') return null
  const paused = session.status === 'PAUSED'
  return (
    <Link
      to="/app/reading"
      aria-label={`${vi.reading.activeIndicator}: ${session.user_book.book.title}, ${formatClock(elapsed)}${paused ? `, ${vi.reading.paused}` : ''}`}
      className={cn(
        'flex items-center gap-3 rounded-[var(--radius-card)] bg-ink text-paper transition-colors hover:bg-[#363d33]',
        variant === 'sidebar' ? 'mx-3 mb-3 min-w-0 py-3 pr-3.5 pl-5' : 'fixed inset-x-3 bottom-[76px] z-40 px-4 py-3 shadow-lg lg:hidden',
      )}
    >
      <span
        aria-hidden
        className={cn('size-2 shrink-0 rounded-full', paused ? 'bg-gold' : 'bg-[#e08a6b] animate-[breathe_2s_ease-in-out_infinite]')}
      />
      <span className={cn('min-w-0 flex-1', variant === 'sidebar' && SIDE_LABEL)}>
        <span className="block truncate text-[13px] text-paper/70">{paused ? vi.reading.paused : vi.reading.running}</span>
        <span className="block truncate text-sm font-medium">{session.user_book.book.title}</span>
      </span>
      <span className={cn('tabular font-display text-lg', variant === 'sidebar' && SIDE_LABEL)}>{formatClock(elapsed)}</span>
    </Link>
  )
}

const SIDE_LABEL = 'whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover/side:opacity-100 group-hover/side:delay-100 group-focus-within/side:opacity-100'

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  { label: vi.nav.groupRead, items: NAV.slice(0, 4) },
  { label: vi.nav.groupRecord, items: NAV.slice(4) },
]

function SidebarLink({ item }: { item: NavItem }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cn(
          'relative flex h-10 items-center gap-3 pr-3 pl-[27px] text-[15px] transition-colors',
          'before:absolute before:top-2 before:bottom-2 before:left-0 before:w-[3px] before:rounded-r-full before:transition-colors',
          isActive
            ? 'font-medium text-ink before:bg-[var(--section-accent)]'
            : 'text-ink-muted before:bg-transparent hover:text-ink hover:before:bg-line-strong/40',
        )
      }
    >
      {({ isActive }) => (
        <>
          <item.icon
            className={cn('size-[18px] shrink-0', isActive ? 'text-[var(--section-accent)]' : 'text-ink-muted/80')}
            strokeWidth={isActive ? 2 : 1.75}
            aria-hidden
          />
          <span className={SIDE_LABEL}>{item.label}</span>
        </>
      )}
    </NavLink>
  )
}

/**
 * Desktop navigation as a slim icon rail that expands over the page on hover
 * or when keyboard focus enters it. Labels stay in the DOM (accessible names)
 * and only fade in visually.
 */
function Sidebar() {
  const { data: me } = useMe()
  const { signOut, pending } = useSignOut()
  return (
    <>
      <aside
        className={cn(
          'peer group/side fixed top-0 left-0 z-40 hidden h-dvh w-[72px] flex-col overflow-hidden border-r border-line/70 lg:flex',
          'bg-[color-mix(in_srgb,var(--section-tint)_38%,#efe9df)] transition-[width,background-color] duration-300 ease-[var(--ease-out-soft)]',
          'hover:w-[240px] hover:delay-100 focus-within:w-[240px]',
        )}
      >
        <div className="pt-7 pb-9 pl-5">
          <Link to="/app" className="inline-flex items-center gap-2.5" aria-label={`${vi.brand.name} — ${vi.nav.dashboard}`}>
            <LogoMark />
            <span className={cn('font-display text-[22px] font-medium tracking-tight', SIDE_LABEL)}>{vi.brand.name}</span>
          </Link>
        </div>
        <nav aria-label={vi.nav.mainNav} className="flex-1 overflow-x-hidden overflow-y-auto">
          {NAV_GROUPS.map((group, g) => (
            <div key={group.label} className="mb-6">
              <div className="relative mb-1.5 h-5" aria-hidden>
                <p className={cn('absolute pl-6 text-[11px] font-semibold tracking-[0.16em] text-ink-muted/90 uppercase', SIDE_LABEL)}>{group.label}</p>
                {g > 0 && (
                  <span className="absolute top-2.5 left-6 h-px w-6 bg-line-strong/50 transition-opacity group-hover/side:opacity-0 group-focus-within/side:opacity-0" />
                )}
              </div>
              <ul className="flex flex-col">
                {group.items.map((item) => (
                  <li key={item.to}>
                    <SidebarLink item={item} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <ActiveSessionPill variant="sidebar" />
        <Link to="/" className="mb-2 flex h-10 items-center gap-3 pr-3 pl-[27px] text-[15px] text-ink-muted transition-colors hover:text-ink">
          <House className="size-[18px] shrink-0 text-ink-muted/80" strokeWidth={1.75} aria-hidden />
          <span className={SIDE_LABEL}>{vi.nav.home}</span>
        </Link>
        <div className="border-t border-line/70 px-2.5 py-3">
          <div className="flex items-center gap-1">
            <NavLink
              to="/app/settings"
              aria-label={`${me?.display_name ?? ''} — ${vi.nav.settings}`}
              className={({ isActive }) =>
                cn('flex min-w-0 flex-1 items-center gap-3 rounded-[var(--radius-control)] p-2 transition-colors hover:bg-paper', isActive && 'bg-paper')
              }
            >
              <Avatar name={me?.display_name ?? '?'} />
              <span className={cn('min-w-0', SIDE_LABEL)}>
                <span className="block truncate text-sm font-medium">{me?.display_name}</span>
                <span className="block truncate text-[12px] text-ink-muted">{vi.nav.settings}</span>
              </span>
            </NavLink>
            <button
              type="button"
              onClick={signOut}
              disabled={pending}
              aria-label={vi.nav.logout}
              title={vi.nav.logout}
              className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-paper hover:text-ink', SIDE_LABEL)}
            >
              <LogOut className="size-[18px]" aria-hidden />
            </button>
          </div>
        </div>
      </aside>
      {/* Spacer that grows with the rail, so the expanded sidebar pushes the page instead of covering it. */}
      <div
        aria-hidden
        className="hidden w-[72px] shrink-0 transition-[width] duration-300 ease-[var(--ease-out-soft)] peer-hover:w-[240px] peer-hover:delay-100 peer-focus-within:w-[240px] lg:block"
      />
    </>
  )
}

function MobileTopBar() {
  const { data: me } = useMe()
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line/80 bg-[color-mix(in_srgb,var(--section-tint)_70%,#f4efe6)] px-4 transition-colors duration-500 lg:hidden">
      <Logo to="/app" />
      <Link to="/app/settings" aria-label={vi.nav.settings}>
        <Avatar name={me?.display_name ?? '?'} className="size-8 text-xs" />
      </Link>
    </header>
  )
}

function MobileNav() {
  const [moreOpen, setMoreOpen] = useState(false)
  const location = useLocation()
  const { signOut } = useSignOut()
  const moreActive = MOBILE_MORE.some((i) => location.pathname.startsWith(i.to)) || location.pathname.startsWith('/app/books')

  const itemClass = (active: boolean) =>
    cn(
      'relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] before:absolute before:top-0 before:h-[2px] before:w-8 before:rounded-b-full',
      active ? 'font-medium text-[var(--section-accent)] before:bg-[var(--section-accent)]' : 'text-ink-muted',
    )

  return (
    <>
      <nav
        aria-label={vi.nav.mainNav}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <ul className="flex h-16">
          {MOBILE_PRIMARY.map((item) => (
            <li key={item.to} className="flex flex-1">
              <NavLink to={item.to} end={item.end} className={({ isActive }) => itemClass(isActive)}>
                <item.icon className="size-5" aria-hidden />
                {item.label}
              </NavLink>
            </li>
          ))}
          <li className="flex flex-1">
            <button type="button" onClick={() => setMoreOpen(true)} className={itemClass(moreActive)} aria-haspopup="dialog">
              <Menu className="size-5" aria-hidden />
              {vi.nav.more}
            </button>
          </li>
        </ul>
      </nav>
      <Dialog open={moreOpen} onClose={() => setMoreOpen(false)} title={vi.nav.more} size="sm">
        <ul className="flex flex-col gap-1 pb-2">
          {MOBILE_MORE.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                onClick={() => setMoreOpen(false)}
                className={({ isActive }) =>
                  cn('flex h-12 items-center gap-3 rounded-[var(--radius-control)] px-3 text-base', isActive ? 'bg-surface-muted font-medium' : 'hover:bg-surface-muted/60')
                }
              >
                <item.icon className="size-5 text-ink-muted" aria-hidden />
                {item.label}
              </NavLink>
            </li>
          ))}
          <li>
            <button type="button" onClick={signOut} className="flex h-12 w-full items-center gap-3 rounded-[var(--radius-control)] px-3 text-base hover:bg-surface-muted/60">
              <LogOut className="size-5 text-ink-muted" aria-hidden />
              {vi.nav.logout}
            </button>
          </li>
        </ul>
      </Dialog>
    </>
  )
}

export function WorkspaceLayout() {
  const { pathname } = useLocation()
  const section = sectionOf(pathname)
  const backdrop = useBackdropStore((s) => s.book)
  return (
    <div className="flex min-h-dvh" data-section={section}>
      <SkipLink />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <OfflineBanner />
        <MobileTopBar />
        <main id="main" className="relative isolate flex-1 pt-7 pb-36 sm:pt-10 lg:pt-14 lg:pb-20">
          {/* Chapter masthead: re-keyed per section so it fades in on every tab switch. */}
          {/* Background follows the page while scrolling: a fixed chapter tint, the chapter masthead at the top,
              and (on book-centred pages) a fixed blurred-cover backdrop over both. */}
          <div aria-hidden className="section-tint-fixed fixed inset-y-0 right-0 left-0 -z-10 lg:left-[72px]" />
          <div key={section} aria-hidden className={cn('section-wash -z-10', pathname.startsWith('/app/books') && "[--section-num:'']")} />
          <CoverBackdrop book={backdrop} fade="soft" scrim={0.4} className="fixed inset-y-0 right-0 left-0 -z-10 lg:left-[72px]" />
          <Suspense fallback={<PageFallback />}>
            <motion.div key={section} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
              <Outlet />
            </motion.div>
          </Suspense>
        </main>
      </div>
      <ActiveSessionPill variant="mobile" />
      <MobileNav />
      <ScrollRestoration />
    </div>
  )
}

