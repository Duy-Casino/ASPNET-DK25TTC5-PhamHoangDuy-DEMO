# Báo cáo tiến độ Tuần 04

| | |
| --- | --- |
| Đồ án | Website bán khóa học trực tuyến (EduViet) |
| Sinh viên | Phạm Hoàng Duy, MSSV 170125375, lớp DK25TTC5 |
| Thời gian | **Thứ Năm 26/11/2026 – Thứ Tư 02/12/2026** |
| Trạng thái | Đã kết thúc (chốt số liệu ngày 02/12/2026) |
| Commit trong tuần | 26 commit, từ `93b7c29` (27/11) đến `81caa9e` (02/12) |

## 1. Tóm tắt tuần

- Hoàn thành **nhóm 2: tăng doanh số** gồm 6 tính năng: yêu thích, gợi ý khóa học, flash sale, combo, mua tặng, email nhắc giỏ hàng.
- CSDL thêm 4 bảng (`WishlistItems`, `Bundles`, `BundleCourses`, `CourseGifts`) và 4 cột (`Courses.DiscountEndsAt`, `Carts.ReminderSentAt`, `Orders.BundleId`, `Orders.IsGift`); tổng **48 bảng**, migration thứ 6 `SalesGrowth` kèm script SQL Server.
- Rà soát trải nghiệm người học: phát hiện **video bài học mẫu không phát được** (máy chủ ngoài trả 403, trang chỉ hiện khung đen). Đã đóng gói video mẫu cùng Frontend và thêm thông báo lỗi kèm nút tải lại.
- Thêm **tiện ích người học**: hỏi đáp theo từng bài học, ghi chú gắn mốc thời gian video, email nhắc học khi bỏ dở, tùy chọn tắt email nhắc nhở. CSDL thêm 3 bảng (51 bảng), migration thứ 7 `LearnerTools`.
- Rà soát khu vực Admin: **chưa có trang nào theo dõi tiến độ học** và học viên **hết lượt bài kiểm tra cuối khóa thì bị kẹt** (không ai được báo, không ai cấp thêm lượt được). Đã bổ sung trang **Tiến độ học tập**, quy trình xử lý khi chưa đạt bài cuối khóa, các thao tác xử lý sự cố và trang **Hỗ trợ học tập**. CSDL thêm 3 bảng (54 bảng), migration thứ 8 `LearningSupport`.
- Rà soát toàn bộ công cụ Admin, bổ sung **8 công cụ quản trị**: báo cáo theo khoảng ngày, kiểm duyệt đánh giá, đăng ký làm giảng viên, thông báo hàng loạt, nhật ký quản trị, cài đặt hệ thống có hiệu lực ngay, trạng thái hệ thống, xuất CSV người dùng/tiến độ. CSDL thêm 4 bảng (58 bảng), migration thứ 9 `AdminTools`.
- Bổ sung **tiện ích người học và giảng viên**: tốc độ phát được nhớ, phím tắt, tự chuyển bài, phụ đề `.vtt`/`.srt`, tìm bài trong mục lục, lọc và luyện lại câu sai, gợi ý khi gõ tìm kiếm, đăng nhập bằng Google; giảng viên lọc học viên hết lượt/bỏ dở và cấp thêm lượt. CSDL thêm 1 cột, migration thứ 10 `LessonSubtitles`.
- Mở rộng kênh bán: **đơn vị liên kết** (trung tâm đào tạo, trường học, doanh nghiệp) đăng ký bán khóa học, quản lý đội ngũ giảng viên, nhận doanh thu vào sổ riêng và rút tiền. CSDL thêm 3 bảng (61 bảng), migration thứ 11 `Organizations`.
- Rà soát đồng bộ thông tin đơn vị giữa trang người dùng và Admin, sửa 9 chỗ thiếu (Admin xem/sửa hồ sơ, chuyển quyền Chủ đơn vị, tên đơn vị ở Duyệt khóa học/Người dùng/Báo cáo, tải logo và ảnh bìa, ghi chú doanh thu giảng viên, lọc khóa học theo đơn vị, gợi ý tìm kiếm, sitemap).
- Dữ liệu mẫu thêm 4 đơn vị liên kết (tiếng Anh, tiếng Trung, quản trị doanh nghiệp, tin học) với 14 khóa học theo lĩnh vực.
- Đa dạng **hình thức khóa học**: tự học, lớp trực tuyến (Zoom, Google Meet, Teams), kết hợp, học tại địa điểm. Khóa theo lớp có sĩ số giới hạn, số tối thiểu để mở lớp, tự mở hoặc hủy lớp khi đến hạn, lịch học có điểm danh; Admin quản lý lớp, xếp/chuyển lớp, chỉnh quy tắc lớp học. CSDL thêm 3 bảng (64 bảng), migration thứ 12 `CourseClasses`. Trang Lịch học của học viên có link phòng học, thêm vào lịch, thông báo của lớp, nhắn tin giảng viên, nhắc trước 24 giờ và trước 60 phút; giảng viên gửi thông báo cho cả lớp (migration thứ 13 `ClassSessionReminders`).
- **Banner quảng cáo** cho nhãn hàng, đối tác ở 4 vị trí có giới hạn (dải lớn trang chủ, giữa trang, trong danh sách khóa học, cột hai bên màn hình rộng), luôn có nhãn "Quảng cáo", không xuất hiện ở trang học và thanh toán; Admin quản lý, xem lượt hiển thị, lượt nhấn, CTR. Migration thứ 14 `AdBanners` (65 bảng).
- **Liên hệ và chat tư vấn**: cụm nút nổi gọi hotline, chat Zalo, chat Fanpage (Messenger) và chat trực tuyến trên web; chat realtime bằng SignalR giữa khách (không cần đăng nhập) và tư vấn viên, có báo đang nhập, tin chưa đọc, kết thúc và mở lại; Admin trả lời ở trang Chat tư vấn, đổi kênh liên hệ trong Cài đặt. Migration thứ 15 `SupportChat` (67 bảng).
- **Thông báo realtime**: mọi thông báo được đẩy ngay qua SignalR khi vừa lưu; popup nhắc kèm nút "Xem", chuông rung, số chưa đọc trên tiêu đề tab, thông báo trình duyệt khi ở tab khác; chuông có ở trang học viên và quản trị, trang Thông báo riêng; Admin có huy hiệu số việc cần xử lý trên menu (khóa chờ duyệt, hoàn tiền, rút tiền, đăng ký giảng viên, đơn vị, hỗ trợ, chat tư vấn) cập nhật tức thì.
- **Hồ sơ cá nhân và hồ sơ năng lực**: đổi ảnh đại diện nhanh, độ hoàn thiện hồ sơ; hồ sơ năng lực tổng hợp khóa đã hoàn thành, chứng chỉ có mã xác minh, giờ học, điểm kiểm tra, 12 thành tích tự tính, kỹ năng, hành trình học tập; chia sẻ công khai qua đường dẫn riêng cho nhà tuyển dụng hoặc giữ riêng tư. Migration thứ 16 `LearnerPortfolio`.
- **Rà soát liên kết trang và quản trị**: 237 lời gọi API của giao diện đều khớp backend; bổ sung thông tin liên hệ một nguồn từ Cài đặt, báo cáo vi phạm (hỏi đáp, tin nhắn, hồ sơ) với trang xử lý cho Admin, Admin ẩn/hiện hồ sơ năng lực, Admin sửa trang Giới thiệu và Chính sách. Migration thứ 17 `ModerationAndPages` (69 bảng).
- **Tìm kiếm tương đối** (30/11–02/12): tìm không dấu, không phân biệt hoa thường, nhiều từ, theo tên giảng viên; thêm cột `Courses.SearchText`, migration thứ 18 `CourseSearchText`.
- **Tài liệu đồ án**: báo cáo đồ án bổ sung các chức năng mở rộng (mục 1.9, 2.9, 3.5), mục 1.10 công trình liên quan, chấm thử theo phiếu đánh giá và thống nhất số liệu (91 trang); tài liệu kỹ thuật theo phiên bản 30/11; slide bảo vệ 19 slide có lời trình bày thu âm; video demo hướng dẫn sử dụng theo 3 vai trò có thuyết minh (9 phút 29 giây).
- Kiểm thử cuối tuần: **backend 105/105, E2E 43/43** đạt.

