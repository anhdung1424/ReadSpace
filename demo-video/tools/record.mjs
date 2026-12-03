// Records one 1920×1080 clip per narrated scene with Playwright (MS Edge).
// Usage (dev servers running, demo account seeded):  node demo-video/tools/record.mjs [sceneId...]
// Output: public/clips/<scene>.webm + src/clip-offsets.json (seconds to trim from each clip's start).
//
// Every on-screen action waits for its cue in the narration (`cue(sentence, fraction)`), using the
// sentence timings written by tools/tts.py, so the cursor does what the voice is describing.
// Run tts.py first whenever the narration changes.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(path.resolve(ROOT, '../frontend/package.json'))
const { chromium } = require('@playwright/test')

const BASE = 'http://localhost:5173'
// Laid out at the app's design width (1440) and rendered at 4/3 density, so the 1920×1080
// video is sharp while the interface stays readable once framed in the edit.
const SIZE = { width: 1920, height: 1080 }
const VIEW = { width: 1440, height: 810 }
const DPR = 4 / 3
const narration = JSON.parse(fs.readFileSync(path.join(ROOT, 'narration.json'), 'utf8'))
const LEAD = narration.lead ?? 1
const TAIL = narration.tail ?? 1.8
// Seconds the closing scene keeps running under the title card after the narration.
const OUTRO_HOLD = 3
const timings = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/narration-timings.json'), 'utf8'))
const OUT = path.join(ROOT, 'public/clips')
const STATE = path.join(ROOT, 'tools/.auth.json')
const offsetsPath = path.join(ROOT, 'src/clip-offsets.json')
fs.mkdirSync(OUT, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// A visible pointer + click ripple (Playwright recordings don't show the OS cursor).
const CURSOR = `
(() => {
  const install = () => {
    if (document.getElementById('__demo_cursor')) return
    const c = document.createElement('div')
    c.id = '__demo_cursor'
    c.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24"><path d="M4 2l15 9.5-6.6 1.4 3.8 7.3-2.6 1.3-3.8-7.3L5 19z" fill="#fff" stroke="#292f27" stroke-width="1.4" stroke-linejoin="round"/></svg>'
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: 2147483647, pointerEvents: 'none', transform: 'translate(-100px,-100px)', transition: 'transform 40ms linear', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.35))' })
    document.documentElement.appendChild(c)
    addEventListener('mousemove', (e) => { c.style.transform = 'translate(' + (e.clientX - 4) + 'px,' + (e.clientY - 2) + 'px)' }, true)
    addEventListener('mousedown', (e) => {
      const r = document.createElement('div')
      Object.assign(r.style, { position: 'fixed', left: e.clientX - 22 + 'px', top: e.clientY - 22 + 'px', width: '44px', height: '44px', borderRadius: '50%', border: '3px solid #a04e37', zIndex: 2147483646, pointerEvents: 'none', transition: 'transform 450ms ease-out, opacity 450ms ease-out' })
      document.documentElement.appendChild(r)
      requestAnimationFrame(() => { r.style.transform = 'scale(1.8)'; r.style.opacity = '0' })
      setTimeout(() => r.remove(), 500)
    }, true)
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', install)
  else install()
})()`

// Unhurried, eased pointer movement (Playwright's own `steps` moves are near-instant).
const pointer = { x: VIEW.width * 0.72, y: VIEW.height * 0.7 }
async function moveTo(page, x, y, ms = 900) {
  // Driven by the wall clock: on animation-heavy pages each mouse.move takes a while,
  // so a fixed number of steps would run long and push later cues out of sync.
  const from = { ...pointer }
  const t0 = Date.now()
  for (;;) {
    const k = Math.min(1, (Date.now() - t0) / ms)
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
    await page.mouse.move(from.x + (x - from.x) * e, from.y + (y - from.y) * e)
    if (k >= 1) break
    await sleep(12)
  }
  pointer.x = x
  pointer.y = y
}

async function glide(page, target, { ms = 900, pause = 400 } = {}) {
  const box = typeof target === 'object' && 'x' in target ? target : await target.boundingBox()
  if (!box) return
  await moveTo(page, box.x + (box.width ?? 0) / 2, box.y + (box.height ?? 0) / 2, ms)
  await sleep(pause)
}

async function click(page, locator, opts) {
  await glide(page, locator, opts)
  await locator.click()
}

async function smoothScroll(page, to, ms = 3000) {
  await page.evaluate(
    ([to, ms]) =>
      new Promise((done) => {
        const from = scrollY
        const t0 = performance.now()
        const step = (t) => {
          const k = Math.min(1, (t - t0) / ms)
          const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
          scrollTo(0, from + (to - from) * e)
          k < 1 ? requestAnimationFrame(step) : done()
        }
        requestAnimationFrame(step)
      }),
    [to, ms],
  )
}

async function login(browser) {
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: DPR })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/login`)
  await page.getByLabel('Email').fill('demo@readspace.local')
  await page.getByRole('textbox', { name: /Mật khẩu/ }).fill('ReadSpace-demo-2026')
  await page.getByRole('button', { name: 'Đăng nhập' }).last().click()
  await page.waitForURL('**/app**')
  await ctx.storageState({ path: STATE })
  await ctx.close()
}

// Scene scripts: `page` is ready at the start; `cue(i, f)` waits until fraction `f` of sentence `i`.
const SCENES = {
  intro: { url: '/', run: async () => {} },
  cua: {
    url: '/',
    run: async (page, cue) => {
      await cue(1, 0.1)
      await smoothScroll(page, 1500, 6500)
    },
  },
  'hanh-lang': {
    url: '/',
    prepare: async (page) => { await page.evaluate(() => document.getElementById('hanh-lang').scrollIntoView({ block: 'center' })); await sleep(1500) },
    run: async (page, cue) => {
      const books = page.locator('#hanh-lang .bookcase-item a')
      await cue(0, 0.4)
      await glide(page, books.nth(3))
      await cue(1, 0.2)
      await glide(page, books.nth(7))
      await cue(1, 0.75)
      await glide(page, books.nth(12))
      await cue(2, 0.1)
      await glide(page, books.nth(18))
      await cue(2, 0.65)
      await glide(page, books.nth(24))
    },
  },
  'tong-quan': {
    url: '/app',
    run: async (page, cue) => {
      await cue(1, 0.5)
      await glide(page, page.getByRole('link', { name: 'Tiếp tục đọc' }), { ms: 1100 })
      await cue(2, 0)
      await moveTo(page, 1280, 560, 500)
      await smoothScroll(page, 760, 2600)
      await cue(2, 0.8)
      await glide(page, page.locator('#ledger-heading').locator('xpath=../../..').locator('li').nth(1))
    },
  },
  'kham-pha': {
    url: '/app/discover',
    prepare: async (page) => { await page.evaluate(() => scrollTo(0, 210)); await sleep(1200) },
    run: async (page, cue) => {
      const books = page.locator('.bookcase-item a')
      await cue(0, 0.45)
      await glide(page, books.nth(2))
      await cue(1, 0)
      await glide(page, books.nth(9))
      await cue(1, 0.6)
      await glide(page, books.nth(21))
      const tab = page.getByRole('radio', { name: 'Kinh điển' })
      if (await tab.isVisible()) {
        await cue(2, 0.15)
        await smoothScroll(page, 0, 1100)
        await click(page, tab, { pause: 300 })
        await cue(3, 0)
        await click(page, page.getByRole('radio', { name: 'Tất cả' }), { pause: 150 })
        const search = page.getByRole('searchbox').first()
        await click(page, search, { pause: 200 })
        await page.keyboard.type('nguyen nhat anh', { delay: 110 })
        await sleep(900)
        await moveTo(page, 1120, 620, 700)
      }
    },
  },
  'chi-tiet': {
    url: '/app/discover?q=Your%20Name',
    prepare: async (page) => {
      await page.locator('main ul a[href^="/app/books/"]').first().click()
      await page.waitForURL('**/app/books/**')
      await sleep(1600)
    },
    run: async (page, cue) => {
      const book = await page.locator('.book3d-tilt').boundingBox()
      const at = (fx, fy, ms) => moveTo(page, book.x + book.width * fx, book.y + book.height * fy, ms)
      await cue(1, 0)
      await at(0.5, 0.5, 800)
      await at(0.12, 0.25, 1100)
      await sleep(250)
      await at(0.88, 0.75, 1600)
      await sleep(250)
      await at(0.5, 0.4, 900)
      const add = page.getByRole('button', { name: 'Thêm vào thư viện' })
      if (await add.isVisible()) {
        await cue(2, 0.2)
        await click(page, add, { pause: 350 })
      }
    },
  },
  'thu-vien': {
    url: '/app/library',
    run: async (page, cue) => {
      const covers = page.locator('main li.group a')
      await cue(0, 0.35)
      await glide(page, covers.nth(0), { ms: 600, pause: 150 })
      await glide(page, covers.nth(1), { ms: 600, pause: 150 })
      await glide(page, covers.nth(2), { ms: 600, pause: 150 })
      await cue(1, 0)
      await click(page, covers.nth(1))
      await sleep(3800)
      await page.keyboard.press('Escape')
    },
  },
  'phong-doc': {
    url: '/app/reading',
    run: async (page, cue) => {
      await cue(1, 0)
      await click(page, page.getByRole('button', { name: /Circe/ }).first(), { pause: 300 })
      await cue(1, 0.3)
      await click(page, page.getByRole('button', { name: 'Bắt đầu phiên đọc' }), { pause: 300 })
      await page.getByRole('timer').waitFor()
      await cue(2, 0.15)
      await click(page, page.getByRole('button', { name: 'Tạm dừng' }), { pause: 300 })
      await cue(2, 0.65)
      await click(page, page.getByRole('button', { name: 'Tiếp tục' }), { pause: 300 })
      await cue(4, 0)
      await click(page, page.getByRole('button', { name: 'Kết thúc phiên' }), { pause: 300 })
      const field = page.getByLabel('Bạn dừng ở trang nào?')
      await field.waitFor()
      const current = Number(await field.inputValue())
      await sleep(400)
      await field.fill(String(current + 7))
      await cue(4, 0.6)
      await click(page, page.getByRole('button', { name: 'Lưu phiên đọc' }), { pause: 300 })
    },
  },
  'nhat-ky': {
    url: '/app/journal',
    run: async (page, cue) => {
      const hero = page.locator('section[aria-labelledby="featured-quote"]')
      await cue(0, 0.3)
      await glide(page, hero.locator('blockquote'), { ms: 1000 })
      await cue(1, 0.45)
      await glide(page, hero.locator('div[aria-hidden]').last(), { ms: 900 })
      await cue(2, 0)
      await moveTo(page, 1100, 600, 500)
      await smoothScroll(page, 470, 1700)
      await glide(page, page.locator('main article').nth(0), { ms: 600, pause: 100 })
      await cue(2, 0.62)
      await click(page, page.getByRole('button', { name: 'Chỉ xem ghi chép về Circe' }), { ms: 800, pause: 200 })
      await cue(3, 0.1)
      await moveTo(page, 1000, 520, 600)
      await smoothScroll(page, 0, 2200)
    },
  },
  'muc-tieu': {
    url: '/app/goals',
    run: async (page, cue) => {
      const hero = page.locator('section[aria-labelledby="goals-overview"]')
      await cue(0, 0.55)
      await glide(page, page.getByRole('button', { name: 'Tạo mục tiêu' }), { ms: 1000 })
      await cue(1, 0)
      await glide(page, hero.locator('svg'), { ms: 1000, pause: 300 })
      await cue(1, 0.55)
      const legend = hero.locator('li')
      await glide(page, legend.nth(0), { ms: 700, pause: 150 })
      await glide(page, legend.nth(1), { ms: 450, pause: 150 })
      await glide(page, legend.nth(2), { ms: 450, pause: 150 })
      await cue(2, 0)
      await moveTo(page, 1100, 600, 400)
      await smoothScroll(page, 560, 2200)
      const rows = page.locator('main li.float-row')
      await glide(page, rows.nth(0), { ms: 700, pause: 300 })
      await cue(2, 0.75)
      await glide(page, rows.nth(1), { ms: 700 })
      await cue(3, 0.2)
      await glide(page, rows.nth(2), { ms: 800 })
    },
  },
  'thong-ke': {
    url: '/app/insights',
    // The all-time view: a full monthly chart and the shelf of finished books.
    prepare: async (page) => {
      await page.getByRole('radio', { name: 'Tất cả' }).click()
      await sleep(1800)
    },
    run: async (page, cue) => {
      await cue(0, 0.3)
      await glide(page, page.locator('#stats-hero').locator('xpath=..').locator('p').first(), { ms: 1000 })
      await cue(1, 0)
      await moveTo(page, 1100, 650, 400)
      await smoothScroll(page, 330, 1800)
      await glide(page, page.locator('#highlights-heading').locator('xpath=..').locator('li').nth(1))
      await cue(2, 0)
      await smoothScroll(page, 760, 2200)
      await glide(page, page.locator('figure').filter({ hasText: 'Lịch đọc' }).locator('[role=img]'), { ms: 900 })
      await cue(3, 0)
      await moveTo(page, 1100, 650, 300)
      await smoothScroll(page, 1400, 1700)
      const spines = page.locator('section[aria-labelledby="completed-heading"] li a')
      await glide(page, spines.nth(1), { ms: 600, pause: 350 })
      await glide(page, spines.nth(3), { ms: 500, pause: 350 })
      await cue(3, 0.72)
      await glide(page, page.locator('section[aria-labelledby="completed-heading"] h3'), { ms: 800 })
    },
  },
  ket: {
    url: '/',
    prepare: async (page) => { await page.evaluate(() => document.getElementById('the-thu-vien').scrollIntoView({ block: 'center' })); await sleep(1600) },
    run: async (page, cue) => {
      await cue(0, 0.2)
      await glide(page, page.locator('.library-card-3d'), { ms: 1200, pause: 1800 })
      await moveTo(page, 300, 460, 1200)
    },
  },
}

const browser = await chromium.launch({ channel: 'msedge' })
await login(browser)
const offsets = fs.existsSync(offsetsPath) ? JSON.parse(fs.readFileSync(offsetsPath, 'utf8')) : {}
const only = process.argv.slice(2)

for (const [id, scene] of Object.entries(SCENES)) {
  if (only.length && !only.includes(id)) continue
  const narr = timings[id] ?? { duration: 6, captions: [] }
  const target = LEAD + narr.duration + TAIL + 0.8 + (id === 'ket' ? OUTRO_HOLD : 0)
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: DPR, storageState: STATE, recordVideo: { dir: OUT, size: SIZE } })
  await ctx.addInitScript(CURSOR)
  const t0 = Date.now()
  const page = await ctx.newPage()
  await page.goto(BASE + scene.url)
  await page.waitForLoadState('networkidle').catch(() => {})
  await sleep(1200)
  if (scene.prepare) await scene.prepare(page)
  pointer.x = VIEW.width * 0.72
  pointer.y = VIEW.height * 0.7
  await page.mouse.move(pointer.x, pointer.y)
  const ready = (Date.now() - t0) / 1000
  // The edit starts this clip at `ready`, and the voice comes in LEAD seconds later.
  const cue = async (i, f = 0) => {
    const c = narr.captions[Math.min(i, narr.captions.length - 1)]
    if (!c) return
    const at = LEAD + (c.startMs + f * (c.endMs - c.startMs)) / 1000
    const late = (Date.now() - t0) / 1000 - ready - at
    if (late < 0) await sleep(-late * 1000)
    else if (late > 0.5) console.warn(`  ${id}: cue ${i}/${f} reached ${late.toFixed(1)}s late`)
  }
  await scene.run(page, cue)
  const spent = (Date.now() - t0) / 1000 - ready
  if (spent < target) await sleep((target - spent) * 1000)
  await ctx.storageState({ path: STATE }) // carry the rotated refresh cookie to the next scene
  const video = page.video()
  await ctx.close()
  const file = path.join(OUT, `${id}.webm`)
  fs.rmSync(file, { force: true })
  fs.renameSync(await video.path(), file)
  offsets[id] = { trim: Number(ready.toFixed(2)), length: Number(((Date.now() - t0) / 1000).toFixed(2)), action: Number(spent.toFixed(2)) }
  fs.writeFileSync(offsetsPath, JSON.stringify(offsets, null, 1))
  console.log(`${id}: ready ${ready.toFixed(1)}s, action ${spent.toFixed(1)}s (target ${target.toFixed(1)}s)`)
}
await browser.close()
fs.rmSync(STATE, { force: true })
console.log('done')
