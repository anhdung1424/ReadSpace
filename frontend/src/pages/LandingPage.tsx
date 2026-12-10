import { motion } from 'motion/react'
import { useMemo, useState } from 'react'

import { CoverBackdrop } from '@/components/shared/CoverBackdrop'
import { useCategoryShelves } from '@/features/catalog/api'
import { mixBooks } from '@/features/catalog/mix'
import {
  AisleStop,
  BookStop,
  CardStop,
  DoorScene,
  JourneyRail,
  NotebookStop,
  ReadingStop,
  useActiveStop,
  type Stop,
} from '@/features/landing/Journey'
import { useDocumentTitle } from '@/lib/hooks'
import { useAuthStore } from '@/stores/auth-store'

/** Room colour for each stop of the tour; the aisle and the chosen book use the book's blurred cover instead. */
const ROOM: Record<Stop, string> = {
  cua: '#e9dfcf',
  'hanh-lang': '#efe7da',
  'rut-sach': '#efe7da',
  'phong-doc': '#1d1915',
  'so-tay': '#eadfca',
  'the-thu-vien': '#ead8cb',
}

/**
 * The landing page as a guided walk through a library: doors → aisle → a book
 * in hand → reading room → notebook → library card. The room behind the page
 * changes colour with each stop; in the aisle it takes on the pointed book's cover.
 */
export default function LandingPage() {
  useDocumentTitle(undefined)
  const authed = useAuthStore((s) => s.status === 'authenticated')
  const base = authed ? '/app/books' : '/books'
  const { data: shelves } = useCategoryShelves(10)
  const books = useMemo(() => (shelves ? mixBooks(shelves, 52) : []), [shelves])
  const [pickedId, setPickedId] = useState<number | null>(null)
  const picked = books.find((b) => b.id === pickedId) ?? books.find((b) => b.categories.some((c) => c.slug === 'vietnamese-literature')) ?? books[0]
  const active = useActiveStop(books.length > 0)
  const coverRoom = active === 'hanh-lang' || active === 'rut-sach'

  const doorRows = [books.slice(0, 13), books.slice(13, 26)]
  const aisleRows = [books.slice(26, 42), books.slice(42, 52).concat(books.slice(0, 6))]

  return (
    <div className="relative">
      {/* the room: a fixed layer behind everything that changes with the stop */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        <motion.div className="absolute inset-0" animate={{ backgroundColor: ROOM[active] }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
        <motion.div className="absolute inset-0" animate={{ opacity: coverRoom ? 1 : 0 }} transition={{ duration: 0.9 }}>
          {/* light hand: a dark cover (e.g. ink-wash) blurred at full strength turns the aisle into a murky grey band */}
          <CoverBackdrop book={picked} fade="none" scrim={0.55} strength={0.35} />
        </motion.div>
      </div>

      <JourneyRail active={active} />

      {books.length > 0 ? (
        <>
          <DoorScene rows={doorRows} base={base} />
          <AisleStop rows={aisleRows} base={base} active={picked} onActive={(b) => setPickedId(b.id)} />
          <BookStop book={picked} base={base} authed={authed} />
          <ReadingStop book={picked} running={active === 'phong-doc'} />
          <NotebookStop />
          <CardStop authed={authed} />
        </>
      ) : (
        <div className="h-dvh" aria-busy />
      )}
    </div>
  )
}