| Chỉ số | Cuối tuần 03 | Cuối tuần 04 (02/12) |
| --- | --- | --- |
| Test backend | 55 | 105 |
| Kịch bản E2E | 27 | 43 |
| Bảng dữ liệu | 44 | 69 |
| Migration CSDL | 5 | 18 (thêm `SalesGrowth`, `LearnerTools`, `LearningSupport`, `AdminTools`, `LessonSubtitles`, `Organizations`, `CourseClasses`, `ClassSessionReminders`, `AdBanners`, `SupportChat`, `LearnerPortfolio`, `ModerationAndPages`, `CourseSearchText`) |

## 2. Công việc theo ngày

| Ngày | Nội dung | Kiểm thử |
| --- | --- | --- |
| Thứ Năm 26/11 | Không có thay đổi mã nguồn | |
| Thứ Sáu 27/11 | Nhóm 2 "tăng doanh số": yêu thích, gợi ý, flash sale, combo, mua tặng, nhắc giỏ hàng; 5 trang mới (`/combo`, `/combo/:slug`, `/qua-tang/:mã`, `/hoc-vien/yeu-thich`, `/quan-tri/combo`) | 61/61 backend, 28/28 E2E |
| Thứ Sáu 27/11 | Rà soát trải nghiệm người học; sửa video mẫu; hỏi đáp theo bài, ghi chú theo mốc thời gian, nhắc học, tắt email nhắc nhở; trang `/giang-day/hoi-dap` | 65/65 backend, 29/29 E2E |
| Thứ Sáu 27/11 | Quản lý học tập cho Admin: trang Tiến độ học tập, chi tiết học viên và dòng thời gian, quy trình hết lượt bài kiểm tra cuối khóa, thao tác xử lý sự cố, báo sự cố và trang Hỗ trợ học tập | 69/69 backend, 30/30 E2E |
| Thứ Sáu 27/11 | Tiện ích người học và giảng viên: trình phát (tốc độ, phím tắt, tự chuyển bài, phụ đề), tìm bài trong mục lục, ôn câu sai, gợi ý tìm kiếm, đăng nhập Google, trang Học viên của giảng viên lọc theo tình trạng và cấp thêm lượt | 81/81 backend, 34/34 E2E |
| Chủ Nhật 29/11 | Đơn vị liên kết: đăng ký và duyệt đơn vị, mời thành viên, khóa học mang tên đơn vị, sổ thu nhập và rút tiền của đơn vị, khu vực `/quan-ly-don-vi`, trang công khai `/don-vi`, trang Admin `/quan-tri/don-vi` | 85/85 backend, 36/36 E2E |
| Chủ Nhật 29/11 | Đồng bộ thông tin đơn vị: chi tiết và sửa hồ sơ đơn vị cho Admin, chuyển quyền Chủ đơn vị, lọc theo loại; đơn vị ở Duyệt khóa học, Người dùng, Báo cáo; tải logo, ảnh bìa; ghi chú doanh thu giảng viên; lọc khóa học theo đơn vị, gợi ý tìm kiếm, sitemap | 87/87 backend, 37/37 E2E |
| Chủ Nhật 29/11 | Hình thức khóa học và lớp học: lớp giới hạn sĩ số, tự mở/hủy lớp, chọn lớp khi mua, lịch học và vào lớp có điểm danh, chuyển lớp, nhắc lịch; quản lý lớp cho giảng viên; trang Lớp học, xếp/chuyển lớp, cài đặt quy tắc lớp cho Admin | 96/96 backend, 38/38 E2E |
| Chủ Nhật 29/11 | Trang Lịch học cho học viên lớp; giao diện hướng A (trang chủ, thẻ khóa học, trang chi tiết); banner quảng cáo; liên hệ và chat tư vấn SignalR; thông báo realtime; hồ sơ năng lực | 100/100 backend, 41/41 E2E |
| Thứ Hai 30/11 | Rà soát liên kết trang ↔ Admin: liên hệ một nguồn, báo cáo vi phạm, Admin ẩn hồ sơ, sửa trang nội dung; bổ sung chức năng mở rộng vào báo cáo đồ án; tài liệu kỹ thuật phiên bản 30/11 | 105/105 backend, 43/43 E2E |
| Thứ Ba 01/12 | Không có commit | |
| Thứ Tư 02/12 | Rà soát theo phiếu đánh giá: tìm kiếm tương đối; sửa danh mục tài liệu tham khảo; chấm thử và sửa báo cáo đồ án; slide 19 slide; video demo có thuyết minh, slide có lời trình bày | 105/105 backend, 43/43 E2E |

