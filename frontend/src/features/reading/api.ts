import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { useInvalidateReadingData } from '@/features/library/api'
import { api } from '@/services/api-client'
import { useAuthStore } from '@/stores/auth-store'
import type { Paginated, ReadingSession } from '@/types/api'

export const readingKeys = {
  all: ['reading'] as const,
  active: ['reading', 'active'] as const,
  history: (userBookId?: number) => ['reading', 'history', userBookId ?? 'all'] as const,
}

/** The open (active or paused) session, restored from the server on every load. */
export function useActiveSession() {
  const authed = useAuthStore((s) => s.status === 'authenticated')
  return useQuery({
    queryKey: readingKeys.active,
    queryFn: async ({ signal }) => (await api.get<ReadingSession | undefined>('/reading-sessions/active/', undefined, signal)) ?? null,
    enabled: authed,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })
}

export function useSessionHistory(userBookId?: number) {
  return useQuery({
    queryKey: readingKeys.history(userBookId),
    queryFn: ({ signal }) =>
      api.get<Paginated<ReadingSession>>(
        '/reading-sessions/',
        { user_book: userBookId, status: 'COMPLETED', page_size: 10 },
        signal,
      ),
  })
}

/**
 * Display-only elapsed time. The server's `elapsed_seconds` is authoritative;
 * between syncs we add the time since the response arrived (a client-side
 * delta, so client clock skew never affects the value).
 */
export function useElapsedSeconds(session: ReadingSession | null | undefined, syncedAt: number): number {
  const [now, setNow] = useState(() => Date.now())
  const running = session?.status === 'ACTIVE'
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [running, syncedAt])
  if (!session) return 0
  if (!running) return session.elapsed_seconds
  return session.elapsed_seconds + Math.max(0, Math.floor((now - syncedAt) / 1000))
}

function useSessionMutation<TVars>(fn: (vars: TVars) => Promise<ReadingSession>) {
  const qc = useQueryClient()
  const invalidate = useInvalidateReadingData()
  return useMutation({
    mutationFn: fn,
    onSuccess: (session) => {
      const open = session.status === 'ACTIVE' || session.status === 'PAUSED'
      qc.setQueryData(readingKeys.active, open ? session : null)
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: readingKeys.all })
      void invalidate()
    },
  })
}

export function useStartSession() {
  return useSessionMutation((input: { user_book_id: number; pages_start?: number }) =>
    api.post<ReadingSession>('/reading-sessions/', input),
  )
}

export function usePauseSession() {
  return useSessionMutation((id: number) => api.post<ReadingSession>(`/reading-sessions/${id}/pause/`))
}

export function useResumeSession() {
  return useSessionMutation((id: number) => api.post<ReadingSession>(`/reading-sessions/${id}/resume/`))
}

export function useFinishSession() {
  return useSessionMutation((input: { id: number; pages_end: number | null }) =>
    api.post<ReadingSession>(`/reading-sessions/${input.id}/finish/`, { pages_end: input.pages_end }),
  )
}

export function useCancelSession() {
  return useSessionMutation((id: number) => api.post<ReadingSession>(`/reading-sessions/${id}/cancel/`))
}
