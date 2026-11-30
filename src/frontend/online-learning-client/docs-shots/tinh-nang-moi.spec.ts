import { test, type Page } from '@playwright/test'
import { accounts, login, registerStudent } from '../e2e/helpers'
import { frame, settle } from './frame'

/**
 * Ảnh màn hình các tính năng bổ sung (anh-54 … anh-71) cho Chương 3 báo cáo đồ án:
 * giao diện mới, đơn vị liên kết, khóa học theo lớp, lịch học, quảng cáo, chat tư vấn, thông báo, hồ sơ năng lực, kiểm duyệt.
 * Chạy: npx playwright test -c playwright.docs.config.ts docs-shots/tinh-nang-moi.spec.ts
 */
const failures: string[] = []
async function shot(name: string, fn: () => Promise<void>) {
  try { await test.step(name, fn) } catch (e) { failures.push(`${name}: ${(e as Error).message.split('\n')[0]}`) }
}
async function go(page: Page, url: string) { await page.goto(url); await settle(page) }
const IELTS = '/khoa-hoc/luyen-noi-ielts-speaking-lop-truc-tuyen-buoi-toi'

test('chụp ảnh tính năng bổ sung', async ({ page, browser }) => {
  // ---------- Khách ----------
  await shot('54 trang chủ', async () => { await go(page, '/'); await page.waitForTimeout(1500); await frame(page, '54-trang-chu-moi') })
  await shot('55 lớp sắp khai giảng', async () => {
    await page.getByRole('heading', { name: 'Lớp sắp khai giảng' }).scrollIntoViewIfNeeded(); await page.mouse.wheel(0, -120); await settle(page)
    await frame(page, '55-lop-sap-khai-giang')
  })
  await shot('56 banner quảng cáo', async () => {
    await page.getByRole('region', { name: 'Ưu đãi từ đối tác' }).scrollIntoViewIfNeeded(); await page.mouse.wheel(0, -200); await settle(page)
    await frame(page, '56-banner-quang-cao')
  })
  await shot('57 đơn vị đào tạo', async () => { await go(page, '/don-vi'); await frame(page, '57-don-vi-dao-tao') })
  await shot('58 khóa học theo lớp', async () => {
    await go(page, IELTS)
    await page.getByRole('heading', { name: 'Lịch khai giảng' }).scrollIntoViewIfNeeded(); await page.mouse.wheel(0, -260); await settle(page)
    await frame(page, '58-khoa-hoc-theo-lop')
  })
  await shot('59 chat tư vấn khách', async () => {
    await go(page, '/khoa-hoc')
    await page.getByRole('region', { name: 'Liên hệ EduViet' }).getByRole('button', { name: /Chat với tư vấn viên/ }).click()
    const panel = page.getByRole('dialog', { name: 'Chat với tư vấn viên' })
    await panel.getByLabel('Tên của bạn').fill('Chị Thu Hà')
    await panel.getByLabel(/Số điện thoại hoặc email/).fill('0912 345 678')
    await panel.getByLabel('Nội dung cần tư vấn').fill('Lớp IELTS Speaking buổi tối còn chỗ không ạ?')
    await panel.getByRole('button', { name: 'Bắt đầu chat' }).click()
    await panel.getByText(/Cảm ơn bạn đã liên hệ EduViet/).waitFor()
    await settle(page); await frame(page, '59-chat-tu-van-khach')
  })

  // ---------- Học viên: đăng ký lớp, lịch học, hồ sơ, thông báo ----------
  const sctx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  const s = await sctx.newPage()
  await shot('60 lịch học', async () => {
    await registerStudent(s, 'Nguyễn Thu Hà')
    await go(s, IELTS)
    const card = s.getByRole('complementary', { name: 'Mua khóa học' }).filter({ visible: true })
    await card.getByRole('button', { name: 'Đăng ký lớp' }).click()
    await s.getByLabel(/Kênh thanh toán thử nghiệm/).check()
    await s.getByRole('button', { name: 'Đặt hàng và thanh toán' }).click()
    await s.waitForURL(/\/thanh-toan\/ket-qua/)
    await go(s, `/hoc${IELTS.replace('/khoa-hoc', '')}/lich-hoc`)
    await s.waitForTimeout(800); await frame(s, '60-lich-hoc-hoc-vien')
  })
  // Học hết một khóa miễn phí và đạt bài kiểm tra để hồ sơ năng lực có khóa hoàn thành, chứng chỉ, thành tích
  await shot('hoàn thành khóa miễn phí', async () => {
    await go(s, '/khoa-hoc/ky-nang-thuyet-trinh-chuyen-nghiep')
    await s.getByRole('button', { name: 'Đăng ký học miễn phí' }).click()
    await s.getByRole('button', { name: 'Hoàn tất đăng ký' }).click()
    await s.getByRole('heading', { name: 'Đăng ký thành công' }).waitFor()
    await go(s, '/hoc/ky-nang-thuyet-trinh-chuyen-nghiep')
    const outline = s.getByRole('complementary', { name: 'Nội dung khóa học' })
    const lessons = outline.locator('a[href*="/bai/"]')
    await lessons.first().waitFor()
    const count = await lessons.count()
    for (let i = 0; i < count; i++) {
      await lessons.nth(i).click()
      await s.getByRole('button', { name: 'Đánh dấu hoàn thành' }).click()
      await s.getByRole('button', { name: 'Đã hoàn thành' }).waitFor()
    }
    await outline.getByRole('link', { name: /Bài kiểm tra cuối khóa/ }).click()
    await s.getByRole('button', { name: 'Bắt đầu làm bài' }).click()
    const qs = s.locator('main fieldset')
    const total = await qs.count()
    for (let i = 0; i < total; i++) {
      const q = qs.nth(i)
      const m = ((await q.locator('legend').innerText()) ?? '').match(/"([^"]+)"\?/)
      await q.getByLabel(m ? m[1] : 'Đúng', { exact: true }).check()
    }
    await s.getByRole('button', { name: 'Nộp bài' }).click()
    await s.getByText('Đạt — lượt 1').waitFor()
  })
  await shot('61 hồ sơ cá nhân', async () => {
    await go(s, '/tai-khoan')
    await s.getByLabel('Chức danh').fill('Nhân viên kinh doanh, đang luyện IELTS')
    await s.getByLabel('Giới thiệu bản thân').fill('2 năm kinh nghiệm bán hàng B2B. Đang nâng cao kỹ năng thuyết trình và tiếng Anh giao tiếp để làm việc với khách hàng quốc tế.')
    await s.getByRole('button', { name: 'Lưu thay đổi' }).click()
    await s.getByText('Đã cập nhật thông tin cá nhân').waitFor()
    await s.getByRole('tab', { name: 'Hồ sơ năng lực' }).click()
    await s.getByLabel('Nơi sống, làm việc').fill('TP. Vĩnh Long')
    const skill = s.getByLabel(/^Kỹ năng/)
    for (const k of ['Thuyết trình', 'Giao tiếp tiếng Anh', 'Bán hàng B2B', 'Excel']) { await skill.fill(k); await skill.press('Enter') }
    await s.getByLabel('Mục tiêu học tập, nghề nghiệp').fill('Đạt IELTS 6.5 và trở thành chuyên viên kinh doanh quốc tế')
    await s.getByLabel('LinkedIn').fill('https://linkedin.com/in/nguyen-thu-ha-demo')
    await s.getByRole('checkbox', { name: 'Công khai hồ sơ năng lực' }).click({ force: true })
    await s.getByRole('button', { name: 'Lưu hồ sơ năng lực' }).click()
    await s.getByText('Đã lưu. Hồ sơ năng lực đang công khai.').waitFor()
    await s.evaluate(() => window.scrollTo(0, 0)); await settle(s); await frame(s, '61-ho-so-ca-nhan')
  })
  await shot('62 hồ sơ năng lực', async () => { await go(s, '/hoc-vien/ho-so'); await s.waitForTimeout(800); await frame(s, '62-ho-so-nang-luc') })
  await shot('63 thành tích', async () => {
    await s.getByRole('heading', { name: /Thành tích/ }).scrollIntoViewIfNeeded(); await s.mouse.wheel(0, -100); await settle(s)
    await frame(s, '63-thanh-tich')
  })

  // ---------- Quản trị ----------
  const actx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  const a = await actx.newPage()
  await login(a, accounts.admin, undefined, '/quan-tri')
  await shot('64 chat tư vấn admin', async () => {
    await go(a, '/quan-tri/chat-tu-van')
    await a.getByRole('button', { name: /Chị Thu Hà/ }).click(); await settle(a)
    await a.getByLabel('Trả lời Chị Thu Hà').fill('Dạ lớp K15 tối thứ 2, 4, 6 còn chỗ ạ. Chị đăng ký trên trang khóa học nhé!')
    await a.getByRole('button', { name: 'Gửi', exact: true }).click(); await settle(a)
    await frame(a, '64-quan-tri-chat-tu-van')
  })
  await shot('65 thông báo học viên', async () => {
    // Admin gửi thông báo → học viên mẫu nhận popup ngay
    await go(a, '/quan-tri/thong-bao')
    await a.getByLabel('Tiêu đề').fill('Lịch nghỉ Tết Dương lịch')
    await a.getByLabel('Nội dung').fill('Các lớp trực tuyến nghỉ ngày 01/01, học bù vào Chủ nhật tuần sau. Chúc các bạn năm mới vui vẻ!')
    await a.getByRole('button', { name: 'Gửi thông báo' }).click()
    await a.getByRole('dialog', { name: 'Xác nhận gửi thông báo' }).getByRole('button', { name: 'Gửi ngay' }).click()
    await s.getByText('Lịch nghỉ Tết Dương lịch').first().waitFor({ timeout: 10_000 })
    await go(s, '/hoc-vien/thong-bao'); await frame(s, '65-thong-bao-hoc-vien')
  })
  const adminPages: [string, string][] = [
    ['66-quan-tri-lop-hoc', '/quan-tri/lop-hoc'],
    ['67-quan-tri-don-vi', '/quan-tri/don-vi'],
    ['68-quan-tri-quang-cao', '/quan-tri/quang-cao'],
    ['69-quan-tri-bao-cao-vi-pham', '/quan-tri/bao-cao-vi-pham'],
    ['70-quan-tri-trang-noi-dung', '/quan-tri/trang-noi-dung'],
  ]
  for (const [file, url] of adminPages) await shot(file, async () => { await go(a, url); await a.waitForTimeout(500); await frame(a, file) })

  // ---------- Giảng viên: quản lý lớp ----------
  const tctx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  const t = await tctx.newPage()
  await shot('71 giảng viên lớp học', async () => {
    await login(t, 'lan.ielts@eduviet.local', undefined, '/giang-day/khoa-hoc')
    await go(t, '/giang-day/khoa-hoc')
    await t.getByRole('link').filter({ hasText: 'Luyện nói IELTS Speaking' }).click(); await settle(t)
    await t.getByRole('tab', { name: 'Lớp học' }).click(); await settle(t)
    await frame(t, '71-giang-vien-lop-hoc')
  })

  await Promise.all([sctx.close(), actx.close(), tctx.close()])
  if (failures.length) console.log('Ảnh chưa chụp được:\n' + failures.join('\n'))
})
