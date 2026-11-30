import { expect, test } from '@playwright/test'
import { accounts, login, registerStudent } from './helpers'

test.describe('Kiểm duyệt và nội dung do Admin quản lý', () => {
  test('báo cáo tin nhắn → Admin gỡ; Admin sửa trang Giới thiệu; hotline trong Cài đặt hiện ở chân trang và Liên hệ', async ({ page, browser }) => {
    // ---- Học viên gửi tin nhắn cho giảng viên
    await registerStudent(page, 'Người Gửi Tin Rác')
    await page.goto('/khoa-hoc/lap-trinh-c-tu-co-ban-den-nang-cao')
    await page.getByRole('button', { name: 'Hỏi giảng viên về khóa học' }).click()
    const dialog = page.getByRole('dialog', { name: /Nguyễn Minh Khoa/ })
    await dialog.getByLabel('Tin nhắn').fill('Bán tài khoản khóa học giá rẻ, liên hệ trang web lạ')
    await dialog.getByRole('button', { name: 'Gửi tin nhắn' }).click()
    await expect(page).toHaveURL(/\/hoc-vien\/tin-nhan\/[0-9a-f-]{36}$/)
    const conversationId = new URL(page.url()).pathname.split('/').pop()!

    // ---- Giảng viên báo cáo tin nhắn
    const instructorCtx = await browser.newContext()
    const instructor = await instructorCtx.newPage()
    await login(instructor, accounts.instructor, undefined, `/giang-day/tin-nhan/${conversationId}`)
    await instructor.goto(`/giang-day/tin-nhan/${conversationId}`)
    const thread = instructor.getByRole('region', { name: 'Nội dung trao đổi' })
    await expect(thread.getByText('Bán tài khoản khóa học giá rẻ, liên hệ trang web lạ', { exact: true })).toBeVisible()
    await thread.getByRole('button', { name: 'Báo cáo tin nhắn' }).click()
    const report = instructor.getByRole('dialog', { name: 'Báo cáo vi phạm' })
    await report.getByLabel('Lừa đảo').check()
    await report.getByRole('button', { name: 'Gửi báo cáo' }).click()
    await expect(instructor.getByText('Đã gửi báo cáo. Admin sẽ xem xét sớm.')).toBeVisible()

    // ---- Admin: huy hiệu trên menu, xử lý báo cáo → tin nhắn bị gỡ
    const adminCtx = await browser.newContext()
    const admin = await adminCtx.newPage()
    await login(admin, accounts.admin, undefined, '/quan-tri/bao-cao-vi-pham')
    await admin.goto('/quan-tri/bao-cao-vi-pham')
    await expect(admin.getByRole('heading', { level: 1, name: 'Báo cáo vi phạm' })).toBeVisible()
    await expect(admin.getByRole('navigation', { name: 'Quản trị' }).getByRole('link', { name: /Báo cáo vi phạm \d+ việc cần xử lý/ })).toBeVisible()
    const item = admin.getByRole('listitem').filter({ hasText: 'Bán tài khoản khóa học giá rẻ' })
    await expect(item.getByText('Lừa đảo', { exact: false })).toBeVisible()
    await item.getByRole('button', { name: 'Gỡ tin nhắn' }).click()
    const confirm = admin.getByRole('dialog', { name: 'Gỡ tin nhắn' })
    await confirm.getByLabel(/Ghi chú/).fill('Tin nhắn lừa đảo')
    await confirm.getByRole('button', { name: 'Xác nhận' }).click()
    await expect(admin.getByText('Đã gỡ nội dung vi phạm')).toBeVisible()
    await instructor.reload()
    await expect(instructor.getByRole('region', { name: 'Nội dung trao đổi' }).getByText(/Tin nhắn đã bị gỡ do vi phạm/)).toBeVisible()
    await instructorCtx.close()

    // ---- Admin sửa trang Giới thiệu → trang công khai đổi ngay, rồi khôi phục mặc định
    await admin.goto('/quan-tri/trang-noi-dung')
    await admin.getByLabel('Tiêu đề trang').fill('Câu chuyện EduViet')
    await admin.getByLabel(/^Nội dung \(HTML/).fill('<h2>Chúng tôi là ai</h2><p>Đội ngũ đào tạo trực tuyến tại Vĩnh Long, đồng hành cùng người đi làm.</p>')
    await expect(admin.getByRole('heading', { name: 'Chúng tôi là ai' })).toBeVisible() // xem trước
    await admin.getByRole('button', { name: 'Lưu và xuất bản' }).click()
    await expect(admin.getByText('Đã lưu trang, website hiển thị ngay')).toBeVisible()
    await page.goto('/gioi-thieu')
    await expect(page.getByRole('heading', { level: 1, name: 'Câu chuyện EduViet' })).toBeVisible()
    await expect(page.getByText('Đội ngũ đào tạo trực tuyến tại Vĩnh Long', { exact: false })).toBeVisible()
    admin.once('dialog', (d) => d.accept())
    await admin.getByRole('button', { name: 'Khôi phục mặc định' }).click()
    await expect(admin.getByText('Đã khôi phục nội dung mặc định')).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: /Về EduViet/ })).toBeVisible()

    // ---- Một nguồn số liên hệ: đổi hotline trong Cài đặt → chân trang và trang Liên hệ đổi theo
    await admin.goto('/quan-tri/cai-dat')
    await admin.getByLabel('Số hotline').fill('0909 777 888')
    await admin.getByRole('button', { name: /Lưu thay đổi \(1\)/ }).click()
    await expect(admin.getByText('Đã lưu 1 cài đặt')).toBeVisible()
    await page.goto('/lien-he')
    await expect(page.getByRole('main').getByRole('link', { name: '0909 777 888' })).toBeVisible()
    await expect(page.getByRole('contentinfo').getByRole('link', { name: '0909 777 888' })).toBeVisible()
    await admin.getByRole('button', { name: 'Về mặc định' }).first().click()
    await expect(admin.getByText(/Đã khôi phục mặc định/)).toBeVisible()
    await adminCtx.close()
  })
})