## 3. Chức năng mới

| Chức năng | Mô tả |
| --- | --- |
| Yêu thích | Nút trái tim trên mọi thẻ khóa học và trang chi tiết; trang "Khóa học yêu thích" thêm vào giỏ hoặc bỏ yêu thích. Chưa đăng nhập thì chuyển sang trang đăng nhập |
| Gợi ý khóa học | "Học viên cũng quan tâm": khóa học mà người đã mua khóa này cũng mua (tính từ dữ liệu ghi danh thật), thiếu thì bổ sung khóa cùng chủ đề được học nhiều. Không gợi ý khóa đã sở hữu, đã có trong giỏ hoặc của chính giảng viên. Có ở trang chi tiết và giỏ hàng |
| Flash sale | Giảng viên đặt giá khuyến mãi kèm thời điểm kết thúc (tối đa 90 ngày), cả khi khóa học đang bán, không cần duyệt lại. Thẻ khóa học có nhãn "Còn …", trang chi tiết có đồng hồ đếm ngược. Hết hạn thì máy chủ tự tính giá gốc khi báo giá và đặt hàng |
| Combo | Admin tạo combo 2–10 khóa đang xuất bản, giá thấp hơn tổng giá gốc. Giá combo được chia cho từng khóa theo tỷ lệ giá gốc nên mã giảm giá, điểm thưởng, thu nhập giảng viên, hoàn tiền vẫn tính đúng. Combo chỉ bán trọn bộ; combo đã có đơn không xóa được, chỉ ẩn |
| Mua tặng | Ở trang thanh toán chọn "Mua tặng người khác", nhập email, tên, lời nhắn. Người mua không được ghi danh. Thanh toán xong, người nhận nhận email có liên kết `/qua-tang/:mã`; phải đăng nhập bằng đúng email được tặng mới nhận được. Hoàn tiền đơn quà đã nhận thì thu hồi quyền học của người nhận |
| Nhắc giỏ hàng | Công việc nền chạy mỗi giờ: giỏ có khóa học thêm vào quá 24 giờ chưa thanh toán thì gửi email liệt kê khóa học (báo nếu flash sale sắp kết thúc). Mỗi lần giỏ thay đổi chỉ nhắc một lần. Cấu hình mục `CartReminder` |

