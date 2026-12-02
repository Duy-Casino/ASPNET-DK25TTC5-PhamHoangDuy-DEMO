import { test } from '@playwright/test'
import { accounts, PASSWORD } from '../e2e/helpers'
import { Studio } from './studio'

/**
 * Video demo hướng dẫn sử dụng EduViet theo 3 vai trò, có phụ đề tiếng Việt chạy ở đáy màn hình.
 * Xuất: thesis/abs/video-demo/raw/*.webm, *.srt (phụ đề có mốc thời gian).
 * Chạy: npx playwright test -c playwright.demo.config.ts
 */
const STUDENT = 'Nguyễn Minh An'
const CLASS_COURSE = 'Luyện nói IELTS Speaking – lớp trực tuyến buổi tối' // khóa theo lớp mẫu (Zoom)
const CLASS_TEACHER = 'lan.ielts@eduviet.local'

async function login(s: Studio, email: string, next: string) {
  const p = s.page
  await s.go(`/dang-nhap?next=${encodeURIComponent(next)}`)
  await s.type(p.getByLabel('Email'), email)
  await s.type(p.getByLabel('Mật khẩu', { exact: true }), PASSWORD)
  await s.click(p.getByRole('button', { name: 'Đăng nhập' }))
  await p.waitForURL((u) => !u.pathname.startsWith('/dang-nhap'))
  await s.settle()
}


// =====================================================================
// 1. HỌC VIÊN
// =====================================================================
async function s2logout(st: Studio) {
  await st.click(st.page.getByRole('button', { name: 'Đăng xuất' }).first())
  await st.page.waitForURL((u) => !u.pathname.startsWith('/giang-day'))
  await st.settle()
}

