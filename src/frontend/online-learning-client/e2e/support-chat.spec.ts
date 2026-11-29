import { expect, test } from '@playwright/test'
import { accounts, login } from './helpers'

test.describe('Liên hệ và chat tư vấn', () => {
  test('cụm nút liên hệ; khách chat realtime với tư vấn viên không cần tải lại trang', async ({ page, browser }) => {
    // ---- Tư vấn viên mở trang Chat tư vấn trước (đợi tin mới đến realtime)
    const adminCtx = await browser.newContext()
    const admin = await adminCtx.newPage()
    await login(admin, accounts.admin, undefined, '/quan-tri/chat-tu-van')
    await admin.goto('/quan-tri/chat-tu-van')
    await expect(admin.getByRole('heading', { level: 1, name: 'Chat tư vấn' })).toBeVisible()
    await expect(admin.getByText('Đang kết nối realtime')).toBeVisible()
    await expect(admin.getByRole('button', { name: /Chị Ngọc Hân/ })).toBeVisible() // phiên mẫu đang chờ

    // ---- Khách: cụm nút liên hệ (hotline, Zalo, Messenger)
    await page.goto('/khoa-hoc')
    const dock = page.getByRole('region', { name: 'Liên hệ EduViet' })
    await expect(dock.getByRole('link', { name: /Gọi hotline/ })).toHaveAttribute('href', /^tel:\d+/)
    await expect(dock.getByRole('link', { name: /Chat qua Zalo/ })).toHaveAttribute('href', /^https:\/\/zalo\.me\//)
    await expect(dock.getByRole('link', { name: /Chat qua Messenger/ })).toHaveAttribute('href', /^https:\/\/m\.me\//)

    // ---- Khách bắt đầu chat
    await dock.getByRole('button', { name: /Chat với tư vấn viên/ }).click()
    const panel = page.getByRole('dialog', { name: 'Chat với tư vấn viên' })
    await panel.getByLabel('Tên của bạn').fill('Khách E2E Realtime')
    await panel.getByLabel(/Số điện thoại hoặc email/).fill('0912 000 111')
    await panel.getByLabel('Nội dung cần tư vấn').fill('Khóa Power BI có lớp buổi tối không?')
    await panel.getByRole('button', { name: 'Bắt đầu chat' }).click()
    await expect(panel.getByText('Khóa Power BI có lớp buổi tối không?')).toBeVisible()
    await expect(panel.getByText(/Cảm ơn bạn đã liên hệ EduViet/)).toBeVisible()

    // ---- Tư vấn viên thấy cuộc trò chuyện mới ngay (không tải lại), mở và trả lời
    const item = admin.getByRole('button', { name: /Khách E2E Realtime/ })
    await expect(item).toBeVisible({ timeout: 10_000 })
    await item.click()
    await expect(admin.getByRole('heading', { name: 'Khách E2E Realtime' })).toBeVisible()
    await expect(admin.getByText('0912 000 111')).toBeVisible()
    await admin.getByLabel('Trả lời Khách E2E Realtime').fill('Dạ có lớp tối thứ 3, 5 ạ. Mình gửi lịch chi tiết nhé!')
    await admin.getByRole('button', { name: 'Gửi', exact: true }).click()

    // ---- Khách nhận câu trả lời realtime, nhắn tiếp → tư vấn viên thấy ngay
    await expect(panel.getByText('Dạ có lớp tối thứ 3, 5 ạ. Mình gửi lịch chi tiết nhé!')).toBeVisible({ timeout: 10_000 })
    await expect(panel.getByText(/đang hỗ trợ bạn/)).toBeVisible()
    await panel.getByLabel('Nhập tin nhắn').fill('Cảm ơn bạn, cho mình xin lịch nhé')
    await panel.getByLabel('Nhập tin nhắn').press('Enter')
    await expect(admin.getByLabel('Tin nhắn với Khách E2E Realtime').getByText('Cảm ơn bạn, cho mình xin lịch nhé')).toBeVisible({ timeout: 10_000 })

    // ---- Tải lại trang: phiên chat vẫn còn (mã lưu ở trình duyệt)
    await page.reload()
    await page.getByRole('region', { name: 'Liên hệ EduViet' }).getByRole('button', { name: /Chat với tư vấn viên/ }).click()
    await expect(page.getByRole('dialog', { name: 'Chat với tư vấn viên' }).getByText('Cảm ơn bạn, cho mình xin lịch nhé')).toBeVisible()

    // ---- Tư vấn viên kết thúc → khách thấy trạng thái đã kết thúc
    await admin.getByRole('button', { name: 'Kết thúc' }).click()
    await expect(admin.getByText('Đã kết thúc cuộc trò chuyện', { exact: true })).toBeVisible()
    await expect(page.getByText(/Cuộc trò chuyện đã kết thúc/)).toBeVisible({ timeout: 10_000 })

    await admin.goto('/quan-tri/cai-dat')
    await expect(admin.getByText('Bật chat tư vấn trực tuyến trên web')).toBeVisible()
    await adminCtx.close()
  })
})
