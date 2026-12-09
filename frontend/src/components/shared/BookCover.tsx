import { useState, type CSSProperties } from 'react'

import { authorNames, cn } from '@/lib/format'

const PALETTES = [
  { bg: '#A04E37', fg: '#FFF8EE', rule: '#E8B79F' }, // terracotta
  { bg: '#5F6349', fg: '#F7F3E8', rule: '#C9CBB2' }, // olive
  { bg: '#292F27', fg: '#F4EFE6', rule: '#B28A4A' }, // ink + gold
  { bg: '#E6DDCF', fg: '#292F27', rule: '#A04E37' }, // paper
  { bg: '#7F3C29', fg: '#FBEFE4', rule: '#D9A27F' }, // terracotta dark
  { bg: '#B28A4A', fg: '#292F27', rule: '#FFFCF7' }, // gold
]

function hash(text: string): number {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0
  return h
}

/** Open Library returns a 1×1 placeholder for missing covers unless asked for a 404. */
export function normalizeCoverUrl(url: string): string {
  if (url.includes('covers.openlibrary.org') && !url.includes('default=')) {
    return url + (url.includes('?') ? '&' : '?') + 'default=false'
  }
  return url
}

/** Open Library serves S/M/L (≈45/180/500px wide) of the same cover; swap the size letter. */
export function coverVariant(url: string, v: 'M' | 'L'): string {
  return url.includes('covers.openlibrary.org') ? url.replace(/-[SML]\.jpg/, `-${v}.jpg`) : url
}

/** Smallest variant that stays sharp: M for thumbnails, M on 1x / L on 2x screens for cards, L for the hero. */
function coverSources(url: string, size: BookCoverProps['size']): { src: string; srcSet?: string } {
  const m = normalizeCoverUrl(coverVariant(url, 'M'))
  const l = normalizeCoverUrl(coverVariant(url, 'L'))
  if (m === l) return { src: m } // not Open Library: one size only
  if (size === 'xs' || size === 'sm') return { src: m }
  if (size === 'xl') return { src: l }
  return { src: m, srcSet: `${m} 1x, ${l} 2x` }
}

interface BookCoverProps {
  title: string
  author?: string
  url?: string | null
  className?: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  eager?: boolean
  decorative?: boolean
  /** No shadow/rounding: used as the face of a 3D book. */
  flat?: boolean
  /** Dominant cover color, shown while the image loads. */
  color?: string
}

/**
 * Book cover with a designed typographic fallback. Never shows a broken image:
 * missing URLs, load errors and 1×1 placeholder images all render the fallback.
 */
export function BookCover({ title, author, url, className, size = 'md', eager, decorative, flat, color }: BookCoverProps) {
  // Track which URL failed so a new URL gets a fresh attempt.
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const showImage = Boolean(url) && failedUrl !== url
  const palette = PALETTES[hash(title) % PALETTES.length]
  const alt = decorative ? '' : `Bìa sách ${title}`

  return (
    <div
      style={color ? { backgroundColor: color } : undefined}
      className={cn(
        'relative aspect-[2/3] shrink-0 overflow-hidden bg-surface-muted',
        !flat && 'cover-shadow rounded-[2px_4px_4px_2px]',
        className,
      )}
    >
      {showImage ? (
        <img
          {...coverSources(url!, size)}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailedUrl(url ?? null)}
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth <= 2) setFailedUrl(url ?? null)
          }}
          className="size-full object-cover"
        />
      ) : (
        <div
          role={decorative ? undefined : 'img'}
          aria-label={decorative ? undefined : alt}
          className="flex size-full flex-col justify-between p-[9%]"
          style={{ backgroundColor: palette.bg, color: palette.fg }}
        >
          <span className="block h-px w-1/3" style={{ backgroundColor: palette.rule }} aria-hidden />
          <span
            aria-hidden
            className={cn(
              'font-display leading-[1.1] font-medium [overflow-wrap:anywhere]',
              size === 'xs' && 'line-clamp-3 text-[9px]',
              size === 'sm' && 'line-clamp-4 text-[12px]',
              size === 'md' && 'line-clamp-4 text-[15px]',
              size === 'lg' && 'line-clamp-5 text-[20px]',
              size === 'xl' && 'line-clamp-5 text-[28px]',
            )}
          >
            {title}
          </span>
          <span
            aria-hidden
            className={cn('truncate opacity-80', size === 'xs' || size === 'sm' ? 'text-[8px]' : 'text-[11px]')}
          >
            {author ?? ''}
          </span>
        </div>
      )}
      {!flat && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgb(0_0_0/0.16)_0,rgb(255_255_255/0.18)_1.5%,transparent_5%)]"
        />
      )}
    </div>
  )
}

interface CoverBook {
  title: string
  authors: { name: string }[] | string[]
  cover_url?: string | null
  cover_color?: string
}

/** A flat, printed-looking cover for any book-shaped API object. */
export function Cover({
  book,
  size = 'md',
  className,
  eager,
  decorative = true,
  style,
}: {
  book: CoverBook
  size?: BookCoverProps['size']
  className?: string
  eager?: boolean
  decorative?: boolean
  style?: CSSProperties
}) {
  return (
    <div style={style} className={className}>
      <BookCover
        title={book.title}
        author={authorNames(book.authors)}
        url={book.cover_url}
        color={book.cover_color || undefined}
        size={size}
        eager={eager}
        decorative={decorative}
        className="w-full"
      />
    </div>
  )
}