test('1 học viên', async ({ browser }) => {
  const s = new Studio(browser, '1-hoc-vien')
  const p = await s.open()
  await s.card('VIDEO DEMO EDUVIET · PHẦN 1', 'Hướng dẫn sử dụng cho Học viên',
    'Đăng ký tài khoản, tìm kiếm, mua khóa học, học trực tuyến, chứng chỉ, học theo lớp và điểm thưởng')

  await s.scene('Đây là trang chủ EduViet. Khách có thể xem các khóa học nổi bật, danh mục và giảng viên mà không cần đăng nhập.', async () => {
    await s.scroll(900, 8); await p.waitForTimeout(800); await s.scroll(-900, 4)
  })

  await s.scene('Bước 1: tạo tài khoản. Bấm nút Đăng ký học ở góc trên, nhập họ tên, email và mật khẩu.', async () => {
    await s.go('/dang-ky')
    await s.type(p.getByLabel('Họ và tên'), STUDENT)
    await s.type(p.getByLabel('Email'), `minhan${Date.now() % 100000}@gmail.com`)
    await s.type(p.getByLabel('Mật khẩu', { exact: true }), 'Matkhau2026')
    await s.type(p.getByLabel('Nhập lại mật khẩu'), 'Matkhau2026')
  })
  await s.scene('Bấm Đăng ký. Tài khoản được tạo và đăng nhập ngay, tên học viên hiện ở góc phải.', async () => {
    await s.click(p.getByRole('button', { name: 'Đăng ký' }))
    await p.waitForURL((u) => u.pathname === '/')
    await s.settle()
  })

  await s.scene('Bước 2: tìm khóa học. Mở ô tìm kiếm và gõ không dấu, ví dụ “thuyet trinh”. Hệ thống gợi ý ngay khóa học, giảng viên phù hợp.', async () => {
    await s.go('/khoa-hoc')
    await s.click(p.getByRole('button', { name: 'Mở tìm kiếm' }))
    const box = p.getByRole('combobox', { name: 'Tìm khóa học' })
    await box.pressSequentially('thuyet trinh', { delay: 110 })
    await p.getByRole('listbox', { name: 'Gợi ý tìm kiếm' }).getByRole('option').first().waitFor()
  })
  await s.scene('Nhấn Enter để xem kết quả. Dù gõ không dấu, khóa “Kỹ năng thuyết trình chuyên nghiệp” vẫn được tìm thấy. Bên trái là bộ lọc theo lĩnh vực, trình độ, giá.', async () => {
    await p.getByRole('combobox', { name: 'Tìm khóa học' }).press('Enter')
    await p.waitForURL(/keyword=/); await s.settle()
    await s.scroll(300, 4)
  })

  await s.scene('Bước 3: xem chi tiết khóa học: mục tiêu, nội dung từng chương, thông tin giảng viên và đánh giá của học viên trước.', async () => {
    await s.go('/khoa-hoc/power-bi-phan-tich-du-lieu-kinh-doanh')
    await s.scroll(1400, 10); await p.waitForTimeout(600); await s.scroll(-1400, 5)
  })
  await s.scene('Bấm Thêm vào giỏ hàng, sau đó mở giỏ hàng và chọn Thanh toán.', async () => {
    await s.click(p.getByRole('button', { name: 'Thêm vào giỏ hàng' }).filter({ visible: true }).first())
    await s.click(p.getByRole('link', { name: /Giỏ hàng, 1 khóa học/ }))
    await s.settle()
    await s.click(p.getByRole('button', { name: 'Thanh toán' }))
    await p.waitForURL(/\/thanh-toan$/); await s.settle()
  })
  await s.scene('Ở trang thanh toán, nhập mã giảm giá CHAOBANMOI rồi bấm Áp dụng. Giá được tính lại ở máy chủ nên luôn chính xác.', async () => {
    await s.type(p.getByRole('textbox', { name: 'Mã giảm giá' }), 'CHAOBANMOI')
    await s.click(p.getByRole('button', { name: 'Áp dụng' }))
  })
  await s.scene('Chọn cổng thanh toán. Bản demo dùng kênh thử nghiệm, chưa thu tiền thật. Bấm Đặt hàng và thanh toán.', async () => {
    await s.click(p.getByLabel(/Kênh thanh toán thử nghiệm/))
    await s.click(p.getByRole('button', { name: 'Đặt hàng và thanh toán' }))
    await p.waitForURL(/\/thanh-toan\/ket-qua/); await s.settle()
  })
  await s.scene('Thanh toán thành công. Học viên được ghi danh tự động và nhận email xác nhận kèm biên nhận.', async () => {
    await p.waitForTimeout(800)
  })

  await s.scene('Bước 4: vào học. Bấm Vào học ngay để mở trang học viên, nơi tổng hợp các khóa đã mua và tiến độ học.', async () => {
    await s.click(p.getByRole('link', { name: 'Vào học ngay' }))
    await s.settle()
  })
  await s.scene('Trình học video lưu lại vị trí đang xem, hỗ trợ phụ đề, đổi tốc độ, ghi chú theo mốc thời gian và hỏi đáp ngay dưới bài học.', async () => {
    await s.go('/khoa-hoc/power-bi-phan-tich-du-lieu-kinh-doanh')
    await s.click(p.getByRole('link', { name: 'Vào học', exact: true }).filter({ visible: true }))
    await p.waitForURL(/\/bai\//); await s.settle()
    await s.scroll(500, 5); await p.waitForTimeout(500); await s.scroll(-500, 3)
  })

  await s.scene('Với khóa miễn phí, bấm Đăng ký học miễn phí. Học xong mỗi bài, bấm Đánh dấu hoàn thành để cập nhật tiến độ.', async () => {
    await s.go('/khoa-hoc/ky-nang-thuyet-trinh-chuyen-nghiep')
    await s.click(p.getByRole('button', { name: 'Đăng ký học miễn phí' }).filter({ visible: true }).first())
    await s.click(p.getByRole('button', { name: 'Hoàn tất đăng ký' }))
    await s.settle()
    await s.go('/hoc/ky-nang-thuyet-trinh-chuyen-nghiep')
    const outline = p.getByRole('complementary', { name: 'Nội dung khóa học' })
    const links = outline.locator('a[href*="/bai/"]')
    await links.first().waitFor()
    const n = await links.count()
    for (let i = 0; i < n; i++) {
      await s.click(links.nth(i))
      await s.click(p.getByRole('button', { name: 'Đánh dấu hoàn thành' }))
      await p.getByRole('button', { name: 'Đã hoàn thành' }).waitFor()
    }
  })
  await s.scene('Bước 5: làm bài kiểm tra cuối khóa. Bài làm có đồng hồ đếm giờ và được chấm điểm ở máy chủ.', async () => {
    const outline = p.getByRole('complementary', { name: 'Nội dung khóa học' })
    await s.click(outline.getByRole('link', { name: /Bài kiểm tra cuối khóa/ }))
    await s.click(p.getByRole('button', { name: 'Bắt đầu làm bài' }))
    const qs = p.locator('main fieldset')
    const total = await qs.count()
    for (let i = 0; i < total; i++) {
      const q = qs.nth(i)
      const legend = (await q.locator('legend').innerText()) ?? ''
      const m = legend.match(/"([^"]+)"\?/)
      await s.click(q.getByLabel(m ? m[1] : 'Đúng', { exact: true }))
    }
  })
  let certCode = ''
  await s.scene('Bấm Nộp bài. Khi đạt, hệ thống tự cấp chứng chỉ có mã riêng.', async () => {
    await s.click(p.getByRole('button', { name: 'Nộp bài' }))
    const link = p.locator('a[href^="/xac-minh/EDV-"]')
    await link.waitFor()
    certCode = (await link.innerText()).trim()
    await s.scroll(300, 3)
  })
  await s.scene('Trang Chứng chỉ của tôi cho phép tải chứng chỉ PDF có mã QR để gửi nhà tuyển dụng.', async () => {
    await s.go('/hoc-vien/chung-chi')
  })
  await s.scene('Bất kỳ ai cũng có thể quét mã QR hoặc nhập mã để xác minh chứng chỉ là thật, do EduViet cấp.', async () => {
    await s.go(certCode ? `/xac-minh/${certCode}` : '/xac-minh')
  })

  let classSlug = ''
  await s.scene('Bước 6: học theo lớp. Ngoài tự học qua video, EduViet có lớp trực tuyến qua Zoom, Google Meet và lớp học tại trung tâm. Lọc theo hình thức học để xem các lớp.', async () => {
    await s.go('/khoa-hoc?mode=LiveOnline')
    await s.scroll(300, 3)
  })
  await s.scene('Mở khóa học theo lớp. Mục Lịch khai giảng cho biết mỗi lớp học vào buổi nào, ngày khai giảng và số chỗ còn trống.', async () => {
    await s.click(p.getByRole('link', { name: new RegExp(CLASS_COURSE) }).first())
    await p.getByRole('heading', { level: 1, name: CLASS_COURSE }).waitFor()
    classSlug = new URL(p.url()).pathname.split('/').pop()!
    await s.settle()
    await p.getByRole('heading', { name: 'Lịch khai giảng' }).scrollIntoViewIfNeeded()
    await p.waitForTimeout(800)
  })
  await s.scene('Chọn lớp phù hợp với thời gian của mình, bấm Đăng ký lớp rồi thanh toán như khóa học thông thường.', async () => {
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(400)
    const card = p.getByRole('complementary', { name: 'Mua khóa học' }).filter({ visible: true })
    await s.click(card.getByRole('radio', { name: /K16 – Sáng thứ 7, Chủ nhật/ }))
    await s.click(card.getByRole('button', { name: 'Đăng ký lớp' }))
    await p.waitForURL(/\/thanh-toan/); await s.settle()
    await s.click(p.getByLabel(/Kênh thanh toán thử nghiệm/))
    await s.click(p.getByRole('button', { name: 'Đặt hàng và thanh toán' }))
    await p.waitForURL(/\/thanh-toan\/ket-qua/); await s.settle()
  })
  await s.scene('Trang Lịch học liệt kê các buổi học, phòng học trực tuyến và đếm ngược tới buổi tiếp theo. Đến giờ, bấm Vào lớp để mở phòng học và được điểm danh tự động.', async () => {
    await s.go(`/hoc/${classSlug}`)
    await p.waitForURL(/\/lich-hoc$/); await s.settle()
    await s.scroll(700, 7)
  })
  await s.scene('Học viên tải lịch học về điện thoại, xem thông báo của lớp và nhắn tin cho giảng viên ngay trên trang này.', async () => {
    await p.getByRole('button', { name: 'Tải lịch học (.ics)' }).scrollIntoViewIfNeeded()
    await p.waitForTimeout(1200)
    await p.getByRole('heading', { name: 'Thông báo của lớp' }).scrollIntoViewIfNeeded()
  })
  await s.scene('Bận lịch? Trước ngày khai giảng, học viên tự chuyển sang lớp khác còn chỗ mà không cần liên hệ trung tâm.', async () => {
    const t = p.getByRole('region', { name: 'Chuyển lớp' })
    await t.scrollIntoViewIfNeeded()
    await s.click(t.getByRole('radio', { name: /K15 – Tối thứ 2, 4, 6/ }))
    await s.click(t.getByRole('button', { name: 'Chuyển sang lớp đã chọn' }))
    await p.getByText('Đã chuyển lớp').first().waitFor()
  })

  await s.scene('Bước 7: điểm thưởng. Học viên điểm danh mỗi ngày, mua khóa học hoặc giới thiệu bạn bè để tích điểm, rồi dùng điểm trừ tiền khi thanh toán.', async () => {
    await s.go('/hoc-vien/diem-thuong')
    await s.click(p.getByRole('button', { name: 'Điểm danh +5' }))
    await s.scroll(500, 5)
  })
  await s.scene('Chuông thông báo ở góc trên báo ngay các sự kiện như thanh toán, chứng chỉ, lịch học mà không cần tải lại trang.', async () => {
    await s.go('/')
    await s.click(p.getByRole('button', { name: /^Thông báo/ }))
    await p.waitForTimeout(4500)
  })
  await s.scene('Cần hỗ trợ, học viên bấm Chat với tư vấn viên ở góc phải, nhập câu hỏi và nhận trả lời trực tiếp.', async () => {
    await p.keyboard.press('Escape')
    const dock = p.getByRole('region', { name: 'Liên hệ EduViet' })
    await s.click(dock.getByRole('button', { name: /Chat với tư vấn viên/ }))
    const panel = p.getByRole('dialog', { name: 'Chat với tư vấn viên' })
    const name = panel.getByLabel('Tên của bạn')
    if (await name.isVisible().catch(() => false) && !(await name.inputValue())) await s.type(name, STUDENT)
    const contact = panel.getByLabel(/Số điện thoại hoặc email/)
    if (await contact.isVisible().catch(() => false) && !(await contact.inputValue())) await s.type(contact, '0912 345 678')
    await s.type(panel.getByLabel('Nội dung cần tư vấn'), 'Khóa Power BI có lớp buổi tối không ạ?')
    await s.click(panel.getByRole('button', { name: 'Bắt đầu chat' }))
    await p.waitForTimeout(1500)
  })
  await s.card('HẾT PHẦN 1', 'Học viên', 'Tìm nhanh, học linh hoạt theo video hoặc theo lớp, có chứng chỉ xác minh và tiết kiệm nhờ điểm thưởng', 4000)
  await s.close()
})

