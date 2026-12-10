import { expect, test, type Page } from '@playwright/test'

const PASSWORD = 'Doc-sach-moi-ngay-26'

async function register(page: Page, name: string) {
  const email = `e2e.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.com`
  await page.goto('/register')
  await page.getByLabel('Tên hiển thị').fill(name)
  await page.getByLabel('Email').fill(email)
  await page.getByRole('textbox', { name: 'Mật khẩu' }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click()
  await expect(page).toHaveURL(/\/app$/)
  return email
}

async function addBookAsReading(page: Page, query: string) {
  await page.goto(`/app/discover?q=${encodeURIComponent(query)}`)
  await expect(page.getByText('1 cuốn sách')).toBeVisible()
  await page.locator('main ul a[href^="/app/books/"]').first().click()
  await page.getByLabel('Trạng thái ban đầu').selectOption({ label: 'Đang đọc' })
  await page.getByRole('button', { name: 'Thêm vào thư viện' }).click()
  await expect(page.getByRole('link', { name: 'Mở trong thư viện' })).toBeVisible()
}

function timer(page: Page) {
  return page.getByRole('timer')
}

test('E2E-01 new user core loop: register → add → read → pause → refresh → resume → finish', async ({ page }) => {
  await register(page, 'Người Đọc Thử')

  // New user sees first steps to take, not invented numbers.
  await expect(page.getByRole('heading', { name: 'Ba bước để bắt đầu' })).toBeVisible()
  await expect(page.getByText('Đã xong 0/3')).toBeVisible()

  await addBookAsReading(page, 'Project Hail Mary')

  // Start a session from the Reading Room.
  await page.goto('/app/reading')
  await expect(page.getByRole('heading', { name: 'Project Hail Mary' })).toBeVisible()
  await page.getByLabel('Bắt đầu từ trang').fill('10')
  await page.getByRole('button', { name: 'Bắt đầu phiên đọc' }).click()
  await expect(timer(page)).toBeVisible()
  await page.waitForTimeout(2500)

  // Pause, then refresh: the paused session and its time survive.
  await page.getByRole('button', { name: 'Tạm dừng' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Đang tạm dừng' })).toBeVisible()
  const pausedValue = await timer(page).textContent()
  expect(pausedValue).not.toBe('00:00:00')
  await page.reload()
  await expect(timer(page)).toHaveText(pausedValue!)
  await page.waitForTimeout(1500)
  await expect(timer(page)).toHaveText(pausedValue!) // paused time does not count

  // Resume and finish with an ending page.
  await page.getByRole('button', { name: 'Tiếp tục' }).click()
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Kết thúc phiên' }).click()
  await page.getByLabel('Bạn dừng ở trang nào?').fill('35')
  await page.getByRole('button', { name: 'Lưu phiên đọc' }).click()

  await expect(page.getByRole('heading', { name: 'Phiên đọc đã được lưu' })).toBeVisible()
  const summary = page.locator('dl')
  await expect(summary).toContainText('25') // pages read = 35 - 10

  // Progress is updated on the library record.
  await page.goto('/app/library?view=list')
  await expect(page.getByText(/Trang 35 \/ \d+/)).toBeVisible()
  // Shelf view shows the same book as a spine with its progress in the accessible name.
  await page.goto('/app/library')
  await expect(page.getByRole('link', { name: /Project Hail Mary — .* — Đang đọc — \d+%/ })).toBeVisible()

  // Dashboard reflects real activity.
  await page.goto('/app')
  await expect(page.getByRole('heading', { name: 'Sổ hoạt động' })).toBeVisible()
  await expect(page.getByText('Đã đọc', { exact: true }).first()).toBeVisible()
})

test('E2E-02 journal privacy: another reader cannot open my entry', async ({ page, browser }) => {
  await register(page, 'Chủ Nhật Ký')
  await addBookAsReading(page, 'Klara and the Sun')
  await page.goto('/app/journal/new')
  // The reader's only library book (its display title may be the Vietnamese edition's).
  await page.getByLabel('Gắn với sách').selectOption({ index: 1 })
  await page.getByLabel('Tiêu đề').fill('Về sự chú ý')
  await page.getByLabel('Nội dung').fill('Một suy nghĩ riêng tư.')
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect(page).toHaveURL(/\/app\/journal\/\d+$/)
  const entryUrl = new URL(page.url()).pathname

  const other = await browser.newContext()
  const otherPage = await other.newPage()
  await register(otherPage, 'Người Khác')
  await otherPage.goto(entryUrl)
  await expect(otherPage.getByRole('heading', { name: 'Trang này không có trong kệ sách' })).toBeVisible()
  await expect(otherPage.getByText('Một suy nghĩ riêng tư.')).toHaveCount(0)
  await other.close()

  // Owner can still read and edit it.
  await page.goto(entryUrl)
  await expect(page.getByText('Một suy nghĩ riêng tư.')).toBeVisible()
  await page.getByRole('link', { name: 'Sửa' }).click()
  await page.getByLabel('Nội dung').fill('Một suy nghĩ riêng tư, đã sửa.')
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByText('Một suy nghĩ riêng tư, đã sửa.')).toBeVisible()
})

test('E2E-03 goal progress counts completed sessions but not cancelled ones', async ({ page }) => {
  await register(page, 'Người Đặt Mục Tiêu')
  await addBookAsReading(page, 'The Martian')

  await page.goto('/app/goals')
  await page.getByRole('button', { name: 'Tạo mục tiêu' }).first().click()
  await page.getByRole('radio', { name: 'Trang' }).click()
  await page.getByRole('radio', { name: 'Hằng tháng' }).click()
  await page.getByLabel(/Mục tiêu \(trang\)/).fill('100')
  await page.getByRole('dialog').getByRole('button', { name: 'Tạo mục tiêu' }).click()
  await expect(page.getByText('100 trang mỗi tháng').first()).toBeVisible()

  // Completed session: 0 → 30
  await page.goto('/app/reading')
  await page.getByLabel('Bắt đầu từ trang').fill('0')
  await page.getByRole('button', { name: 'Bắt đầu phiên đọc' }).click()
  await page.getByRole('button', { name: 'Kết thúc phiên' }).click()
  await page.getByLabel('Bạn dừng ở trang nào?').fill('30')
  await page.getByRole('button', { name: 'Lưu phiên đọc' }).click()
  await expect(page.getByRole('heading', { name: 'Phiên đọc đã được lưu' })).toBeVisible()

  // Cancelled session does not count.
  await page.getByRole('button', { name: 'Bắt đầu phiên đọc' }).click()
  await page.getByRole('button', { name: 'Bắt đầu phiên đọc' }).click()
  await page.getByRole('button', { name: 'Huỷ phiên' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Huỷ phiên' }).click()
  await expect(page.getByRole('button', { name: 'Bắt đầu phiên đọc' })).toBeVisible()

  await page.goto('/app/goals')
  await expect(page.getByRole('progressbar', { name: /100 trang mỗi tháng: 30 \/ 100/ })).toBeVisible()
})

test('E2E-04 guest browsing and empty/failure-safe catalog', async ({ page }) => {
  await page.goto('/discover')
  await expect(page.getByRole('heading', { name: 'Khám phá', level: 1 })).toBeVisible()
  await page.getByLabel('Tìm sách').fill('zzzzqqq')
  await expect(page.getByRole('heading', { name: 'Không tìm thấy cuốn nào' })).toBeVisible()

  // Guest "save" goes through login and returns to the book.
  await page.goto('/discover?q=Dune')
  await page.locator('main ul a[href^="/books/"]').first().click()
  await page.getByRole('button', { name: 'Thêm vào thư viện' }).click()
  await expect(page).toHaveURL(/\/login\?next=%2Fbooks%2F\d+&intent=save/)
  await expect(page.getByText('Đăng nhập để lưu sách vào thư viện của bạn.')).toBeVisible()

  // No broken images anywhere on the shelf.
  await page.goto('/discover')
  await page.waitForLoadState('networkidle')
  const broken = await page.locator('img').evaluateAll((imgs) =>
    (imgs as HTMLImageElement[]).filter((img) => img.complete && img.naturalWidth === 0 && img.loading !== 'lazy').length,
  )
  expect(broken).toBe(0)
})
