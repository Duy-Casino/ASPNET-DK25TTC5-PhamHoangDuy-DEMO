import { expect, test } from '@playwright/test'
import { accounts, login, registerStudent } from './helpers'

const COURSE = 'Luyện nói IELTS Speaking – lớp trực tuyến buổi tối'   // khóa theo lớp mẫu của Trung tâm Anh ngữ Mekong (Zoom)
const TEACHER = 'lan.ielts@eduviet.local'

test.describe('Khóa học theo lớp', () => {
  test('học viên chọn lớp, thanh toán, xem lịch học và chuyển lớp; giảng viên tạo lớp và lịch học; Admin quản lý lớp', async ({ page, browser }) => {
    // ---- Học viên: lọc khóa theo hình thức, chọn lớp còn chỗ và đăng ký
    await registerStudent(page, 'Học Viên Lớp Zoom')
    await page.goto('/khoa-hoc?mode=LiveOnline')
    await page.getByRole('link', { name: new RegExp(COURSE) }).first().click()
    await expect(page.getByRole('heading', { level: 1, name: COURSE })).toBeVisible()
    const slug = new URL(page.url()).pathname.split('/').pop()!
    await expect(page.getByRole('heading', { name: 'Lịch khai giảng' })).toBeVisible()
    await expect(page.getByText('Lớp trực tuyến', { exact: true }).first()).toBeVisible()

    const card = page.getByRole('complementary', { name: 'Mua khóa học' }).filter({ visible: true })
    await card.getByRole('radio', { name: /K16 – Sáng thứ 7, Chủ nhật/ }).check()
    await card.getByRole('button', { name: 'Đăng ký lớp' }).click()
    await expect(page).toHaveURL(/\/thanh-toan\?course=.+&lop=/)
    await page.getByLabel(/Kênh thanh toán thử nghiệm/).check()
    await page.getByRole('button', { name: 'Đặt hàng và thanh toán' }).click()
    await page.waitForURL(/\/thanh-toan\/ket-qua/)
    await expect(page.getByRole('heading', { name: 'Thanh toán thành công' })).toBeVisible()

    // ---- Vào khóa học: chuyển thẳng tới lịch học
    await page.goto(`/hoc/${slug}`)
    await expect(page).toHaveURL(/\/lich-hoc$/)
    await expect(page.getByText('K16 – Sáng thứ 7, Chủ nhật').first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Các buổi học' })).toBeVisible()
    await expect(page.getByText('Mở 15 phút trước giờ học').first()).toBeVisible()
    await expect(page.getByRole('heading', { name: /Phòng học trực tuyến · Zoom/ })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sao chép link phòng học' }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Tải lịch học (.ics)' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Thông báo của lớp' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Đăng ký của bạn' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Nhắn tin cho giảng viên' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Thông tin khóa học' })).toBeVisible()

    // ---- Chuyển sang lớp K15 trước ngày khai giảng
    const transfer = page.getByRole('region', { name: 'Chuyển lớp' })
    await transfer.getByRole('radio', { name: /K15 – Tối thứ 2, 4, 6/ }).check()
    await transfer.getByRole('button', { name: 'Chuyển sang lớp đã chọn' }).click()
    await expect(page.getByText('Đã chuyển lớp')).toBeVisible()
    await expect(page.getByText('K15 – Tối thứ 2, 4, 6').first()).toBeVisible()

    // ---- Giảng viên: tạo lớp mới và xếp lịch 12 buổi
    const teacherCtx = await browser.newContext()
    const teacher = await teacherCtx.newPage()
    await login(teacher, TEACHER, undefined, '/giang-day/khoa-hoc')
    await teacher.goto('/giang-day/khoa-hoc')
    await teacher.getByRole('link').filter({ hasText: COURSE }).click()
    await teacher.getByRole('tab', { name: 'Lớp học' }).click()
    await expect(teacher.getByRole('button', { name: /Học viên \(6\)/ })).toBeVisible()
    await teacher.getByRole('button', { name: 'Tạo lớp mới' }).click()
    const dialog = teacher.getByRole('dialog', { name: 'Tạo lớp mới' })
    await dialog.getByLabel('Tên lớp').fill('K17 E2E')
    await dialog.getByLabel('Sĩ số tối đa').fill('8')
    await dialog.getByLabel('Số học viên tối thiểu để mở lớp').fill('4')
    await dialog.getByRole('button', { name: 'Tạo lớp' }).click()
    await expect(teacher.getByText('Đã tạo lớp học')).toBeVisible()
    const panel = teacher.locator('section, div').filter({ has: teacher.getByText('K17 E2E', { exact: true }) }).filter({ has: teacher.getByRole('button', { name: 'Tạo nhiều buổi' }) }).last()
    await panel.getByRole('button', { name: 'Tạo nhiều buổi' }).click()
    const gen = teacher.getByRole('dialog', { name: /Tạo nhiều buổi · K17 E2E/ })
    await gen.getByLabel('Link phòng học dùng chung').fill('https://zoom.us/j/1112223334')
    await gen.getByRole('button', { name: 'Tạo các buổi học' }).click()
    await expect(teacher.getByText('Đã tạo 12 buổi học')).toBeVisible()

    // ---- Giảng viên gửi thông báo cho lớp K15, học viên thấy trên trang Lịch học
    const k15 = teacher.locator('section, div').filter({ has: teacher.getByText('K15 – Tối thứ 2, 4, 6', { exact: true }) }).filter({ has: teacher.getByRole('button', { name: 'Gửi thông báo cho lớp' }) }).last()
    await k15.getByRole('button', { name: 'Gửi thông báo cho lớp' }).click()
    const ann = teacher.getByRole('dialog', { name: /Gửi thông báo cho lớp/ })
    await ann.getByLabel('Tiêu đề').fill('Tài liệu buổi 1')
    await ann.getByLabel('Nội dung').fill('Các bạn tải đề luyện Part 2 trước buổi học nhé.')
    await ann.getByRole('button', { name: 'Gửi thông báo' }).click()
    await expect(teacher.getByText(/Đã gửi thông báo tới \d+ học viên/)).toBeVisible()
    await page.reload()
    await expect(page.getByText(/Tài liệu buổi 1/).first()).toBeVisible()
    await teacherCtx.close()

    // ---- Admin: thống kê, lọc theo hình thức, hủy lớp; cài đặt quy tắc lớp học
    const adminCtx = await browser.newContext()
    const admin = await adminCtx.newPage()
    await login(admin, accounts.admin, undefined, '/quan-tri/lop-hoc')
    await admin.goto('/quan-tri/lop-hoc')
    await expect(admin.getByRole('heading', { level: 1, name: 'Lớp học' })).toBeVisible()
    await expect(admin.getByText('Đang tuyển sinh', { exact: true }).first()).toBeVisible()
    await admin.getByLabel('Hình thức').selectOption('LiveOnline')
    const row = admin.getByRole('row').filter({ hasText: 'K17 E2E' })
    await expect(row.getByText('0/8 · tối thiểu 4')).toBeVisible()
    await row.getByRole('button', { name: 'Hủy lớp' }).click()
    const cancel = admin.getByRole('dialog', { name: 'Hủy lớp: K17 E2E' })
    await cancel.getByLabel('Lý do (học viên và giảng viên sẽ thấy)').fill('Gộp vào lớp K15 do ít học viên')
    await cancel.getByRole('button', { name: 'Hủy lớp' }).click()
    await expect(admin.getByText('Đã hủy lớp K17 E2E')).toBeVisible()
    await expect(row.getByText('Đã hủy')).toBeVisible()

    await admin.goto('/quan-tri/cai-dat')
    await expect(admin.getByText('Tỷ lệ buổi bắt buộc phải tham dự để hoàn thành (%)')).toBeVisible()
    await adminCtx.close()
  })
})
