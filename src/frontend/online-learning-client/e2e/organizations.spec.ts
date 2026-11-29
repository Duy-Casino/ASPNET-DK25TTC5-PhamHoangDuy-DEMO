import { expect, test } from '@playwright/test'
import { accounts, login, registerStudent } from './helpers'

const ORG_OWNER = 'trungtam.datapro@eduviet.local'   // Chủ "Trung tâm Tin học DataPro" trong dữ liệu mẫu
const TEACHER = 'lethu.design@eduviet.local'

test.describe('Đơn vị liên kết', () => {
  test('học viên xem đơn vị và khóa học mang tên đơn vị', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('navigation', { name: 'Chính' }).getByRole('link', { name: 'Đơn vị đào tạo' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Đơn vị đào tạo liên kết' })).toBeVisible()
    await page.getByRole('button', { name: 'Trung tâm đào tạo', exact: true }).click()
    await page.getByRole('link', { name: /Trung tâm Tin học DataPro/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: /Trung tâm Tin học DataPro/ })).toBeVisible()
    await expect(page.getByText('Đối tác đã xác minh')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Đội ngũ giảng viên' })).toBeVisible()

    await page.getByRole('link', { name: /Power BI phân tích dữ liệu kinh doanh/ }).first().click()
    await expect(page.getByRole('heading', { level: 1, name: 'Power BI phân tích dữ liệu kinh doanh' })).toBeVisible()
    await expect(page.getByRole('link', { name: /Đơn vị phát hành Trung tâm Tin học DataPro/ })).toBeVisible()
  })

  test('đăng ký đơn vị → Admin duyệt; Chủ đơn vị mời giảng viên, giảng viên đưa khóa học vào đơn vị, đơn vị gỡ ra', async ({ page, browser }) => {
    // ---- Người đại diện gửi hồ sơ đơn vị
    await registerStudent(page, 'Hiệu Trưởng E2E')
    await page.goto('/dang-ky-don-vi')
    const name = `Trường Thực Hành E2E ${Date.now()}`
    await page.getByLabel('Tên đơn vị').fill(name)
    await page.getByLabel('Loại đơn vị').selectOption('School')
    await page.getByLabel('Giới thiệu ngắn').fill('Trường thực hành dạy tin học cho học sinh và phụ huynh')
    await page.getByLabel('Email liên hệ').fill('lienhe@truong-e2e.vn')
    await page.getByLabel('Mã số thuế / số quyết định thành lập').fill('1509999999')
    await page.getByRole('button', { name: 'Gửi hồ sơ' }).click()
    await expect(page).toHaveURL(/\/quan-ly-don-vi\/[0-9a-f-]{36}$/)
    await expect(page.getByText('Hồ sơ đang chờ EduViet duyệt')).toBeVisible()

    // ---- Admin duyệt với tỷ lệ riêng 80%
    const adminCtx = await browser.newContext()
    const admin = await adminCtx.newPage()
    await login(admin, accounts.admin, undefined, '/quan-tri/don-vi')
    await admin.goto('/quan-tri/don-vi')
    const row = admin.getByRole('row').filter({ hasText: name })
    await expect(row.getByText('Chờ duyệt')).toBeVisible()
    await row.getByRole('button', { name: 'Duyệt' }).click()
    const dialog = admin.getByRole('dialog', { name: /Duyệt đơn vị/ })
    await dialog.getByLabel('Tỷ lệ đơn vị được hưởng (%)').fill('80')
    await dialog.getByRole('button', { name: 'Duyệt đơn vị' }).click()
    await expect(admin.getByText(`Đã duyệt ${name}`)).toBeVisible()
    await expect(row.getByText('Đang hoạt động')).toBeVisible()
    await adminCtx.close()

    await page.reload()
    await expect(page.getByText('Đang hoạt động', { exact: true })).toBeVisible()
    await expect(page.getByText(/hưởng 80% số tiền học viên thực trả/)).toBeVisible()

    // ---- Chủ trung tâm mẫu mời giảng viên
    const ownerCtx = await browser.newContext()
    const owner = await ownerCtx.newPage()
    await login(owner, ORG_OWNER, undefined, '/quan-ly-don-vi')
    await owner.goto('/quan-ly-don-vi')
    await expect(owner.getByRole('heading', { level: 1, name: 'Trung tâm Tin học DataPro' })).toBeVisible()
    await owner.getByRole('navigation', { name: 'Đơn vị' }).getByRole('link', { name: 'Thành viên' }).click()
    await owner.getByLabel('Email người được mời').fill(TEACHER)
    await owner.getByLabel('Lời nhắn (không bắt buộc)').fill('Mời chị phụ trách mảng thiết kế')
    await owner.getByRole('button', { name: 'Gửi lời mời' }).click()
    await expect(owner.getByText(`Đã gửi lời mời tới ${TEACHER}`)).toBeVisible()
    await expect(owner.getByRole('listitem').filter({ hasText: TEACHER }).getByRole('button', { name: 'Thu hồi' })).toBeVisible()

    // ---- Giảng viên nhận lời mời và đưa một khóa học vào đơn vị
    const teacherCtx = await browser.newContext()
    const teacher = await teacherCtx.newPage()
    await login(teacher, TEACHER, undefined, '/loi-moi-don-vi')
    await teacher.goto('/loi-moi-don-vi')
    const invite = teacher.getByRole('listitem').filter({ hasText: 'Trung tâm Tin học DataPro' })
    await expect(invite.getByText('Mời chị phụ trách mảng thiết kế')).toBeVisible()
    await invite.getByRole('button', { name: 'Tham gia' }).click()
    await expect(teacher).toHaveURL(/\/giang-day\/khoa-hoc$/)
    await teacher.getByRole('link').filter({ hasText: 'Photoshop cơ bản cho người đi làm' }).click()
    await teacher.getByLabel('Phát hành dưới tên').selectOption({ label: 'Trung tâm Tin học DataPro' })
    teacher.once('dialog', (d) => d.accept())
    await teacher.getByRole('button', { name: 'Lưu đơn vị phát hành' }).click()
    await expect(teacher.getByText('Đã đưa khóa học vào đơn vị')).toBeVisible()
    await expect(teacher.getByText(/Muốn gỡ ra, liên hệ Chủ đơn vị hoặc Quản lý/)).toBeVisible()
    await teacherCtx.close()

    // ---- Chủ đơn vị thấy khóa học, rồi gỡ khỏi đơn vị (khóa trở về giảng viên tự bán)
    await owner.getByRole('navigation', { name: 'Đơn vị' }).getByRole('link', { name: 'Khóa học' }).click()
    const course = owner.getByRole('row').filter({ hasText: 'Photoshop cơ bản cho người đi làm' })
    await expect(course.getByText('Lê Anh Thư')).toBeVisible()
    owner.once('dialog', (d) => d.accept())
    await course.getByRole('button', { name: 'Gỡ khỏi đơn vị' }).click()
    await expect(owner.getByText('Đã gỡ khóa học khỏi đơn vị')).toBeVisible()
    await expect(course).toHaveCount(0)

    // ---- Doanh thu của đơn vị: Chủ đơn vị có nút rút tiền
    await owner.getByRole('navigation', { name: 'Đơn vị' }).getByRole('link', { name: 'Doanh thu' }).click()
    await expect(owner.getByRole('heading', { level: 1, name: 'Doanh thu và rút tiền' })).toBeVisible()
    await expect(owner.getByText(/Đơn vị nhận 75% số tiền học viên thực trả/)).toBeVisible()
    await expect(owner.getByRole('button', { name: 'Rút tiền' })).toBeVisible()
    await ownerCtx.close()
  })

  test('đơn vị đồng bộ ở Admin (chi tiết, lọc, khóa học, người dùng), lọc khóa học, gợi ý tìm kiếm và doanh thu giảng viên', async ({ page, browser }) => {
    await login(page, accounts.admin, undefined, '/quan-tri/don-vi')
    await page.goto('/quan-tri/don-vi')
    await page.getByLabel('Loại đơn vị').selectOption('TrainingCenter')
    await page.getByRole('button', { name: 'Trung tâm Tin học DataPro', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Trung tâm Tin học DataPro' })
    await expect(dialog.getByText('1501234567')).toBeVisible()
    await expect(dialog.getByText(/datapro\.example\.vn/).first()).toBeVisible()
    await dialog.getByRole('tab', { name: 'Thành viên' }).click()
    await expect(dialog.getByText('Phạm Quang Huy')).toBeVisible()
    await dialog.getByRole('tab', { name: 'Khóa học' }).click()
    await expect(dialog.getByText('Power BI phân tích dữ liệu kinh doanh')).toBeVisible()
    await dialog.getByRole('tab', { name: 'Sửa hồ sơ' }).click()
    await expect(dialog.getByLabel('Đường dẫn trang đơn vị')).toHaveValue('trung-tam-tin-hoc-datapro')
    await dialog.getByRole('button', { name: 'Đóng' }).last().click()

    await page.goto('/quan-tri/khoa-hoc')
    await page.getByRole('tab', { name: 'Đã xuất bản' }).click()
    await page.getByLabel('Tìm kiếm').fill('Power BI')
    await expect(page.getByRole('row').filter({ hasText: 'Power BI phân tích dữ liệu kinh doanh' }).getByText('Trung tâm Tin học DataPro')).toBeVisible()
    await page.goto('/quan-tri/nguoi-dung')
    await page.getByLabel('Tìm kiếm').fill('phamquang')
    await expect(page.getByRole('row').filter({ hasText: 'phamquang.data@eduviet.local' }).getByRole('link', { name: 'Giảng viên · Trung tâm Tin học DataPro' })).toBeVisible()

    // Trang công khai: lọc khóa học theo đơn vị, gợi ý tìm kiếm có đơn vị
    await page.goto('/khoa-hoc?don-vi=trung-tam-tin-hoc-datapro')
    await expect(page.getByRole('status').filter({ hasText: 'Đang xem khóa học của đơn vị' })).toBeVisible()
    await expect(page.getByRole('link', { name: /Digital Marketing tổng quan/ }).first()).toBeVisible()
    await page.getByRole('button', { name: 'Mở tìm kiếm' }).click()
    await page.getByRole('combobox', { name: 'Tìm khóa học' }).fill('DataPro')
    await expect(page.getByRole('listbox', { name: 'Gợi ý tìm kiếm' }).getByText('Đơn vị đào tạo', { exact: true })).toBeVisible()

    // Giảng viên thấy giải thích khóa học thuộc đơn vị trên trang Doanh thu
    const teacherCtx = await browser.newContext()
    const teacher = await teacherCtx.newPage()
    await login(teacher, 'phamquang.data@eduviet.local', undefined, '/giang-day/doanh-thu')
    await teacher.goto('/giang-day/doanh-thu')
    await expect(teacher.getByText('2 khóa học của bạn đang phát hành dưới tên đơn vị liên kết')).toBeVisible()
    await teacherCtx.close()
  })
})
