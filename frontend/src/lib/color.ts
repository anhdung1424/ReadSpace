/**
 * Color helpers for cover-derived surfaces (spines, tinted backgrounds).
 * The cover's dominant color is precomputed server-side; these helpers keep the
 * derived colors within a readable, warm range.
 */

const FALLBACKS = ['#a85e45', '#70745b', '#3d3832', '#854632', '#9a7a45', '#5d6b6e', '#7b5a4f']

export function hashString(text: string): number {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0
  return h
}

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return [h / 6, s, l]
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l * 255, l * 255, l * 255]
  const hue = (p: number, q: number, t: number) => {
    if (t < 0) t += 1
    if (t > 1) t -= 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  return [hue(p, q, h + 1 / 3) * 255, hue(p, q, h) * 255, hue(p, q, h - 1 / 3) * 255]
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const c = [r, g, b].map((v) => {
    const x = v / 255
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}

function contrast(a: [number, number, number], b: [number, number, number]): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** The book's base color: cover-derived when known, otherwise a stable warm fallback. */
export function bookColor(coverColor: string | undefined | null, title: string): string {
  return coverColor && hexToRgb(coverColor) ? coverColor : FALLBACKS[hashString(title) % FALLBACKS.length]
}

/** Spine color: same hue, lightness clamped so cloth texture and gilt lines stay visible. */
export function spineColor(base: string): string {
  const rgb = hexToRgb(base)
  if (!rgb) return base
  const [h, s, l] = rgbToHsl(...rgb)
  const [r, g, b] = hslToRgb(h, Math.min(s, 0.62), Math.min(0.58, Math.max(0.2, l)))
  return rgbToHex(r, g, b)
}

const INK: [number, number, number] = [38, 35, 31]
const PAPER: [number, number, number] = [255, 250, 240]

/** Text color with the better WCAG contrast on the given background. */
export function readableTextOn(background: string): string {
  const rgb = hexToRgb(background)
  if (!rgb) return '#fffaf0'
  return contrast(rgb, PAPER) >= contrast(rgb, INK) ? '#fffaf0' : '#26231f'
}

/** Soft tint of the cover color over paper, for page backgrounds. */
export function tintOverPaper(base: string, amount = 0.2): string {
  const rgb = hexToRgb(base)
  if (!rgb) return '#f4efe6'
  const paper: [number, number, number] = [244, 239, 230]
  const [h, s] = rgbToHsl(...rgb)
  // Desaturate strong covers so the page stays calm.
  const [r, g, b] = hslToRgb(h, Math.min(s, 0.45), rgbToHsl(...rgb)[2])
  return rgbToHex(...paper.map((p, i) => p + ([r, g, b][i] - p) * amount) as [number, number, number])
}

/** Spine thickness in px from page count (unknown → a typical paperback). */
export function spineWidth(pageCount: number | null | undefined, scale = 1): number {
  const pages = pageCount ?? 280
  // Minimum 24px keeps every spine a WCAG 2.5.8 sized target.
  return Math.round(Math.min(46, Math.max(24, 14 + pages / 18)) * scale)
}
