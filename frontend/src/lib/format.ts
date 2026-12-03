export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ')
}

const numberFmt = new Intl.NumberFormat('vi-VN')

export function formatNumber(n: number): string {
  return numberFmt.format(n)
}

/** 3725 -> "01:02:05" (always hh:mm:ss for a stable timer width). */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return [h, m, sec].map((v) => String(v).padStart(2, '0')).join(':')
}

/** Human duration: 45 -> "45 giây", 125 -> "2 phút", 3900 -> "1 giờ 5 phút". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  if (s < 60) return `${s} giây`
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (h === 0) return `${m} phút`
  return m === 0 ? `${h} giờ` : `${h} giờ ${m} phút`
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${formatNumber(minutes)} phút`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m === 0 ? `${formatNumber(h)} giờ` : `${formatNumber(h)} giờ ${m} phút`
}

export function formatDate(iso: string, timeZone?: string, opts: Intl.DateTimeFormatOptions = {}): string {
  return new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'long', year: 'numeric', timeZone, ...opts }).format(
    new Date(iso),
  )
}

export function formatDateTime(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat('vi-VN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(new Date(iso))
}

export function formatTime(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone }).format(new Date(iso))
}

/** Date-only strings ("2026-12-01") are calendar dates: format them without shifting timezones. */
export function formatCalendarDate(dateStr: string, opts: Intl.DateTimeFormatOptions = {}): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'numeric', timeZone: 'UTC', ...opts }).format(
    new Date(Date.UTC(y, m - 1, d)),
  )
}

export function relativeTime(iso: string): string {
  const diff = (new Date(iso).getTime() - Date.now()) / 1000
  const rtf = new Intl.RelativeTimeFormat('vi', { numeric: 'auto' })
  const abs = Math.abs(diff)
  if (abs < 60) return 'vừa xong'
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  if (abs < 86400 * 7) return rtf.format(Math.round(diff / 86400), 'day')
  return formatDate(iso)
}

/** "YYYY", "YYYY-MM" or "YYYY-MM-DD" from the catalog, without inventing parts. */
export function formatPublishedDate(value: string | undefined): string {
  if (!value) return ''
  const [y, m, d] = value.split('-')
  if (d) return `${Number(d)}/${Number(m)}/${y}`
  if (m) return `Tháng ${Number(m)}/${y}`
  return y
}

const languageNames = new Intl.DisplayNames(['vi'], { type: 'language' })

export function languageName(code: string): string {
  if (!code) return ''
  try {
    const name = languageNames.of(code) ?? code
    return name.charAt(0).toUpperCase() + name.slice(1)
  } catch {
    return code
  }
}

export function authorNames(authors: { name: string }[] | string[]): string {
  return authors.map((a) => (typeof a === 'string' ? a : a.name)).join(', ')
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0][0]
  const last = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return (first + last).toUpperCase()
}
