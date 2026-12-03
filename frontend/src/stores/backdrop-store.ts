import { useEffect } from 'react'
import { create } from 'zustand'

export interface BackdropBook {
  id: number
  title: string
  cover_url?: string | null
  cover_color?: string
}

interface BackdropState {
  book: BackdropBook | null
  set: (book: BackdropBook | null) => void
}

/**
 * The book whose blurred cover tints the top of the current page. Client-only
 * UI state shared between a page and the layout that paints the backdrop.
 */
export const useBackdropStore = create<BackdropState>((set) => ({
  book: null,
  set: (book) => set({ book }),
}))

/** Show `book`'s cover as the page backdrop while the calling page is mounted. */
export function useCoverBackdrop(book: BackdropBook | null | undefined) {
  const set = useBackdropStore((s) => s.set)
  const id = book?.id
  const cover = book?.cover_url
  const color = book?.cover_color
  const title = book?.title
  useEffect(() => {
    set(id !== undefined && title !== undefined ? { id, title, cover_url: cover, cover_color: color } : null)
  }, [set, id, title, cover, color])
  useEffect(() => () => set(null), [set])
}
