import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'

import { bookColor, tintOverPaper } from '@/lib/color'
import { cn } from '@/lib/format'
import type { BackdropBook } from '@/stores/backdrop-store'

import { coverVariant, normalizeCoverUrl } from './BookCover'

/**
 * Atmospheric background made from a book's own cover: the image enlarged and
 * heavily blurred over a tint of its dominant colour, lightened by a paper scrim
 * so page text keeps its contrast, and dissolving into the paper at the bottom.
 * Cross-fades when the book changes. Purely decorative.
 */
export function CoverBackdrop({
  book,
  className,
  strength = 0.7,
  scrim = 0.38,
  tint = true,
  fade = 'bottom',
}: {
  book?: BackdropBook | null
  className?: string
  /** Opacity of the blurred image layer (0–1). */
  strength?: number
  /** Opacity of the paper wash laid over the image (keeps ink text readable). */
  scrim?: number
  /** Paint the dominant-colour tint under the image (off for dark surfaces). */
  tint?: boolean
  /** bottom: dissolve into paper (a top band) · soft: stay coloured, lighten towards the bottom (full-page, fixed) · none */
  fade?: 'bottom' | 'soft' | 'none'
}) {
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}>
      <AnimatePresence initial={false}>
        {book && (
          <motion.div
            key={book.id}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          >
            <BackdropLayer book={book} strength={strength} tint={tint} />
          </motion.div>
        )}
      </AnimatePresence>
      {scrim > 0 && <div className="absolute inset-0 bg-paper" style={{ opacity: scrim }} />}
      {fade === 'bottom' && <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_0%,transparent_40%,var(--color-paper)_92%)]" />}
      {fade === 'soft' && (
        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_0%,color-mix(in_srgb,var(--color-paper)_30%,transparent)_45%,color-mix(in_srgb,var(--color-paper)_55%,transparent)_100%)]" />
      )}
    </div>
  )
}

function BackdropLayer({ book, strength, tint }: { book: BackdropBook; strength: number; tint: boolean }) {
  const [failed, setFailed] = useState(false)
  const color = bookColor(book.cover_color, book.title)
  return (
    <>
      {tint && <div className="absolute inset-0" style={{ backgroundColor: tintOverPaper(color, 0.5) }} />}
      {book.cover_url && !failed && (
        <img
          src={normalizeCoverUrl(coverVariant(book.cover_url, 'M'))} // heavily blurred: M is plenty
          alt=""
          decoding="async"
          onError={() => setFailed(true)}
          className="absolute top-1/2 left-1/2 h-[170%] w-[130%] max-w-none -translate-x-1/2 -translate-y-1/2 object-cover blur-[72px] saturate-[1.5]"
          style={{ opacity: strength }}
        />
      )}
    </>
  )
}
