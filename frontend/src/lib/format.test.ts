import { describe, expect, it } from 'vitest'

import { periodWindow } from '@/features/goals/api'

import { formatClock, formatDuration, formatPublishedDate, initials } from './format'

describe('formatClock', () => {
  it('always renders hh:mm:ss for a stable timer width', () => {
    expect(formatClock(0)).toBe('00:00:00')
    expect(formatClock(65)).toBe('00:01:05')
    expect(formatClock(3725)).toBe('01:02:05')
  })
  it('never shows negative time', () => {
    expect(formatClock(-5)).toBe('00:00:00')
  })
})

describe('formatDuration', () => {
  it('uses human Vietnamese units', () => {
    expect(formatDuration(45)).toBe('45 giây')
    expect(formatDuration(125)).toBe('2 phút')
    expect(formatDuration(3600)).toBe('1 giờ')
    expect(formatDuration(3900)).toBe('1 giờ 5 phút')
  })
})

describe('formatPublishedDate', () => {
  it('does not invent missing month or day', () => {
    expect(formatPublishedDate('1999')).toBe('1999')
    expect(formatPublishedDate('2003-07')).toBe('Tháng 7/2003')
    expect(formatPublishedDate('2011-12-25')).toBe('25/12/2011')
    expect(formatPublishedDate('')).toBe('')
  })
})

describe('initials', () => {
  it('uses first and last word', () => {
    expect(initials('Nguyễn Văn Lan')).toBe('NL')
    expect(initials('Minh')).toBe('M')
  })
})

describe('periodWindow', () => {
  it('aligns weeks to Monday–Sunday', () => {
    // 2026-12-02 is a Wednesday
    expect(periodWindow('WEEKLY', '2026-12-02')).toEqual({ start: '2026-11-30', end: '2026-12-06' })
    expect(periodWindow('WEEKLY', '2026-12-06')).toEqual({ start: '2026-11-30', end: '2026-12-06' })
    expect(periodWindow('WEEKLY', '2026-12-02', 1)).toEqual({ start: '2026-12-07', end: '2026-12-13' })
  })
  it('aligns months to the first and last day, across year boundaries', () => {
    expect(periodWindow('MONTHLY', '2026-02-14')).toEqual({ start: '2026-02-01', end: '2026-02-28' })
    expect(periodWindow('MONTHLY', '2026-12-31', 1)).toEqual({ start: '2027-01-01', end: '2027-01-31' })
  })
})