### Tiện ích người học

| Chức năng | Mô tả |
| --- | --- |
| Sửa video bài học | Video mẫu cũ trỏ tới bucket công khai của Google, nay bị chặn (403). Thay bằng video mẫu tự tạo (40 giây, 240 KB) đóng gói trong `public/videos/demo`; DB demo cũ tự chuyển đường dẫn khi khởi động. Video lỗi thì trình học hiện thông báo và nút "Tải lại video" (lấy lại liên kết có chữ ký) |
| Hỏi đáp theo bài học | Tab "Hỏi đáp" dưới video: học viên đã ghi danh, giảng viên của khóa và Admin cùng xem, cùng trả lời; câu trả lời của giảng viên có nhãn "Giảng viên"; người hỏi hoặc giảng viên đánh dấu "Đã giải đáp". Giảng viên nhận thông báo khi có câu hỏi, học viên nhận thông báo khi có trả lời. Trang `/giang-day/hoi-dap` gom câu hỏi chưa trả lời |
| Ghi chú theo mốc thời gian | Tab "Ghi chú": ghi chú riêng tư, tự gắn giây hiện tại của video; bấm mốc thời gian để tua tới đúng đoạn; sửa, xóa; sắp xếp theo thời gian video |
| Nhắc học | Công việc nền mỗi 6 giờ: khóa học đang dở mà học viên không vào học 7 ngày thì gửi một email (gom các khóa) kèm thông báo "Học tiếp nhé!"; mỗi đợt bỏ dở nhắc một lần, quay lại học rồi bỏ dở tiếp mới nhắc lại |
| Tắt email nhắc nhở | Hồ sơ cá nhân có công tắc "Nhận email nhắc nhở" áp dụng cho nhắc học và nhắc giỏ hàng; email giao dịch vẫn gửi |

### Quản lý học tập và xử lý sự cố

**Quy trình khi học viên chưa đạt bài kiểm tra cuối khóa**

| Bước | Hệ thống làm gì |
| --- | --- |
| 1. Nộp bài chưa đạt, còn lượt | Hiện điểm, đáp án đúng và giải thích từng câu; khung "Chưa đạt? Đây là cách làm tiếp": xem lại câu sai, ôn lại bài học, làm lại khi sẵn sàng, còn N lượt |
| 2. Hết lượt mà chưa đạt | Không cho bắt đầu lượt mới; học viên nhận thông báo "Đã hết lượt làm bài kiểm tra"; trang bài kiểm tra hiện khung hướng dẫn và nút "Gửi yêu cầu cấp thêm lượt" |
| 3. Gửi yêu cầu | Admin nhận thông báo (giảng viên cũng được báo); học viên ở nhóm "Hết lượt, chưa đạt" trên trang Tiến độ học tập |
| 4. Admin xử lý | Mở chi tiết học viên, xem các lượt đã làm, bấm "Cấp thêm lượt" (1–5 lượt, ghi lý do); yêu cầu tự đóng, học viên nhận thông báo và làm tiếp được ngay. Hoặc từ chối kèm phản hồi |
| 5. Đạt | Tiến độ tính lại, khóa học hoàn thành, chứng chỉ tự cấp như bình thường |

**Thao tác xử lý sự cố trên trang chi tiết học viên** (đều bắt buộc lý do, ghi vào nhật ký và dòng thời gian)

| Thao tác | Dùng khi |
| --- | --- |
| Cấp thêm lượt kiểm tra | Học viên hết lượt mà chưa đạt |
| Đánh dấu / bỏ hoàn thành bài học | Tiến độ không được ghi nhận (mất mạng khi xem), hoặc ghi nhầm |
| Tính lại tiến độ và cấp chứng chỉ | Đủ điều kiện nhưng chưa có chứng chỉ, tiến độ hiển thị sai |
| Đặt lại tiến độ | Học viên muốn học lại từ đầu (không làm được khi đã có chứng chỉ) |
| Thu hồi / khôi phục quyền học | Giao dịch bị hủy, vi phạm điều khoản / đã giải quyết xong |
| Cấp quyền học thủ công | Thanh toán ngoài hệ thống, cổng thanh toán lỗi |

