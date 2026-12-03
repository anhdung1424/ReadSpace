import type { BookSummary, CategoryShelf } from '@/types/api'

/** Interleave category shelves so neighbouring books differ in colour and genre (covers only). */
export function mixBooks(shelves: CategoryShelf[], count: number): BookSummary[] {
  const seen = new Set<number>()
  const out: BookSummary[] = []
  for (let i = 0; out.length < count && i < 24; i++) {
    for (const shelf of shelves) {
      const b = shelf.books[i]
      if (b && b.cover_url && !seen.has(b.id)) {
        seen.add(b.id)
        out.push(b)
        if (out.length === count) break
      }
    }
  }
  return out
}
