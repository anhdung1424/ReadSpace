import { act, render, renderHook, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi as mock } from 'vitest'

import type { ReadingSession } from '@/types/api'

import { useElapsedSeconds } from './api'
import { SessionTimer } from './SessionTimer'

function session(overrides: Partial<ReadingSession>): ReadingSession {
  return {
    id: 1,
    user_book: {
      id: 1,
      status: 'READING',
      current_page: 10,
      book: { id: 1, title: 'Dune', subtitle: '', authors: [], categories: [], cover_url: '', page_count: 600, language: 'en' },
    },
    status: 'ACTIVE',
    started_at: '2026-12-02T10:00:00Z',
    current_segment_started_at: '2026-12-02T10:00:00Z',
    ended_at: null,
    accumulated_seconds: 0,
    duration_seconds: null,
    elapsed_seconds: 600,
    pages_start: 10,
    pages_end: null,
    pages_read: 0,
    server_time: '2026-12-02T10:10:00Z',
    ...overrides,
  }
}

describe('useElapsedSeconds', () => {
  beforeEach(() => mock.useFakeTimers())
  afterEach(() => mock.useRealTimers())

  it('advances an active session from the server value', () => {
    const syncedAt = Date.now()
    const { result } = renderHook(() => useElapsedSeconds(session({}), syncedAt))
    expect(result.current).toBe(600)
    act(() => mock.advanceTimersByTime(5000))
    expect(result.current).toBe(605)
  })

  it('keeps a paused session stable', () => {
    const syncedAt = Date.now()
    const paused = session({ status: 'PAUSED', current_segment_started_at: null, elapsed_seconds: 420 })
    const { result } = renderHook(() => useElapsedSeconds(paused, syncedAt))
    act(() => mock.advanceTimersByTime(60_000))
    expect(result.current).toBe(420)
  })

  it('ignores client clock skew: only the delta since sync is added', () => {
    // Client clock is an hour ahead; the value still starts at the server's 600s.
    mock.setSystemTime(new Date('2026-12-02T11:10:00Z'))
    const { result } = renderHook(() => useElapsedSeconds(session({}), Date.now()))
    expect(result.current).toBe(600)
  })
})

describe('SessionTimer', () => {
  it('shows hh:mm:ss with an accessible spoken label', () => {
    render(<SessionTimer seconds={3725} />)
    const timer = screen.getByRole('timer')
    expect(timer).toHaveTextContent('01:02:05')
    expect(timer).toHaveAccessibleName('1 giờ 2 phút')
  })
})