Học viên có nút **"Báo sự cố"** trên thanh trình học (video không phát, tiến độ không lưu, chưa nhận chứng chỉ, khác) và xem được trạng thái, phản hồi của từng yêu cầu.

### Công cụ quản trị

| Chức năng | Mô tả |
| --- | --- |
| Báo cáo | `/quan-tri/bao-cao`: doanh thu thực, hoàn tiền, ghi danh, người dùng mới theo khoảng ngày; biểu đồ theo tháng; khóa học bán chạy (tỷ lệ hoàn thành, đánh giá, số hoàn tiền); giảng viên nổi bật; xuất CSV. Nút "Bài học" cho biết tỷ lệ học viên hoàn thành từng bài và bài bị bỏ dở nhiều nhất; giảng viên xem được cho khóa của mình |
| Kiểm duyệt đánh giá | `/quan-tri/danh-gia`: lọc theo số sao, trạng thái hiển thị, từ khóa; ẩn/hiện đánh giá |
| Đăng ký làm giảng viên | Người dùng gửi hồ sơ tại `/dang-ky-giang-day` (liên kết ở menu tài khoản và chân trang). Admin duyệt tại `/quan-tri/dang-ky-giang-vien`: duyệt thì tự cấp vai trò Giảng viên, chép chức danh/giới thiệu sang hồ sơ giảng viên; từ chối phải ghi lý do, người dùng gửi lại được |
| Thông báo hàng loạt | `/quan-tri/thong-bao`: chọn nhóm người nhận (tất cả, học viên, giảng viên, học viên một khóa), xem trước số người nhận, xác nhận trước khi gửi; tùy chọn gửi email (bỏ qua người đã tắt email nhắc nhở); lịch sử đã gửi |
| Nhật ký quản trị | Bộ lọc toàn cục ghi mọi yêu cầu thay đổi dữ liệu dưới `/api/admin` (người làm, thao tác, dữ liệu gửi lên, mã kết quả, IP), cả thao tác thất bại. Trang `/quan-tri/nhat-ky` lọc theo từ khóa, kết quả, ngày; xuất CSV |
| Cài đặt hệ thống | `/quan-tri/cai-dat`: tỷ lệ chia doanh thu, số ngày giữ tiền, mức rút tối thiểu, chính sách hoàn tiền, thông tin bên bán trên biên nhận, bật/tắt và thời gian email nhắc. Lưu vào bảng `SystemSettings`, nạp vào cấu hình đang chạy nên có hiệu lực ngay; trang Chính sách hoàn tiền hiển thị theo giá trị mới; "Về mặc định" xóa giá trị ghi đè |
| Trạng thái hệ thống | `/quan-tri/he-thong`: CSDL (migration chưa áp dụng), SMTP, từng cổng thanh toán, lưu trữ tệp; 3 công việc nền với lần chạy gần nhất, kết quả và nút "Chạy ngay"; 20 email gần nhất (địa chỉ được che) và số lỗi 24 giờ |
| Xuất CSV | Người dùng (theo bộ lọc vai trò, từ khóa) và tiến độ học tập (theo tình trạng) |

### Tiện ích người học và giảng viên

