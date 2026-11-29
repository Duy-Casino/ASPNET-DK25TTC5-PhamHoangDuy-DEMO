import { expect, test } from '@playwright/test'
import { accounts, login, registerStudent } from './helpers'

test.describe('Thông báo realtime', () => {
  test('học viên nhận popup và số chưa đọc ngay khi Admin gửi; Admin thấy việc cần xử lý khi có khách chat', async ({ page, browser }) => {
    // ---- Học viên mới đang ở trang học viên
    await registerStudent(page, 'Học Viên Nhận Popup')
    await page.goto('/hoc-vien')
    const bell = page.getByRole('button', { name: /^Thông báo/ }).first()
    await expect(bell).toBeVisible()

    // ---- Admin gửi thông báo tới mọi người dùng
    const adminCtx = await browser.newContext()
    const admin = await adminCtx.newPage()
    await login(admin, accounts.admin, undefined, '/quan-tri/thong-bao')
    await admin.goto('/quan-tri/thong-bao')
    await admin.getByLabel('Tiêu đề').fill('Bảo trì hệ thống tối nay')
    await admin.getByLabel('Nội dung').fill('Hệ thống bảo trì từ 23:00 đến 23:30, bạn lưu bài trước giờ này nhé.')
    await admin.getByRole('button', { name: 'Gửi thông báo' }).click()
    await admin.getByRole('dialog', { name: 'Xác nhận gửi thông báo' }).getByRole('button', { name: 'Gửi ngay' }).click()
    await expect(admin.getByText(/Đã gửi tới \d+ người/)).toBeVisible()

    // ---- Học viên: popup hiện ngay (không tải lại), chuông có số chưa đọc, trang Thông báo có mục mới
    await expect(page.getByText('Bảo trì hệ thống tối nay').first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByRole('button', { name: /Thông báo, \d+ chưa đọc/ }).first()).toBeVisible()
    await expect(page).toHaveTitle(/^\(\d+\) /)
    await page.getByRole('link', { name: /^Thông báo/ }).first().click()
    await expect(page).toHaveURL(/\/hoc-vien\/thong-bao$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Thông báo' })).toBeVisible()
    await expect(page.getByText('Đang nhận thông báo tức thời')).toBeVisible()
    await page.getByRole('button', { name: 'Đánh dấu đã đọc tất cả' }).first().click()
    await expect(page.getByRole('button', { name: /Thông báo, \d+ chưa đọc/ })).toHaveCount(0)

    // ---- Khách chat tư vấn → Admin nhận popup và huy hiệu "Chat tư vấn" trong menu tăng ngay
    await admin.goto('/quan-tri')
    const guestCtx = await browser.newContext()
    const guest = await guestCtx.newPage()
    await guest.goto('/')
    await guest.getByRole('region', { name: 'Liên hệ EduViet' }).getByRole('button', { name: /Chat với tư vấn viên/ }).click()
    const panel = guest.getByRole('dialog', { name: 'Chat với tư vấn viên' })
    await panel.getByLabel('Tên của bạn').fill('Khách Báo Admin')
    await panel.getByLabel('Nội dung cần tư vấn').fill('Cho mình hỏi lịch khai giảng tháng sau')
    await panel.getByRole('button', { name: 'Bắt đầu chat' }).click()

    await expect(admin.getByText('Khách mới chat tư vấn').first()).toBeVisible({ timeout: 10_000 })
    const nav = admin.getByRole('navigation', { name: 'Quản trị' })
    await expect(nav.getByRole('link', { name: /Chat tư vấn \d+ việc cần xử lý/ })).toBeVisible({ timeout: 10_000 })
    await expect(admin.getByText(/\d+ việc cần xử lý/).first()).toBeVisible()

    await guestCtx.close()
    await adminCtx.close()
  })
})
