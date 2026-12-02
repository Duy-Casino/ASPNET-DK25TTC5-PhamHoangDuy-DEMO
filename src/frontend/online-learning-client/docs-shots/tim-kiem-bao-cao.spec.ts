import { test, type Page } from '@playwright/test'
import { accounts, login } from '../e2e/helpers'
import { frame, settle } from './frame'

/**
 * Ảnh anh-72 … anh-74 cho mục tìm kiếm tương đối và báo cáo thống kê (Chương 3 báo cáo đồ án).
 * Chạy: npx playwright test -c playwright.docs.config.ts docs-shots/tim-kiem-bao-cao.spec.ts
 */
const failures: string[] = []
async function shot(name: string, fn: () => Promise<void>) {
  try { await test.step(name, fn) } catch (e) { failures.push(`${name}: ${(e as Error).message.split('\n')[0]}`) }
}
async function go(page: Page, url: string) { await page.goto(url); await settle(page) }

test('chụp ảnh tìm kiếm tương đối và báo cáo', async ({ page, browser }) => {
  page.setDefaultTimeout(30_000)

  // Gõ không dấu, chữ thường: "thuyet trinh" vẫn ra "Kỹ năng thuyết trình chuyên nghiệp"
  await shot('72 kết quả tìm không dấu', async () => {
    await go(page, '/khoa-hoc')
    await page.getByRole('button', { name: 'Mở tìm kiếm' }).click()
    const box = page.getByRole('combobox', { name: 'Tìm khóa học' })
    await box.fill('thuyet trinh')
    await box.press('Enter')
    await page.waitForURL(/keyword=/)
    await settle(page)
    await page.getByRole('link', { name: /Kỹ năng thuyết trình chuyên nghiệp/ }).first().waitFor()
    await page.evaluate(() => window.scrollTo(0, 125)); await page.waitForTimeout(500)
    await frame(page, '72-tim-kiem-tuong-doi')
  })

  // Gợi ý khi gõ: tên giảng viên không dấu, chữ thường
  await shot('73 gợi ý tìm kiếm', async () => {
    await go(page, '/khoa-hoc')
    await page.getByRole('button', { name: 'Mở tìm kiếm' }).click()
    const box = page.getByRole('combobox', { name: 'Tìm khóa học' })
    await box.pressSequentially('pham quang', { delay: 60 })
    await page.getByRole('listbox', { name: 'Gợi ý tìm kiếm' }).getByRole('option').first().waitFor()
    await page.waitForTimeout(800)
    await frame(page, '73-goi-y-tim-kiem')
  })

  // Báo cáo thống kê của quản trị viên
  const actx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  const a = await actx.newPage()
  a.setDefaultTimeout(30_000)
  await shot('74 báo cáo quản trị', async () => {
    await login(a, accounts.admin, undefined, '/quan-tri')
    await go(a, '/quan-tri/bao-cao')
    await a.getByRole('button', { name: '12 tháng' }).click().catch(() => {})
    await settle(a)
    await a.getByText('Doanh thu theo tháng').waitFor()
    await a.waitForTimeout(1200)
    await frame(a, '74-quan-tri-bao-cao')
  })

  await actx.close()
  if (failures.length) console.log(`Ảnh chưa chụp được:\n${failures.join('\n')}`)
})