// =====================================================================
// 2. GIẢNG VIÊN
// =====================================================================
test('2 giảng viên', async ({ browser }) => {
  const g = new Studio(browser, '2-giang-vien')
  const q = await g.open()
  await g.card('VIDEO DEMO EDUVIET · PHẦN 2', 'Hướng dẫn sử dụng cho Giảng viên',
    'Đăng nhập, soạn khóa học, gửi duyệt, theo dõi học viên, doanh thu, quản lý lớp học và điểm danh')

  await g.scene('Bước 1: đăng nhập. Mở trang Đăng nhập, nhập email và mật khẩu tài khoản giảng viên.', async () => {
    await login(g, accounts.instructor, '/giang-day')
  })
  await g.scene('Trang Tổng quan giảng dạy cho biết số học viên, doanh thu, đánh giá và biểu đồ doanh thu 12 tháng.', async () => {
    await g.scroll(700, 7); await q.waitForTimeout(600); await g.scroll(-700, 4)
  })

  await g.scene('Bước 2: tạo khóa học mới. Vào mục Khóa học, bấm Tạo khóa học, nhập tên và chọn danh mục.', async () => {
    await g.go('/giang-day/khoa-hoc')
    await g.click(q.getByRole('button', { name: 'Tạo khóa học' }).first())
    const d = q.getByRole('dialog', { name: 'Tạo khóa học' })
    await g.type(d.getByLabel('Tên khóa học'), 'Git và GitHub cho người mới')
    await d.getByLabel('Danh mục').selectOption({ label: 'Lập trình' })
  })
  await g.scene('Bấm Tạo và soạn nội dung. Khóa học mới ở trạng thái Nháp, chưa hiển thị công khai.', async () => {
    await g.click(q.getByRole('dialog', { name: 'Tạo khóa học' }).getByRole('button', { name: 'Tạo và soạn nội dung' }))
    await q.getByRole('heading', { level: 1, name: 'Git và GitHub cho người mới' }).waitFor()
  })
  await g.scene('Bước 3: soạn nội dung. Ở thẻ Chương và bài học, thêm chương, rồi thêm bài học với video tải lên hoặc đường dẫn video.', async () => {
    await g.click(q.getByRole('tab', { name: 'Chương & bài học' }))
    await g.type(q.getByLabel('Chương mới'), 'Bắt đầu với Git')
    await g.click(q.getByRole('button', { name: 'Thêm chương' }))
    await g.click(q.getByRole('button', { name: 'Thêm bài học' }))
    const l = q.getByRole('dialog', { name: 'Thêm bài học' })
    await g.type(l.getByLabel('Tên bài học'), 'Cài đặt Git')
    await l.getByLabel('Hoặc dán URL video (https)').fill('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4')
    await g.type(l.getByLabel('Thời lượng (phút)'), '8')
    await g.click(l.getByRole('button', { name: 'Lưu bài học' }))
  })
  await g.scene('Ở thẻ Bài kiểm tra, giảng viên tạo câu hỏi và đáp án. Bài kiểm tra dùng để xét cấp chứng chỉ.', async () => {
    await g.click(q.getByRole('tab', { name: 'Bài kiểm tra' }))
    await g.click(q.getByRole('button', { name: 'Tạo bài kiểm tra' }))
    const z = q.getByRole('dialog', { name: 'Tạo bài kiểm tra' })
    await g.type(z.getByLabel('Tên bài kiểm tra'), 'Kiểm tra Git')
    await g.type(z.getByLabel('Nội dung câu hỏi'), 'Lệnh nào khởi tạo kho Git?')
    await g.type(z.getByLabel('Nội dung đáp án 1'), 'git init')
    await g.type(z.getByLabel('Nội dung đáp án 2'), 'git start')
    await g.click(z.getByRole('button', { name: 'Lưu bài kiểm tra' }))
  })
  await g.scene('Bước 4: bấm Gửi duyệt. Hệ thống tự kiểm tra và nhắc phần còn thiếu, như mô tả hay ảnh đại diện, trước khi chuyển cho quản trị viên.', async () => {
    await g.click(q.getByRole('button', { name: 'Gửi duyệt' }))
    await q.getByText(/Khóa học còn thiếu/).first().waitFor()
  })

  await g.scene('Bước 5: theo dõi học viên. Mục Học viên cho biết ai đang học khóa nào, tiến độ đến đâu và bài nào hay bị bỏ dở.', async () => {
    await g.go('/giang-day/hoc-vien')
    await g.scroll(500, 5)
  })
  await g.scene('Mục Hỏi đáp tập hợp câu hỏi của học viên theo từng bài học để giảng viên trả lời.', async () => {
    await g.go('/giang-day/hoi-dap')
    await g.click(q.getByRole('button', { name: 'Tất cả', exact: true }).or(q.getByRole('tab', { name: 'Tất cả', exact: true })).first())
    await g.settle()
    await g.scroll(400, 4)
  })
  await g.scene('Bước 6: doanh thu. Sổ thu nhập ghi rõ từng khoản, phần chia sẻ và số dư; giảng viên gửi yêu cầu rút tiền ngay tại đây.', async () => {
    await g.go('/giang-day/doanh-thu')
    await g.scroll(700, 7); await q.waitForTimeout(500); await g.scroll(-700, 4)
  })
  await g.scene('Hồ sơ giảng viên gồm kinh nghiệm, chuyên môn và chứng nhận, hiển thị công khai để tăng uy tín với học viên.', async () => {
    await g.go('/giang-day/ho-so')
    await g.scroll(600, 6)
  })
  await g.scene('Bước 7: dạy theo lớp. Đăng xuất, rồi đăng nhập tài khoản giảng viên dạy lớp trực tuyến của Trung tâm Anh ngữ Mekong.', async () => {
    await s2logout(g)
    await login(g, CLASS_TEACHER, '/giang-day/khoa-hoc')
  })
  await g.scene('Mở khóa Luyện nói IELTS Speaking, chọn thẻ Lớp học. Mỗi lớp có ngày khai giảng, sĩ số, số học viên tối thiểu và các buổi học kèm link phòng học.', async () => {
    await g.go('/giang-day/khoa-hoc')
    await g.click(q.getByRole('link').filter({ hasText: CLASS_COURSE }).first())
    await g.settle()
    await g.click(q.getByRole('tab', { name: 'Lớp học' }))
    await g.settle()
    await g.scroll(600, 6)
  })
  await g.scene('Bấm Tạo lớp mới, nhập tên lớp, sĩ số tối đa và số học viên tối thiểu. Đủ số tối thiểu thì lớp tự mở; đến hạn chưa đủ, lớp vẫn mở hoặc tự hủy và hoàn tiền tùy giảng viên chọn.', async () => {
    await q.evaluate(() => window.scrollTo(0, 0)); await q.waitForTimeout(400)
    await g.click(q.getByRole('button', { name: 'Tạo lớp mới' }))
    const d = q.getByRole('dialog', { name: 'Tạo lớp mới' })
    await g.type(d.getByLabel('Tên lớp'), 'K17 – Tối thứ 3, 5')
    await g.type(d.getByLabel('Sĩ số tối đa'), '8')
    await g.type(d.getByLabel('Số học viên tối thiểu để mở lớp'), '4')
    await g.click(d.getByRole('button', { name: 'Tạo lớp' }))
  })
  await g.scene('Bấm Tạo nhiều buổi để xếp lịch cả khóa một lần, dùng chung một link phòng học Zoom.', async () => {
    const panel = q.locator('section, div').filter({ has: q.getByText('K17 – Tối thứ 3, 5', { exact: true }) })
      .filter({ has: q.getByRole('button', { name: 'Tạo nhiều buổi' }) }).last()
    await g.click(panel.getByRole('button', { name: 'Tạo nhiều buổi' }))
    const gen = q.getByRole('dialog', { name: /Tạo nhiều buổi/ })
    await g.type(gen.getByLabel('Link phòng học dùng chung'), 'https://zoom.us/j/1112223334')
    await g.click(gen.getByRole('button', { name: 'Tạo các buổi học' }))
  })
  await g.scene('Bấm Học viên ở mỗi lớp để xem danh sách và điểm danh từng buổi. Học viên vào lớp bằng nút Vào lớp được điểm danh tự động; giảng viên đánh dấu tay cho người học trực tiếp.', async () => {
    const k15 = q.locator('section, div').filter({ has: q.getByText('K15 – Tối thứ 2, 4, 6', { exact: true }) })
      .filter({ has: q.getByRole('button', { name: /Học viên \(/ }) }).last()
    await g.click(k15.getByRole('button', { name: /Học viên \(/ }))
    await q.getByRole('dialog', { name: /Học viên và điểm danh/ }).waitFor()
  })
  await g.scene('Bấm Gửi thông báo cho lớp: học viên nhận ngay trên trang Lịch học và qua chuông thông báo.', async () => {
    await q.keyboard.press('Escape')
    await q.waitForTimeout(400)
    const k15 = q.locator('section, div').filter({ has: q.getByText('K15 – Tối thứ 2, 4, 6', { exact: true }) })
      .filter({ has: q.getByRole('button', { name: 'Gửi thông báo cho lớp' }) }).last()
    await g.click(k15.getByRole('button', { name: 'Gửi thông báo cho lớp' }))
    const ann = q.getByRole('dialog', { name: /Gửi thông báo cho lớp/ })
    await g.type(ann.getByLabel('Tiêu đề'), 'Tài liệu buổi 1')
    await g.type(ann.getByLabel('Nội dung'), 'Các bạn tải đề luyện Part 2 trước buổi học nhé.')
    await g.click(ann.getByRole('button', { name: 'Gửi thông báo' }))
  })
  await g.card('HẾT PHẦN 2', 'Giảng viên', 'Chủ động soạn và bán khóa học, quản lý lớp và điểm danh, nắm tiến độ học viên, doanh thu minh bạch', 4000)
  await g.close()
})

// =====================================================================
// 3. QUẢN TRỊ VIÊN
// =====================================================================
test('3 quản trị viên', async ({ browser }) => {
  // Quay riêng phần 3 (DB mới): chuẩn bị học viên và tin nhắn chat tư vấn, không ghi hình
  if (process.env.DEMO_SEED_CHAT) {
    const ctx = await browser.newContext()
    const sp = await ctx.newPage()
    await sp.goto('/dang-ky')
    await sp.getByLabel('Họ và tên').fill(STUDENT)
    await sp.getByLabel('Email').fill(`minhan${Date.now() % 100000}@gmail.com`)
    await sp.getByLabel('Mật khẩu', { exact: true }).fill('Matkhau2026')
    await sp.getByLabel('Nhập lại mật khẩu').fill('Matkhau2026')
    await sp.getByRole('button', { name: 'Đăng ký' }).click()
    await sp.waitForURL((u) => u.pathname === '/')
    await sp.getByRole('region', { name: 'Liên hệ EduViet' }).getByRole('button', { name: /Chat với tư vấn viên/ }).click()
    const panel = sp.getByRole('dialog', { name: 'Chat với tư vấn viên' })
    const name = panel.getByLabel('Tên của bạn')
    if (await name.isVisible().catch(() => false) && !(await name.inputValue())) await name.fill(STUDENT)
    const contact = panel.getByLabel(/Số điện thoại hoặc email/)
    if (await contact.isVisible().catch(() => false) && !(await contact.inputValue())) await contact.fill('0912 345 678')
    await panel.getByLabel('Nội dung cần tư vấn').fill('Khóa Power BI có lớp buổi tối không ạ?')
    await panel.getByRole('button', { name: 'Bắt đầu chat' }).click()
    await panel.getByText('Khóa Power BI có lớp buổi tối không ạ?').waitFor()
    await ctx.close()
  }

  const a = new Studio(browser, '3-quan-tri')
  const r = await a.open()
  await a.card('VIDEO DEMO EDUVIET · PHẦN 3', 'Hướng dẫn sử dụng cho Quản trị viên',
    'Đăng nhập, tổng quan, duyệt khóa học, lớp học, chat tư vấn, người dùng, báo cáo, nhật ký và cài đặt')

  await a.scene('Bước 1: đăng nhập bằng tài khoản quản trị viên. Hệ thống tự chuyển tới khu vực Quản trị.', async () => {
    await login(a, accounts.admin, '/quan-tri')
  })
  await a.scene('Trang Tổng quan hệ thống hiển thị doanh thu, người dùng, khóa học. Huy hiệu đỏ trên menu báo số việc cần xử lý, cập nhật tức thì.', async () => {
    await a.scroll(700, 7); await r.waitForTimeout(500); await a.scroll(-700, 4)
  })

  await a.scene('Bước 2: duyệt khóa học. Mục Khóa học liệt kê các khóa đang chờ duyệt; quản trị viên xem nội dung rồi bấm Duyệt hoặc Từ chối kèm lý do.', async () => {
    await a.go('/quan-tri/khoa-hoc')
    await r.getByRole('row', { name: /Docker và Kubernetes cho Developer/ }).waitFor()
  })
  await a.scene('Bấm Duyệt: khóa học được xuất bản và hiện ngay trên trang công khai.', async () => {
    await a.click(r.getByRole('row', { name: /Docker và Kubernetes cho Developer/ }).getByRole('button', { name: 'Duyệt' }))
    await r.waitForTimeout(1200)
  })

  await a.scene('Mục Lớp học giúp theo dõi sĩ số mọi lớp, lọc theo hình thức học và hủy lớp kèm lý do khi cần; học viên được báo và hoàn tiền tự động.', async () => {
    await a.go('/quan-tri/lop-hoc')
    await r.getByLabel('Hình thức').selectOption('LiveOnline')
    await a.settle()
    await a.scroll(400, 4)
  })

  await a.scene('Bước 3: chat tư vấn. Tin nhắn của khách và học viên đến ngay theo thời gian thực. Chọn cuộc trò chuyện để trả lời.', async () => {
    await a.go('/quan-tri/chat-tu-van')
    const mine = r.getByRole('button', { name: new RegExp(STUDENT) }).first()
    const item = (await mine.isVisible({ timeout: 3000 }).catch(() => false)) ? mine : r.getByRole('button', { name: /Chị Ngọc Hân/ }).first()
    await a.click(item)
  })
  await a.scene('Nhập câu trả lời và bấm Gửi; học viên nhận được ngay trên khung chat của mình.', async () => {
    const box = r.getByLabel(/^Trả lời /).first()
    await a.type(box, 'Dạ có lớp tối thứ 3 và thứ 5 ạ. Mình gửi lịch chi tiết nhé!')
    await a.click(r.getByRole('button', { name: 'Gửi', exact: true }))
    await r.waitForTimeout(2500)
  })

  await a.scene('Bước 4: quản lý người dùng. Tìm theo tên hoặc email, khóa tài khoản, phân vai trò và xác minh giảng viên.', async () => {
    await a.go('/quan-tri/nguoi-dung')
    await a.type(r.getByLabel('Tìm kiếm'), 'minhan')
    await r.waitForTimeout(1200)
  })
  await a.scene('Mục Đơn hàng và Hoàn tiền giúp tra cứu giao dịch, xử lý yêu cầu hoàn tiền của học viên.', async () => {
    await a.go('/quan-tri/don-hang')
    await r.waitForTimeout(800)
    await a.go('/quan-tri/hoan-tien')
    await a.click(r.getByRole('button', { name: 'Tất cả', exact: true }).or(r.getByRole('tab', { name: 'Tất cả', exact: true })).first())
    await a.settle()
  })

  await a.scene('Bước 5: báo cáo thống kê. Chọn khoảng thời gian để xem doanh thu theo tháng, khóa học bán chạy và tỷ lệ hoàn thành.', async () => {
    await a.go('/quan-tri/bao-cao')
    await a.click(r.getByRole('button', { name: '12 tháng' }))
    await a.settle()
    await a.scroll(800, 8)
  })
  await a.scene('Bấm Xuất CSV để tải số liệu về và xử lý tiếp bằng Excel.', async () => {
    await a.scroll(-800, 4)
    await a.click(r.getByRole('button', { name: /Xuất CSV/ }).first())
    await r.waitForTimeout(1000)
  })

  await a.scene('Bước 6: Nhật ký ghi lại mọi thao tác của quản trị viên: ai làm gì, lúc nào, để dễ kiểm tra.', async () => {
    await a.go('/quan-tri/nhat-ky')
    await a.scroll(400, 4)
  })
  await a.scene('Trang Cài đặt cho phép đổi chính sách như số ngày hoàn tiền, điểm thưởng, chat tư vấn. Thay đổi áp dụng ngay, không cần khởi động lại.', async () => {
    await a.go('/quan-tri/cai-dat')
    await a.scroll(900, 9)
  })
  await a.card('HẾT PHẦN 3', 'Quản trị viên', 'Vận hành tập trung, không bỏ sót việc, quyết định dựa trên số liệu', 4000)
  await a.close()
})
