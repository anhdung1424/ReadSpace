import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '@/services/api-client'
import type { LibrarySummary, Paginated, ReadingStatus, UserBook } from '@/types/api'

export interface LibraryFilters {
  status?: ReadingStatus
  search?: string
  ordering?: '-added_at' | 'title' | '-updated_at' | '-progress'
  page?: number
  page_size?: number
}

export const libraryKeys = {
  all: ['library'] as const,
  list: (f: LibraryFilters) => ['library', 'list', f] as const,
  summary: ['library', 'summary'] as const,
  detail: (id: number) => ['library', 'detail', id] as const,
}

export function useLibrary(filters: LibraryFilters) {
  return useQuery({
    queryKey: libraryKeys.list(filters),
    queryFn: ({ signal }) => api.get<Paginated<UserBook>>('/library/', { page_size: 60, ...filters }, signal),
    placeholderData: keepPreviousData,
  })
}

export function useLibrarySummary() {
  return useQuery({
    queryKey: libraryKeys.summary,
    queryFn: ({ signal }) => api.get<LibrarySummary>('/library/summary/', undefined, signal),
  })
}

export function useUserBook(id: number) {
  return useQuery({
    queryKey: libraryKeys.detail(id),
    queryFn: ({ signal }) => api.get<UserBook>(`/library/${id}/`, undefined, signal),
    enabled: Number.isFinite(id),
  })
}

/** Invalidate everything a library change can affect. */
export function useInvalidateReadingData() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: libraryKeys.all }),
      qc.invalidateQueries({ queryKey: ['catalog'] }),
      qc.invalidateQueries({ queryKey: ['dashboard'] }),
      qc.invalidateQueries({ queryKey: ['insights'] }),
      qc.invalidateQueries({ queryKey: ['goals'] }),
    ])
}

export function useAddToLibrary() {
  const invalidate = useInvalidateReadingData()
  return useMutation({
    mutationFn: (input: { book_id: number; status: ReadingStatus }) => api.post<UserBook>('/library/', input),
    onSettled: invalidate,
  })
}

export function useUpdateUserBook(id: number) {
  const qc = useQueryClient()
  const invalidate = useInvalidateReadingData()
  return useMutation({
    mutationFn: (input: Partial<{ status: ReadingStatus; current_page: number; rating: number | null }>) =>
      api.patch<UserBook>(`/library/${id}/`, input),
    onSuccess: (data) => qc.setQueryData(libraryKeys.detail(id), data),
    onSettled: invalidate,
  })
}

export function useArchiveUserBook() {
  const invalidate = useInvalidateReadingData()
  return useMutation({
    mutationFn: (id: number) => api.delete(`/library/${id}/`),
    onSettled: invalidate,
  })
}
