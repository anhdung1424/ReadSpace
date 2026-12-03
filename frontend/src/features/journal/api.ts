import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '@/services/api-client'
import type { JournalEntry, Paginated, Quote } from '@/types/api'

export const journalKeys = {
  all: ['journal'] as const,
  entries: (userBookId?: number) => ['journal', 'entries', userBookId ?? 'all'] as const,
  entry: (id: number) => ['journal', 'entry', id] as const,
  quotes: (userBookId?: number) => ['journal', 'quotes', userBookId ?? 'all'] as const,
}

export function useJournalEntries(userBookId?: number) {
  return useInfiniteQuery({
    queryKey: journalKeys.entries(userBookId),
    queryFn: ({ pageParam, signal }) =>
      api.get<Paginated<JournalEntry>>('/journal/entries/', { user_book: userBookId, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
    placeholderData: keepPreviousData,
  })
}

export function useJournalEntry(id: number) {
  return useQuery({
    queryKey: journalKeys.entry(id),
    queryFn: ({ signal }) => api.get<JournalEntry>(`/journal/entries/${id}/`, undefined, signal),
    enabled: Number.isFinite(id),
  })
}

export function useQuotes(userBookId?: number) {
  return useInfiniteQuery({
    queryKey: journalKeys.quotes(userBookId),
    queryFn: ({ pageParam, signal }) =>
      api.get<Paginated<Quote>>('/journal/quotes/', { user_book: userBookId, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
    placeholderData: keepPreviousData,
  })
}

function useJournalInvalidation() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: journalKeys.all })
    void qc.invalidateQueries({ queryKey: ['dashboard'] })
  }
}

export interface EntryInput {
  title: string
  content: string
  user_book_id: number | null
}

export function useSaveEntry(id?: number) {
  const qc = useQueryClient()
  const invalidate = useJournalInvalidation()
  return useMutation({
    mutationFn: (input: EntryInput) =>
      id ? api.patch<JournalEntry>(`/journal/entries/${id}/`, input) : api.post<JournalEntry>('/journal/entries/', input),
    onSuccess: (entry) => qc.setQueryData(journalKeys.entry(entry.id), entry),
    onSettled: invalidate,
  })
}

export function useDeleteEntry() {
  const invalidate = useJournalInvalidation()
  return useMutation({ mutationFn: (id: number) => api.delete(`/journal/entries/${id}/`), onSettled: invalidate })
}

export interface QuoteInput {
  user_book_id: number
  content: string
  page_number: number | null
  personal_note: string
}

export function useSaveQuote(id?: number) {
  const invalidate = useJournalInvalidation()
  return useMutation({
    mutationFn: (input: QuoteInput) =>
      id ? api.patch<Quote>(`/journal/quotes/${id}/`, input) : api.post<Quote>('/journal/quotes/', input),
    onSettled: invalidate,
  })
}

export function useDeleteQuote() {
  const invalidate = useJournalInvalidation()
  return useMutation({ mutationFn: (id: number) => api.delete(`/journal/quotes/${id}/`), onSettled: invalidate })
}
