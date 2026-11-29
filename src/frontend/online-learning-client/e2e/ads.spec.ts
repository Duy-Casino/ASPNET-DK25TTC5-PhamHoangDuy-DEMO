import { expect, test } from '@playwright/test'
import { accounts, login } from './helpers'

test.describe('Banner quảng cáo', () => {
  test('banner hiện đúng vị trí có nhãn quảng cáo, đóng được; Admin thêm banner và xem thống kê', async ({ page, browser }) => {
    // ---- Trang chủ: dải lớn sau "Khóa học nổi bật", có nhãn "Quảng cáo · nhãn hàng", nhấn → trang khóa học
    await page.goto('/')
    const hero = page.getByRole('region', { name: 'Ưu đãi từ đối tác' })
    await hero.scrollIntoViewIfNeeded()
    await expect(hero.getByText(/^Quảng cáo · /)).toBeVisible()
    await expect(hero.getByRole('button', { name: /Banner 1 \/ 3/ })).toBeVisible()

    // Banner giữa trang đóng được
    const middle = page.getByRole('complementary', { name: 'Quảng cáo của Viện Doanh Trí' })
    await middle.scrollIntoViewIfNeeded()
    await middle.getByRole('button', { name: 'Ẩn quảng cáo này' }).click()
    await expect(middle).toHaveCount(0)

    await hero.scrollIntoViewIfNeeded()
    await hero.getByRole('button', { name: 'Banner 1 / 3' }).click()
    await hero.getByRole('link', { name: /Luyện nói IELTS Speaking qua Zoom/ }).click()
    await expect(page).toHaveURL(/\/khoa-hoc\/luyen-noi-ielts-speaking-lop-truc-tuyen-buoi-toi$/)

    // ---- Danh sách khóa học: một dải sau 6 khóa đầu, chỉ trang 1
    await page.goto('/khoa-hoc')
    await expect(page.getByRole('complementary', { name: 'Quảng cáo của Trung tâm Hoa ngữ Đông Phương' })).toBeVisible()
    await page.goto('/khoa-hoc?page=2')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('complementary', { name: /^Quảng cáo của/ })).toHaveCount(0)

    // ---- Admin: thống kê, thêm banner lên lịch chạy sau
    const adminCtx = await browser.newContext()
    const admin = await adminCtx.newPage()
    await login(admin, accounts.admin, undefined, '/quan-tri/quang-cao')
    await admin.goto('/quan-tri/quang-cao')
    await expect(admin.getByRole('heading', { level: 1, name: 'Quảng cáo' })).toBeVisible()
    await expect(admin.getByText('Lượt nhấn', { exact: true })).toBeVisible()
    await expect(admin.getByRole('row').filter({ hasText: 'IELTS Speaking K15' })).toBeVisible()
    await expect(admin.getByRole('row').filter({ hasText: 'IELTS Speaking K15' }).getByText('Đang chạy')).toBeVisible()

    await admin.getByRole('button', { name: 'Thêm banner' }).click()
    const dialog = admin.getByRole('dialog', { name: 'Thêm banner' })
    await dialog.getByLabel('Tên chiến dịch').fill('E2E Khai giảng tháng sau')
    await dialog.getByLabel('Nhãn hàng, đơn vị quảng cáo').fill('Trung tâm Tin học DataPro')
    await dialog.getByLabel('Vị trí').selectOption('HomeMiddle')
    await dialog.getByLabel('Ảnh banner', { exact: true }).fill('/banners/demo/hero-datapro-powerbi.svg')
    await dialog.getByLabel('Mô tả nội dung banner').fill('Khai giảng khóa Power BI tháng sau')
    await dialog.getByLabel('Liên kết đích').fill('javascript:alert(1)')
    await dialog.getByRole('button', { name: 'Lưu banner' }).click()
    await expect(dialog.getByText(/Liên kết phải bắt đầu bằng https:\/\//)).toBeVisible()
    await dialog.getByLabel('Liên kết đích').fill('/khoa-hoc/power-bi-phan-tich-du-lieu-kinh-doanh')
    const next = new Date(Date.now() + 3 * 86400000)
    const local = new Date(next.getTime() - next.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    await dialog.getByLabel('Bắt đầu').fill(local)
    await dialog.getByRole('button', { name: 'Lưu banner' }).click()
    await expect(admin.getByText('Đã thêm banner')).toBeVisible()
    const row = admin.getByRole('row').filter({ hasText: 'E2E Khai giảng tháng sau' })
    await expect(row.getByText('Đã lên lịch')).toBeVisible()

    admin.once('dialog', (d) => d.accept())
    await row.getByRole('button', { name: /Xóa E2E Khai giảng tháng sau/ }).click()
    await expect(admin.getByText('Đã xóa banner')).toBeVisible()

    await admin.goto('/quan-tri/cai-dat')
    await expect(admin.getByText('Hiện banner quảng cáo trên trang')).toBeVisible()
    await adminCtx.close()
  })
})