| Chức năng | Mô tả |
| --- | --- |
| Trình phát | Thanh công cụ dưới video: tốc độ 0,75–2x (nhớ trong trình duyệt), bật/tắt phụ đề, bật/tắt tự chuyển bài, bảng phím tắt. Phím tắt: Space/K phát–dừng, ←/→ (J/L) tua 10 giây, Shift+</> đổi tốc độ, M tắt tiếng, C phụ đề, F toàn màn hình; không bắt phím khi đang gõ chữ. Hết video: đếm ngược 5 giây sang bài tiếp (hiện tên bài), có nút "Phát ngay" và "Ở lại bài này" |
| Phụ đề | Giảng viên tải `.vtt` hoặc `.srt` (tối đa 2 MB) trong hộp sửa bài học, hoặc bằng nút phụ đề trên từng bài khi khóa đã xuất bản. Máy chủ kiểm tra dòng thời gian, đổi SRT sang WebVTT, lưu riêng tư; học viên nhận URL có chữ ký như video |
| Tìm bài trong mục lục | Ô tìm ở đầu mục lục trình học, lọc bài học và bài kiểm tra theo tên bài hoặc tên chương, gõ không dấu vẫn khớp, báo số kết quả |
| Ôn câu sai | Trang kết quả có bộ lọc "Tất cả / Câu sai" và chế độ "Luyện lại câu sai": làm từng câu theo thứ tự ngẫu nhiên, bấm "Kiểm tra" để xem đúng/sai và giải thích; không tính điểm, không tốn lượt |
| Gợi ý tìm kiếm | Gõ từ 2 ký tự vào ô tìm kiếm đầu trang: tối đa 6 khóa học, 3 giảng viên, 3 danh mục (`GET /api/courses/suggest`); chọn bằng chuột hoặc phím mũi tên + Enter, Escape đóng gợi ý; dòng "Xem tất cả kết quả" |
| Đăng nhập bằng Google | Nút Google Identity Services ở trang đăng nhập và đăng ký. Máy chủ xác minh ID token (chữ ký theo khóa công khai của Google, issuer, audience = Client ID, hạn dùng), chỉ nhận email đã được Google xác minh; tìm theo liên kết Google, nếu chưa có thì gắn vào tài khoản cùng email, nếu chưa có tài khoản thì tạo mới vai trò Học viên. Nút chỉ hiện khi đã cấu hình `Authentication:Google:ClientId` |
| Học viên cần hỗ trợ | Trang `/giang-day/hoc-vien` lọc theo tình trạng (hết lượt kiểm tra, bỏ dở > 14 ngày, chưa bắt đầu, đang học, hoàn thành) kèm số lượng; học viên cần hỗ trợ xếp lên đầu; cột tình trạng ghi rõ bài kiểm tra và số lượt đã dùng. Giảng viên cấp thêm 1–3 lượt cho học viên trong khóa của mình (ghi lý do, học viên nhận thông báo); xem tỷ lệ hoàn thành từng bài của khóa đang lọc |

### Đơn vị liên kết (mở rộng kênh bán)

Trước đây chỉ giảng viên cá nhân tự bán khóa học. Nay trung tâm đào tạo, trường học, doanh nghiệp tham gia như một **đơn vị bán khóa học**.

| Chức năng | Mô tả |
| --- | --- |
| Đăng ký và duyệt | Người đại diện gửi hồ sơ tại `/dang-ky-don-vi` (tên, loại đơn vị, mã số thuế/số quyết định, liên hệ). Admin xem tại `/quan-tri/don-vi`: duyệt (kèm tỷ lệ chia doanh thu riêng, để trống = mặc định 75% trong Cài đặt), từ chối có lý do (đơn vị sửa hồ sơ là tự gửi duyệt lại), tạm ngừng/mở lại, đổi tỷ lệ. Duyệt xong người đại diện được cấp vai trò Giảng viên |
| Thành viên | Vai trò Chủ đơn vị, Quản lý, Giảng viên. Mời bằng email; người nhận đăng nhập đúng email (đã xác nhận) để chấp nhận tại `/loi-moi-don-vi`, lời mời hết hạn sau 14 ngày; chỉ Chủ đơn vị mời/đổi vai trò Quản lý. Xóa thành viên thì khóa học của họ trở về khóa tự bán |
| Khóa học của đơn vị | Giảng viên chọn "Đơn vị phát hành" trong trang soạn khóa học; khóa mang tên đơn vị trên thẻ khóa học và trang chi tiết. Giảng viên không tự gỡ khóa khỏi đơn vị được (doanh thu đang thuộc đơn vị); Chủ đơn vị/Quản lý gỡ được |
| Doanh thu | Khi đơn được thanh toán, dòng thu nhập của khóa thuộc đơn vị ghi vào **sổ riêng của đơn vị** theo tỷ lệ của đơn vị (ảnh chụp tại thời điểm bán), không tính vào số dư cá nhân giảng viên. Chủ đơn vị rút tiền như giảng viên (giữ 7 ngày, tối thiểu 100.000đ, một yêu cầu chờ xử lý); Admin thấy tên đơn vị trong trang Chi trả và Doanh thu. Hoàn tiền trừ lại vào sổ của đơn vị |
| Khu vực quản lý | `/quan-ly-don-vi/:id`: tổng quan (doanh số, có thể rút, học viên, biểu đồ 6 tháng, khóa nổi bật), khóa học, thành viên và lời mời, doanh thu, hồ sơ đơn vị. Tab "Đơn vị" xuất hiện trong thanh bên khi người dùng là Chủ đơn vị/Quản lý |
| Trang công khai | `/don-vi` (tìm theo tên, lọc theo loại đơn vị) và `/don-vi/:slug` (ảnh bìa, giới thiệu, đội ngũ giảng viên, khóa học, liên hệ); `/khoa-hoc?don-vi=...` lọc khóa học của một đơn vị; gợi ý tìm kiếm và sitemap có đơn vị. Dữ liệu mẫu: 5 đơn vị (Tin học DataPro, Anh ngữ Mekong, Hoa ngữ Đông Phương, Viện Doanh Trí, Tin học Sao Việt) với 16 khóa học theo lĩnh vực, có học viên, đánh giá và sổ thu nhập; tự thêm vào DB demo đã có |
| Quản trị đơn vị | Admin mở "Chi tiết" để xem hồ sơ đầy đủ (giới thiệu, website, logo, ảnh bìa, người và thời điểm xử lý), thành viên, khóa học, doanh số và số dư; sửa hồ sơ và đường dẫn trang đơn vị; chuyển quyền Chủ đơn vị khi đổi người đại diện (chủ cũ thành Quản lý); lọc theo loại. Duyệt khóa học, Người dùng, Báo cáo (bảng doanh số theo đơn vị, cột đơn vị trong CSV) đều hiện đơn vị. Trang Doanh thu của giảng viên ghi rõ khóa nào đang thuộc đơn vị và doanh số qua đơn vị |

