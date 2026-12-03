import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'

import { api } from '@/services/api-client'
import { useAuthStore } from '@/stores/auth-store'
import type { BookDetail, BookSummary, Category, CategoryShelf, Paginated } from '@/types/api'

export interface BookFilters {
  search?: string
  category?: string
  language?: string
  ordering?: 'title' | '-created_at'
}

// Auth status is part of the key: authenticated responses include the
// reader's own library entry, guest responses don't.
function useViewerKey() {
  return useAuthStore((s) => s.status === 'authenticated')
}

export const catalogKeys = {
  all: ['catalog'] as const,
  books: (filters: BookFilters, authed: boolean) => ['catalog', 'books', filters, authed] as const,
  book: (id: number, authed: boolean) => ['catalog', 'book', id, authed] as const,
  categories: ['catalog', 'categories'] as const,
  shelves: (per: number, authed: boolean) => ['catalog', 'shelves', per, authed] as const,
  shelf: (key: string, authed: boolean) => ['catalog', 'shelf', key, authed] as const,
}

export function useBooksInfinite(filters: BookFilters) {
  const authed = useViewerKey()
  return useInfiniteQuery({
    queryKey: catalogKeys.books(filters, authed),
    queryFn: ({ pageParam, signal }) =>
      api.get<Paginated<BookSummary>>('/books/', { ...filters, page: pageParam, page_size: 24 }, signal),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
    placeholderData: keepPreviousData,
  })
}

export function useBookShelf(key: string, filters: BookFilters & { page_size?: number }) {
  const authed = useViewerKey()
  return useQuery({
    queryKey: catalogKeys.shelf(key, authed),
    queryFn: ({ signal }) => api.get<Paginated<BookSummary>>('/books/', { page_size: 12, ...filters }, signal),
    staleTime: 5 * 60_000,
  })
}

export function useBook(id: number) {
  const authed = useViewerKey()
  return useQuery({
    queryKey: catalogKeys.book(id, authed),
    queryFn: ({ signal }) => api.get<BookDetail>(`/books/${id}/`, undefined, signal),
    enabled: Number.isFinite(id),
  })
}

export function useCategories() {
  return useQuery({
    queryKey: catalogKeys.categories,
    queryFn: ({ signal }) => api.get<Category[]>('/categories/', undefined, signal),
    staleTime: 30 * 60_000,
  })
}

/** Every category with its first books, for the Discover bookcase. */
export function useCategoryShelves(per = 10) {
  const authed = useViewerKey()
  return useQuery({
    queryKey: catalogKeys.shelves(per, authed),
    queryFn: ({ signal }) => api.get<CategoryShelf[]>('/categories/shelves/', { per }, signal),
    staleTime: 5 * 60_000,
  })
}
