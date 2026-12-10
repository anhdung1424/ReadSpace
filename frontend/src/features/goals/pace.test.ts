import { describe, expect, it } from 'vitest'

import type { ReadingGoal } from '@/types/api'

import { expectedShare, isOnPace, paceSentence, windowDays } from './pace'

function goal(over: Omit<Partial<ReadingGoal>, 'progress'> & { progress?: Partial<ReadingGoal['progress']> } = {}): ReadingGoal {
  const { progress, ...rest } = over
  return {
    id: 1,
    metric: 'PAGES',
    period: 'MONTHLY',
    target_value: 600,
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    is_archived: false,
    created_at: '',
    updated_at: '',
    ...rest,
    progress: { current: 76, target: 600, percent: 13, is_complete: false, is_current_window: true, days_remaining: 29, ...progress },
  }
}

describe('goal pace', () => {
  it('counts both ends of the window', () => {
    expect(windowDays(goal())).toBe(31)
    expect(windowDays(goal({ start_date: '2026-11-30', end_date: '2026-12-06' }))).toBe(7)
  })

  it('expects nothing on the first day and the share of finished days afterwards', () => {
    expect(expectedShare(goal({ progress: { days_remaining: 31 } }))).toBe(0)
    expect(expectedShare(goal({ progress: { days_remaining: 29 } }))).toBeCloseTo(2 / 31)
  })

  it('is on pace when done, on the first day, or at/above the even-pace share', () => {
    expect(isOnPace(goal({ progress: { is_complete: true } }))).toBe(true)
    expect(isOnPace(goal({ progress: { current: 0, days_remaining: 31 } }))).toBe(true)
    expect(isOnPace(goal({ progress: { current: 76, days_remaining: 29 } }))).toBe(true) // 76/600 ≥ 2/31
    expect(isOnPace(goal({ progress: { current: 10, days_remaining: 20 } }))).toBe(false)
    expect(isOnPace(goal({ progress: { is_current_window: false } }))).toBe(false)
  })

  it('has no pace for finished or non-current goals', () => {
    expect(expectedShare(goal({ progress: { is_complete: true } }))).toBeNull()
    expect(expectedShare(goal({ progress: { is_current_window: false } }))).toBeNull()
  })

  it('says what is left per day, and notes when ahead of pace', () => {
    expect(paceSentence(goal())).toBe('Đang đi trước nhịp. Còn 524 trang trong 29 ngày, khoảng 19 trang mỗi ngày.')
    expect(paceSentence(goal({ progress: { current: 10 } }))).toBe('Còn 590 trang trong 29 ngày, khoảng 21 trang mỗi ngày.')
  })

  it('does not split books into daily portions', () => {
    const g = goal({ metric: 'BOOKS', target_value: 2, progress: { current: 0, target: 2, days_remaining: 29 } })
    expect(paceSentence(g)).toBe('Còn 2 cuốn trong 29 ngày.')
  })

  it('celebrates calmly and stays neutral about ended windows', () => {
    expect(paceSentence(goal({ progress: { current: 650, is_complete: true } }))).toBe('Đã đạt mục tiêu, thêm 50 trang so với dự định.')
    expect(paceSentence(goal({ progress: { current: 600, is_complete: true } }))).toBe('Đã đạt mục tiêu của kỳ này.')
    expect(paceSentence(goal({ progress: { is_current_window: false, days_remaining: 0, current: 300 } }))).toBe(
      'Kỳ đã khép lại ở 300 / 600 trang.',
    )
  })
})