### Hình thức khóa học và lớp học

| Chức năng | Mô tả |
| --- | --- |
| Hình thức | Tự học (E-learning, như trước), Lớp trực tuyến, Kết hợp (video + buổi học trực tuyến), Học tại địa điểm. Giảng viên chọn trong thông tin khóa học; thẻ khóa học hiện hình thức và ngày khai giảng gần nhất; trang Khóa học lọc theo hình thức |
| Lớp học | Mỗi lớp: tên, mô tả lịch, ngày khai giảng/kết thúc, hạn đăng ký, sĩ số tối đa, số tối thiểu để mở lớp, nền tảng (Zoom, Google Meet, Microsoft Teams, khác) hoặc địa điểm. Khóa theo lớp cần ít nhất một lớp mới gửi duyệt được |
| Đăng ký | Học viên chọn lớp ở thẻ mua hàng (giỏ hàng, mua ngay, mua tặng). Chỗ được giữ khi đơn đang chờ thanh toán và khi quà tặng chưa được nhận; lớp đủ chỗ hoặc hết hạn đăng ký thì không chọn được |
| Mở/hủy lớp | Đủ số tối thiểu: lớp tự chuyển "Đã đủ điều kiện mở lớp", học viên và giảng viên được thông báo. Đến hạn đăng ký: đủ hoặc chọn "vẫn mở đúng lịch" thì mở; ngược lại hủy lớp, hủy đơn đang giữ chỗ, tự tạo yêu cầu hoàn tiền cho học viên đã trả tiền. Đến ngày khai giảng thì "Đang học", qua ngày kết thúc thì "Đã kết thúc" (công việc nền mỗi 15 phút, chạy thủ công được ở trang Trạng thái hệ thống) |
| Lịch học | Trang `/hoc/:slug/lich-hoc`: danh sách buổi học; nút "Vào lớp" mở từ 15 phút trước giờ học, trả link phòng học, mã phòng, mật khẩu (chỉ học viên của lớp) và tự điểm danh; xem bản ghi sau buổi học; chuyển sang lớp khác còn chỗ trước khai giảng hoặc khi lớp bị hủy (yêu cầu hoàn tiền tự hủy theo). Nhắc lịch bằng thông báo và email trước 24 giờ |
| Tiến độ | Buổi học bắt buộc tính vào tiến độ cùng bài video; hoàn thành khóa khi xong bài bắt buộc, đạt bài kiểm tra bắt buộc, lớp đã kết thúc và dự ≥ 80% buổi bắt buộc; sau đó cấp chứng chỉ như cũ |
| Trang Lịch học | Học viên đã đăng ký thấy link phòng học, mã phòng, mật khẩu (nút sao chép), đếm ngược buổi tới, thêm từng buổi vào Google Calendar hoặc tải tệp .ics cả khóa (nhắc trước 30 phút); mục "Thông báo của lớp"; nhắn tin giảng viên, liên hệ đơn vị; mục tiêu, chuẩn bị, điều kiện chứng chỉ; đơn hàng, số tiền đã trả, chính sách chuyển lớp và hoàn tiền. Nhắc lịch trước 24 giờ và "sắp đến giờ học" trước 60 phút (chỉnh trong Cài đặt); đổi giờ buổi học thì gửi lại nhắc |
| Giảng viên | Tab "Lớp học" trong trang soạn khóa học: tạo/sửa lớp, xác nhận mở sớm, hủy lớp có lý do; thêm buổi, "Tạo nhiều buổi" theo các ngày trong tuần, sửa link phòng học, thêm bản ghi; điểm danh tay theo bảng học viên × buổi học; "Gửi thông báo cho lớp" (thông báo trong hệ thống, tùy chọn kèm email) |
| Admin | Trang `/quan-tri/lop-hoc`: thẻ thống kê (đang tuyển sinh, có nguy cơ không đủ học viên, đang học, buổi học 7 ngày tới), lọc theo tình trạng, hình thức, chỉ lớp có nguy cơ; xác nhận mở, hủy lớp, mở trang quản lý lớp đầy đủ. Tiến độ học tập hiện lớp của học viên, điểm danh từng buổi, xếp/chuyển lớp có ghi nhật ký; cấp quyền thủ công phải chọn lớp. Cài đặt nhóm "Lớp học theo lịch": tỷ lệ điểm danh tối thiểu, thời gian mở phòng học, giờ nhắc lịch, số ngày cảnh báo |
| Dữ liệu mẫu | 4 khóa theo lớp của các đơn vị: luyện nói IELTS qua Zoom (2 lớp), tiếng Trung tại trung tâm, workshop kế hoạch kinh doanh qua Teams, tin học văn phòng kết hợp qua Google Meet; có học viên đã đăng ký, lịch các buổi học. Link phòng học là link minh họa |

