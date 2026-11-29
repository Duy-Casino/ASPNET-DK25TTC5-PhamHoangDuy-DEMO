import { expect, test } from '@playwright/test'
import { accounts, login, registerStudent } from './helpers'

// Ảnh PNG 1×1 hợp lệ để thử đổi ảnh đại diện
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

test.describe('Hồ sơ cá nhân và hồ sơ năng lực', () => {
  test('đổi ảnh đại diện, thông tin, kỹ năng; công khai hồ sơ năng lực và xem từ trình duyệt khác', async ({ page, browser }) => {
    await registerStudent(page, 'Trần Hồ Sơ Năng Lực')
    await page.goto('/tai-khoan')
    await expect(page.getByRole('heading', { level: 1, name: 'Trần Hồ Sơ Năng Lực' })).toBeVisible()
    await expect(page.getByText(/Hồ sơ hoàn thiện \d+%/)).toBeVisible()

    // ---- Đổi ảnh đại diện ngay ở đầu trang
    await page.locator('input[type="file"]').first().setInputFiles({ name: 'avatar.png', mimeType: 'image/png', buffer: PNG })
    await expect(page.getByText('Đã đổi ảnh đại diện')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Gỡ ảnh' })).toBeVisible()

    // ---- Thông tin cá nhân
    await page.getByLabel('Chức danh').fill('Chuyên viên phân tích dữ liệu')
    await page.getByLabel('Giới thiệu bản thân').fill('3 năm làm báo cáo kinh doanh, đang học Power BI và SQL.')
    await page.getByRole('button', { name: 'Lưu thay đổi' }).click()
    await expect(page.getByText('Đã cập nhật thông tin cá nhân')).toBeVisible()

    // ---- Hồ sơ năng lực: nơi ở, kỹ năng, công khai
    await page.getByRole('tab', { name: 'Hồ sơ năng lực' }).click()
    await page.getByLabel('Nơi sống, làm việc').fill('TP. Vĩnh Long')
    const skill = page.getByLabel(/^Kỹ năng/)
    for (const k of ['Excel', 'Power BI', 'SQL']) { await skill.fill(k); await skill.press('Enter') }
    await expect(page.getByRole('button', { name: 'Bỏ kỹ năng Power BI' })).toBeVisible()
    await page.getByLabel('Mục tiêu học tập, nghề nghiệp').fill('Trở thành chuyên viên BI trong 1 năm')
    await page.getByLabel('GitHub').fill('http://github.com/sai')
    await page.getByRole('checkbox', { name: 'Công khai hồ sơ năng lực' }).click({ force: true })
    await page.getByRole('button', { name: 'Lưu hồ sơ năng lực' }).click()
    await expect(page.getByText('Liên kết GitHub phải bắt đầu bằng https://')).toBeVisible()
    await page.getByLabel('GitHub').fill('https://github.com/ho-so-demo')
    await page.getByRole('button', { name: 'Lưu hồ sơ năng lực' }).click()
    await expect(page.getByText('Đã lưu. Hồ sơ năng lực đang công khai.')).toBeVisible()
    await expect(page.getByText('Hồ sơ năng lực công khai')).toBeVisible()
    const slug = (await page.getByLabel('Đường dẫn hồ sơ').inputValue()).trim()
    expect(slug).toMatch(/^tran-ho-so-nang-luc-[0-9a-f]{4}$/)

    // ---- Xem trước hồ sơ của chính mình (có thành tích chưa đạt kèm tiến độ)
    await page.getByRole('link', { name: 'Xem trước hồ sơ năng lực' }).click()
    await expect(page).toHaveURL(/\/hoc-vien\/ho-so$/)
    await expect(page.getByText('Hồ sơ đang công khai.', { exact: false })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Thành tích \(0\/12\)/ })).toBeVisible()
    await expect(page.getByText('Người học bền bỉ')).toBeVisible()

    // ---- Người khác (chưa đăng nhập) mở đường dẫn công khai
    const visitorCtx = await browser.newContext()
    const visitor = await visitorCtx.newPage()
    await visitor.goto(`/ho-so/${slug}`)
    await expect(visitor.getByRole('heading', { level: 1, name: 'Trần Hồ Sơ Năng Lực' })).toBeVisible()
    await expect(visitor.getByText('Chuyên viên phân tích dữ liệu')).toBeVisible()
    await expect(visitor.getByText('TP. Vĩnh Long')).toBeVisible()
    await expect(visitor.getByText('Power BI', { exact: true })).toBeVisible()
    await expect(visitor.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/ho-so-demo')
    await expect(visitor.getByRole('heading', { name: /Đang học/ })).toHaveCount(0)

    // ---- Chuyển riêng tư → người khác không xem được
    await page.goto('/tai-khoan?tab=nang-luc')
    await page.getByRole('checkbox', { name: 'Công khai hồ sơ năng lực' }).click({ force: true })
    await page.getByRole('button', { name: 'Lưu hồ sơ năng lực' }).click()
    await expect(page.getByText('Đã lưu hồ sơ năng lực')).toBeVisible()
    await visitor.reload()
    await expect(visitor.getByRole('heading', { name: 'Hồ sơ không tồn tại hoặc đang ở chế độ riêng tư' })).toBeVisible()
    await visitorCtx.close()

    // ---- Học viên mẫu có khóa đã hoàn thành: hồ sơ hiện khóa học, chứng chỉ, thành tích đã đạt
    const demoCtx = await browser.newContext()
    const demo = await demoCtx.newPage()
    await login(demo, accounts.student, undefined, '/hoc-vien/ho-so')
    await demo.goto('/hoc-vien/ho-so')
    await expect(demo.getByRole('heading', { name: /Khóa học đã hoàn thành/ })).toBeVisible()
    await expect(demo.getByText('Khóa học hoàn thành', { exact: true })).toBeVisible()
    await demoCtx.close()
  })
})