## 4. Các điều chỉnh trong tuần

| # | Điều chỉnh | Lý do | Kết quả |
| --- | --- | --- | --- |
| 1 | Giá khuyến mãi tính theo thời điểm (`EffectivePriceAt`) thay vì chỉ so giá | Flash sale cần tự hết hạn mà không phải chờ công việc nền xóa dữ liệu | Báo giá, đặt hàng, danh sách, lọc và sắp xếp theo giá đều dùng giá còn hiệu lực |
| 2 | Kiểm tra chứng chỉ khi hoàn tiền tính cả người nhận quà | Đơn quà tặng: người học là người nhận, không phải người mua | Không hoàn tiền đơn quà mà người nhận đã có chứng chỉ |
| 3 | Chế độ demo SQLite tự thêm cả cột mới (không chỉ bảng mới) | Migration này thêm cột vào bảng đã có | DB demo cũ chạy được ngay, giữ dữ liệu |
| 4 | Email dùng bộ mã hóa HTML giữ nguyên chữ Việt | `WebUtility.HtmlEncode` đổi chữ có dấu thành `&#250;` (phát hiện nhờ kiểm thử) | Email dễ đọc khi xem mã nguồn, nội dung kiểm thử được |
| 5 | Nút trái tim đặt cạnh liên kết thẻ khóa học, không lồng bên trong | Nút nằm trong thẻ `<a>` là HTML không hợp lệ, khó dùng bằng bàn phím | Thẻ vẫn bấm được toàn bộ, nút trái tim có nhãn riêng cho trình đọc màn hình |

## 5. Khó khăn và cách xử lý

| Khó khăn | Cách xử lý |
| --- | --- |
| Lần build bị ngắt giữa chừng để lại tệp cache hỏng trong `obj` (lỗi `DefineStaticWebAssets`) | Xóa thư mục `obj` của project API rồi build lại; các lệnh dài chuyển sang chạy nền |
| Kịch bản E2E chuyển trang ngay sau khi bấm trái tim làm hủy yêu cầu lưu | Chờ thông báo "Đã thêm … vào yêu thích" (lưu xong ở máy chủ) rồi mới chuyển trang |

## 6. Đánh giá so với kế hoạch

- **Đã xong:** nhóm 2 (tăng doanh số) gồm 6 tính năng đã đề xuất.
- **Đã xong thêm:** sửa video bài học, nhóm tiện ích người học mức ưu tiên cao (hỏi đáp, ghi chú, nhắc học).
- **Đã xong thêm:** tiện ích mức trung bình (phụ đề, tốc độ và phím tắt trình phát, ôn lại câu sai, tìm bài trong mục lục), gợi ý tìm kiếm, đăng nhập Google, trang hỗ trợ học viên cho giảng viên.
- **Đã xong thêm:** đơn vị liên kết, lớp học theo lịch, banner quảng cáo, chat tư vấn, thông báo realtime, hồ sơ năng lực, tìm kiếm tương đối.
- **Đã xong (30/11–02/12):** cập nhật báo cáo đồ án, slide bảo vệ và video demo theo các chức năng mới.
- **Chưa xong:** chạy thử trên SQL Server thật; thử đăng nhập Google với Client ID thật (cần tài khoản Google Cloud của người triển khai).

## 7. Kế hoạch tuần sau (tuần 05)

| Việc | Đầu ra |
| --- | --- |
| Hoàn thiện README: liên kết nhanh tới báo cáo, video, slide, hướng dẫn cài đặt | `README.md` |
| Bổ sung phân tích tác nhân và Use case vào báo cáo đồ án | `thesis/doc`, `thesis/pdf` |
| Soát báo cáo lần cuối trước khi nộp | `thesis/doc`, `thesis/pdf` |
