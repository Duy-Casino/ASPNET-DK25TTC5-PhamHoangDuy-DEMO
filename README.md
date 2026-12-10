# EduViet: Website bán khóa học trực tuyến

## Thông tin sinh viên

| | |
| --- | --- |
| Họ và tên | **Phạm Hoàng Duy** |
| Mã sinh viên | 170125375 |
| Lớp | DK25TTC5 |
| Giảng viên hướng dẫn | TS. Nguyễn Nhứt Lam |
| Email | duyph250994@tvu-onschool.edu.vn |
| Số điện thoại | 0327607672 |
| Dự án | Website bán khóa học trực tuyến |
| Đề tài báo cáo | Xây dựng website chia sẻ khóa học trực tuyến (Đồ án học phần Chuyên đề ASP.NET) |
| Báo cáo đồ án | [Word](thesis/doc/README.md) · [PDF](thesis/pdf/BaoCao_DoAn_PhamHoangDuy_170125375.pdf) |
| Video demo có tiếng | [VideoDemo_EduViet_ThuyetMinh.mp4](thesis/abs/video-demo/ban-co-tieng/VideoDemo_EduViet_ThuyetMinh.mp4) (9:29, hướng dẫn theo 3 vai trò) · [Tải về](https://github.com/Duy-Casino/ASPNET-DK25TTC5-PhamHoangDuy-DEMO/raw/main/thesis/abs/video-demo/ban-co-tieng/VideoDemo_EduViet_ThuyetMinh.mp4) |
| Thuyết trình có tiếng | [ThuyetTrinh_PhamHoangDuy_170125375_CoTieng.pptx](thesis/abs/ThuyetTrinh_PhamHoangDuy_170125375_CoTieng.pptx) (19 slide, khoảng 13 phút) · [Tải về](https://github.com/Duy-Casino/ASPNET-DK25TTC5-PhamHoangDuy-DEMO/raw/main/thesis/abs/ThuyetTrinh_PhamHoangDuy_170125375_CoTieng.pptx) |
| Tài liệu kỹ thuật | [PDF](thesis/pdf/tai-lieu-ky-thuat.pdf) · [HTML](thesis/html/tai-lieu-ky-thuat.html) · [Các chương (Markdown)](thesis/html/README.md) |
| Hướng dẫn cài đặt, chạy | [setup/README.md](setup/README.md) (sơ đồ triển khai, script `run-demo.ps1`, SQL Server, Docker) · [Chạy nhanh](#3-cài-đặt-và-chạy-thử) · [Tài khoản thử](#4-tài-khoản-và-dữ-liệu-mẫu) · [Tải công cụ](soft/README.md) |
| Repository | <https://github.com/Duy-Casino/ASPNET-DK25TTC5-PhamHoangDuy-DEMO> |

Cập nhật lần cuối: **10/12/2026**. Nhật ký thay đổi xem mục [9](#9-nhật-ký-tiến-độ).

EduViet là website mua và học khóa học trực tuyến, giao diện tiếng Việt, với bốn vai trò: khách, học viên, giảng viên và quản trị viên.

- Người học tìm khóa học, học thử, mua bằng VNPay/MoMo, học video có lưu tiến độ, làm bài kiểm tra, nhận chứng chỉ PDF có mã xác minh và tích điểm thưởng.
- Giảng viên soạn khóa học, quản lý hồ sơ giảng dạy và trả lời câu hỏi của học viên.
- Quản trị viên duyệt khóa học, quản lý người dùng, đơn hàng, mã giảm giá, chứng chỉ và điểm thưởng.

**Công nghệ:** ASP.NET Core 10 Web API · EF Core · SQL Server (SQLite cho chế độ demo) · ASP.NET Core Identity + JWT · SignalR (chat realtime) · React 19 + TypeScript + Vite + Tailwind CSS v4 · VNPay/MoMo Sandbox · Cloudinary · QuestPDF · xUnit · Playwright.

---

## Mục lục

1. [Chức năng đã thực hiện](#1-chức-năng-đã-thực-hiện)
2. [Kiến trúc và công nghệ](#2-kiến-trúc-và-công-nghệ)
3. [Cài đặt và chạy thử](#3-cài-đặt-và-chạy-thử)
4. [Tài khoản và dữ liệu mẫu](#4-tài-khoản-và-dữ-liệu-mẫu)
5. [Hướng dẫn sử dụng nhanh](#5-hướng-dẫn-sử-dụng-nhanh)
6. [Kiểm thử](#6-kiểm-thử)
7. [Cấu trúc thư mục](#7-cấu-trúc-thư-mục)
8. [Tài liệu chi tiết](#8-tài-liệu-chi-tiết)
9. [Nhật ký tiến độ](#9-nhật-ký-tiến-độ)
10. [Hạn chế và việc còn lại](#10-hạn-chế-và-việc-còn-lại)

---

## 1. Chức năng đã thực hiện

| Nhóm | Chức năng |
| --- | --- |
| **Tài khoản** | Đăng ký, đăng nhập, JWT 15 phút + refresh token xoay vòng trong cookie HttpOnly, phát hiện dùng lại token, quên/đặt lại mật khẩu, xác nhận email, hồ sơ, đổi mật khẩu, khóa sau 5 lần sai |
| **Khóa học** | Danh mục 2 cấp; tìm kiếm, lọc theo lĩnh vực, cấp độ, giá, đánh giá; sắp xếp, phân trang; trang chi tiết có đề cương, video học thử, đánh giá và phân bố sao |
| **Mua hàng** | Giỏ hàng, báo giá tính ở server (chống sửa giá), mã giảm giá, đơn 0đ, chặn mua trùng, đơn quá hạn tự hủy, lịch sử đơn hàng. **Email xác nhận thanh toán** và **biên nhận PDF** tải tại trang đơn hàng |
| **Hoàn tiền** | Học viên **tự gửi yêu cầu hoàn tiền** tại trang đơn hàng; hệ thống kiểm tra đúng Chính sách hoàn tiền (trong 7 ngày, học không quá 20%, chưa có chứng chỉ, đơn có phí). Admin duyệt (thu hồi quyền học, điểm thưởng, thu nhập giảng viên; gửi email) hoặc từ chối có lý do |
| **Doanh thu giảng viên** | Giảng viên nhận **70%** số tiền học viên thực trả (cấu hình được). Sổ thu nhập ghi theo từng khóa bán được, hoàn tiền ghi dòng trừ tương ứng; tiền rút được sau 7 ngày (hết hạn hoàn tiền). Giảng viên **gửi yêu cầu rút tiền** về tài khoản ngân hàng (tối thiểu 100.000đ); Admin chuyển khoản rồi xác nhận "Đã chi" kèm mã giao dịch, hoặc từ chối |
| **Đơn vị liên kết** | Trung tâm đào tạo, trường học, doanh nghiệp **đăng ký làm đơn vị bán khóa học** tại `/dang-ky-don-vi`; Admin xác minh pháp nhân, duyệt và đặt **tỷ lệ chia doanh thu riêng** (mặc định 75%, chỉnh trong Cài đặt), tạm ngừng/mở lại. Chủ đơn vị **mời giảng viên/quản lý bằng email**; giảng viên chọn "Đơn vị phát hành" cho khóa học của mình. Khóa của đơn vị mang tên đơn vị, **doanh thu ghi vào sổ riêng của đơn vị**, Chủ đơn vị rút tiền về tài khoản đơn vị và tự chia nội bộ. Khu vực `/quan-ly-don-vi` có tổng quan, khóa học, thành viên, doanh thu, hồ sơ (tải logo, ảnh bìa); trang công khai `/don-vi` và `/don-vi/:slug` giới thiệu đơn vị, đội ngũ và khóa học. Admin xem hồ sơ đầy đủ, thành viên, khóa học, số dư; **sửa hồ sơ và đường dẫn**, **chuyển quyền Chủ đơn vị**, lọc theo loại. Tên đơn vị hiện ở Duyệt khóa học, Người dùng, Báo cáo (bảng doanh số theo đơn vị); lọc khóa học theo đơn vị, gợi ý tìm kiếm và sitemap có đơn vị; trang Doanh thu của giảng viên ghi rõ khóa nào đang thuộc đơn vị |
| **Tăng doanh số** | **Yêu thích** (trái tim trên thẻ khóa học, trang "Yêu thích"); **gợi ý khóa học** "Học viên cũng quan tâm" từ dữ liệu ghi danh thật (bổ sung cùng chủ đề) ở trang chi tiết và giỏ hàng; **flash sale** có hạn kết thúc và đồng hồ đếm ngược, hết hạn thì giá tự về giá gốc (giảng viên đặt được cả khi khóa đang bán); **combo** nhiều khóa giá ưu đãi do Admin tạo, giá combo chia cho từng khóa nên thu nhập giảng viên đúng; **mua tặng** (người nhận nhận email có liên kết, đăng nhập đúng email để nhận khóa học); **email nhắc giỏ hàng** sau 24 giờ, mỗi lần giỏ thay đổi nhắc một lần |
| **Báo cáo** | Admin xem doanh thu nền tảng, số phải trả từng giảng viên; **xuất CSV** đơn hàng (lọc trạng thái, khoảng ngày) và chi trả giảng viên để đối soát bằng Excel |
| **Thanh toán** | VNPay (HMAC-SHA512) và MoMo (HMAC-SHA256) sandbox. Kiểm tra chữ ký và số tiền ở IPN, idempotency, chỉ cấp quyền học qua IPN chứ không qua trang redirect. Có thêm kênh thử nghiệm không thu tiền thật |
| **Học trực tuyến** | Trình học video nhớ vị trí, tự hoàn thành bài, tài liệu đính kèm, tiến độ theo bài bắt buộc; bài chưa mua bị chặn (403). Video lỗi thì hiện thông báo và nút "Tải lại video" |
| **Hình thức khóa học và lớp học** | 4 hình thức: **Tự học (E-learning)**, **Lớp trực tuyến** (Zoom, Google Meet, Microsoft Teams), **Kết hợp** (video tự học + buổi học trực tuyến), **Học tại địa điểm**. Khóa theo lớp đăng ký theo **lớp**: mỗi lớp có lịch khai giảng, hạn đăng ký, **sĩ số tối đa** và **số học viên tối thiểu**; học viên chọn lớp khi mua (giữ chỗ trong lúc chờ thanh toán, lớp đủ chỗ thì không nhận thêm). Lớp **tự xác nhận mở khi đủ tối thiểu**; đến hạn đăng ký mà chưa đủ thì **vẫn mở đúng lịch** hoặc **hủy lớp và tự tạo yêu cầu hoàn tiền** theo lựa chọn của giảng viên (công việc nền 15 phút). Trang **Lịch học** của học viên: nút **Vào lớp** mở 15 phút trước giờ học (link chỉ hiện với học viên của lớp), **tự điểm danh**, xem bản ghi, **chuyển lớp** trước khai giảng; thông báo và email **nhắc lịch trước 24 giờ** và **nhắc sắp đến giờ học trước 60 phút**. Học viên đã đăng ký luôn thấy **link phòng học, mã phòng, mật khẩu** (có nút sao chép), **đếm ngược buổi tới**, **thêm vào lịch** (Google Calendar từng buổi hoặc tải tệp .ics cả khóa), mục **Thông báo của lớp** (xác nhận mở lớp, đổi lịch, thông báo của giảng viên), **nhắn tin cho giảng viên** và liên hệ đơn vị, thông tin khóa học (mục tiêu, chuẩn bị, điều kiện chứng chỉ) và **đăng ký của bạn** (đơn hàng, số tiền, chính sách chuyển lớp/hoàn tiền). Giảng viên **gửi thông báo cho cả lớp** (kèm email). Hoàn thành khóa khi dự ≥ 80% buổi bắt buộc. Giảng viên quản lý lớp, **tạo nhiều buổi theo tuần**, điểm danh, mở/hủy lớp. Admin: trang **Lớp học** (thống kê, lọc lớp có nguy cơ không đủ học viên, mở/hủy lớp), xếp/chuyển lớp và xem điểm danh trong Tiến độ học tập, cấp quyền thủ công theo lớp, chỉnh quy tắc lớp học trong Cài đặt |
| **Banner quảng cáo cho nhãn hàng, đối tác** | 4 vị trí: **dải lớn trang chủ** sau "Khóa học nổi bật" (tối đa 3 banner, tự chuyển 7 giây, dừng khi rê chuột hoặc khi bật giảm chuyển động), **giữa trang chủ** (1, đóng được), **trong danh sách khóa học** (1 dải sau 6 khóa đầu, chỉ trang 1), **cột hai bên trang chủ** (2, chỉ màn hình từ 1760px, đóng được). Không có quảng cáo ở trang học, kiểm tra, giỏ hàng, thanh toán, tài khoản; mọi banner có nhãn "Quảng cáo · nhãn hàng", liên kết ra ngoài có `rel="sponsored"`. Đếm **lượt hiển thị** (banner hiện ≥ 50% trong 1 giây, mỗi phiên 1 lần) và **lượt nhấn**. Admin: trang **Quảng cáo** (thống kê hiển thị, nhấn, CTR; thêm/sửa/xóa banner, tải ảnh, lịch chạy, độ ưu tiên, bật/tắt), bật tắt toàn bộ quảng cáo và cột hai bên trong Cài đặt. 7 banner mẫu của các đơn vị liên kết |
| **Liên hệ và chat tư vấn trực tuyến** | Cụm nút nổi góc phải mọi trang công khai: **lên đầu trang**, **gọi hotline** (`tel:`), **chat qua Zalo** (`zalo.me`), **chat qua Fanpage** (Messenger `m.me`), **chat với tư vấn viên** ngay trên web. Chat **realtime bằng SignalR** (`/hubs/support`, tự kết nối lại, dự phòng tải lại 5 giây): khách không cần đăng nhập (mã phiên lưu ở trình duyệt, tải lại trang vẫn còn), người đã đăng nhập dùng tiếp phiên đang mở; lời chào tự động, báo "đang nhập", số tin chưa đọc, kết thúc và mở lại. Tư vấn viên (Admin): trang **Chat tư vấn** (danh sách cập nhật realtime, chưa đọc lên đầu, tìm kiếm, thông tin khách và trang khách đang xem, trả lời, kết thúc/mở lại). Admin đổi hotline, Zalo, Fanpage, giờ làm việc, lời chào, bật/tắt chat trong Cài đặt; kênh để trống thì nút ẩn |
| **Thông báo realtime và nhắc nhở** | Mọi thông báo trong hệ thống được **đẩy ngay qua SignalR** (`/hubs/notifications`) khi vừa lưu (DbContext tự gửi sau `SaveChanges`, không cần sửa từng nghiệp vụ): **popup nhắc** góc trên kèm nút "Xem" (thông báo về lịch học, thanh toán, đơn hàng, hoàn tiền hiện lâu hơn), **chuông rung** và số chưa đọc cập nhật tức thì, số chưa đọc trên **tiêu đề tab** "(3) …", **thông báo trình duyệt** khi đang ở tab khác (người dùng bấm "Bật" mới hỏi quyền). Chuông có ở trang công khai, trang học viên, giảng viên, quản trị; trang **Thông báo** của học viên xem toàn bộ, đánh dấu đã đọc. Admin: **huy hiệu việc cần xử lý** trên menu (khóa chờ duyệt, đăng ký giảng viên, đơn vị chờ duyệt, hoàn tiền, rút tiền, hỗ trợ học tập, chat tư vấn chưa đọc) và tổng số ở thanh trên, cập nhật realtime; thông báo "Khách mới chat tư vấn". Mất kết nối thì tự nối lại, tạm hỏi lại mỗi phút |
| **Hồ sơ cá nhân và hồ sơ năng lực** | Trang **Hồ sơ cá nhân** có đầu trang ảnh bìa, **đổi/gỡ ảnh đại diện ngay** (tải lên là lưu), **độ hoàn thiện hồ sơ** kèm gợi ý mục còn thiếu, ba tab: thông tin cá nhân, hồ sơ năng lực, bảo mật và email. **Hồ sơ năng lực** (`/hoc-vien/ho-so`, công khai tại `/ho-so/{đường-dẫn}`): giới thiệu, nơi ở, mục tiêu, liên kết LinkedIn/GitHub/website; số liệu (khóa hoàn thành, chứng chỉ, giờ học gồm video và buổi học trực tuyến, bài kiểm tra đạt, điểm trung bình); **khóa đã hoàn thành** kèm kết quả học được và **chứng chỉ có mã xác minh**; **12 thành tích** tự tính (bước đầu tiên, về đích, người học bền bỉ, chứng chỉ đầu tiên, điểm tuyệt đối, 10 giờ học, chuyên cần, đa lĩnh vực...) kèm tiến độ khi chưa đạt; **kỹ năng** đã học theo lĩnh vực và kỹ năng tự khai; **hành trình học tập**. Mặc định **riêng tư**; bật công khai để có đường dẫn chia sẻ cho nhà tuyển dụng (luôn ẩn khóa đang học, email, số điện thoại) |
| **Kiểm duyệt nội dung và trang nội dung** | Người dùng **báo cáo vi phạm** câu hỏi, câu trả lời trong bài học, tin nhắn và hồ sơ năng lực công khai (lý do: spam, xúc phạm, lừa đảo, lộ thông tin, khác). Admin xử lý ở trang **Báo cáo vi phạm** (huy hiệu số báo cáo chờ xử lý): xem bản sao nội dung, số lượt báo cáo, tác giả; **gỡ nội dung** (xóa hỏi đáp, gỡ tin nhắn, ẩn hồ sơ) hoặc **không vi phạm**; tác giả và người báo cáo đều được thông báo. Admin **xem và ẩn/hiện hồ sơ năng lực** từ trang Người dùng (bắt buộc ghi lý do). Trang **Trang nội dung**: sửa Giới thiệu, Điều khoản, Hoàn tiền, Bảo mật (HTML được lọc an toàn, xem trước, khôi phục mặc định). **Thông tin liên hệ một nguồn**: hotline, email, địa chỉ, giờ hỗ trợ trong Cài đặt dùng chung cho chân trang, trang Liên hệ, cụm nút liên hệ và biên nhận |
| **Tiện ích người học** | **Hỏi đáp theo từng bài học** (học viên cùng khóa và giảng viên cùng xem, trả lời của giảng viên được đánh dấu, đánh dấu đã giải đáp; giảng viên có hộp "Hỏi đáp" gom câu hỏi chưa trả lời); **ghi chú cá nhân gắn mốc thời gian video** (bấm mốc để tua tới đúng đoạn); **email nhắc học** khi bỏ dở khóa học 7 ngày (mỗi đợt nhắc một lần), học viên tắt được email nhắc nhở ở hồ sơ cá nhân |
| **Trình phát và ôn tập** | Trình phát có **chọn tốc độ 0,75–2x** (nhớ cho lần sau), **phím tắt** (Space/K phát–dừng, ←/→ tua 10 giây, Shift+</> đổi tốc độ, M, C, F), **phụ đề WebVTT** (giảng viên tải `.vtt` hoặc `.srt`, hệ thống tự đổi sang WebVTT; gắn được cả khi khóa đã xuất bản), **tự chuyển bài sau 5 giây** kèm nút ở lại; **tìm bài trong mục lục** (gõ không dấu vẫn khớp); kết quả bài kiểm tra có bộ lọc **"Câu sai"** và chế độ **luyện lại câu sai** không tính điểm, không tốn lượt |
| **Tìm kiếm và đăng nhập** | Ô tìm kiếm **gợi ý khi gõ** (khóa học, giảng viên, danh mục; chọn bằng phím mũi tên); **đăng nhập bằng Google** (Google Identity Services, máy chủ xác minh ID token; tự gắn vào tài khoản cùng email; chỉ hiện nút khi đã cấu hình `Authentication:Google:ClientId`) |
| **Hỗ trợ học viên (giảng viên)** | Trang **Học viên** của giảng viên lọc theo tình trạng: hết lượt kiểm tra, bỏ dở > 14 ngày, chưa bắt đầu, đang học, hoàn thành; cảnh báo số học viên cần hỗ trợ; **cấp thêm 1–3 lượt** cho học viên hết lượt trong khóa của mình (ghi lý do, học viên nhận thông báo); xem **tỷ lệ hoàn thành từng bài** của khóa đang lọc |
| **Bài kiểm tra** | Trắc nghiệm một hoặc nhiều đáp án, đúng/sai; chấm ở server; giới hạn lượt và thời gian; xem đáp án và giải thích sau khi nộp. **Chưa đạt**: còn lượt thì hiện hướng dẫn ôn tập và số lượt còn lại; **hết lượt** thì học viên gửi yêu cầu cấp thêm lượt, Admin cấp từ trang tiến độ (yêu cầu tự đóng, học viên nhận thông báo) |
| **Quản lý học tập (Admin)** | Trang **Tiến độ học tập** phân loại mọi lượt ghi danh: chưa bắt đầu, đang học, hoàn thành, hết lượt chưa đạt, bỏ dở > 14 ngày, đủ điều kiện nhưng chưa có chứng chỉ, đã thu hồi; trang chi tiết từng học viên có tiến độ từng bài, mọi lượt kiểm tra, dòng thời gian hoạt động. **Thao tác xử lý sự cố** (bắt buộc lý do, ghi nhật ký): cấp thêm lượt kiểm tra, đánh dấu/bỏ hoàn thành bài học, đặt lại tiến độ, tính lại tiến độ và cấp chứng chỉ, thu hồi/khôi phục quyền học, cấp quyền học thủ công. Học viên **báo sự cố** ngay trong trình học; Admin phản hồi ở trang **Hỗ trợ học tập** |
| **Công cụ quản trị** | **Báo cáo** doanh thu, khóa học bán chạy, giảng viên nổi bật theo khoảng ngày và **tỷ lệ hoàn thành từng bài** (thấy học viên bỏ dở ở bài nào; giảng viên cũng xem được cho khóa của mình); **kiểm duyệt đánh giá** (lọc số sao, ẩn/hiện); **đăng ký làm giảng viên** (người dùng gửi hồ sơ tại `/dang-ky-giang-day`, Admin duyệt thì tự cấp vai trò Giảng viên); **gửi thông báo hàng loạt** tới tất cả, học viên, giảng viên hoặc học viên một khóa, kèm email tùy chọn; **nhật ký quản trị** ghi mọi thao tác thay đổi dữ liệu của Admin (cả thao tác lỗi), xuất CSV; **cài đặt hệ thống** trên giao diện (tỷ lệ chia doanh thu, chính sách hoàn tiền, thông tin bên bán, bật/tắt email nhắc) có hiệu lực ngay không cần khởi động lại; **trạng thái hệ thống** (CSDL, SMTP, cổng thanh toán, lưu trữ, công việc nền với nút "Chạy ngay", email gần đây); **xuất CSV** người dùng và tiến độ học tập |
| **Chứng chỉ** | Tự cấp khi hoàn thành khóa; PDF A4 có mã QR, mã `EDV-YYYY-XXXXXXXX`; trang xác minh công khai `/xac-minh/:mã`; Admin thu hồi, khôi phục, cấp bù |
| **Giảng viên** | Soạn khóa học, chương, bài, tài liệu, bài kiểm tra; gửi duyệt. Hồ sơ giảng dạy gồm kinh nghiệm, học vấn, chứng nhận, chuyên môn, ảnh đại diện; huy hiệu "Đã xác minh" do Admin cấp; thống kê học viên và đánh giá |
| **Trao đổi** | Học viên nhắn tin hỏi giảng viên về khóa học, trạng thái đã đọc/chưa đọc, thông báo trên chuông |
| **Điểm thưởng** | Tích điểm khi mua khóa (10 điểm/100.000đ), hoàn thành khóa, điểm danh hằng ngày, chuỗi 7 ngày, chia sẻ khóa học, giới thiệu bạn bè. Đổi điểm lấy mã giảm giá cá nhân, hoặc **tự chọn trừ điểm trực tiếp khi thanh toán** (1 điểm = 100đ, tối đa 50% đơn; điểm tự hoàn nếu đơn bị hủy, hết hạn, hoàn tiền). Admin cấu hình quy tắc, điều chỉnh điểm có lý do, xem thống kê, xuất CSV. Hoàn tiền thì thu hồi điểm |
| **Dashboard** | Học viên: tiến độ, kết quả, chứng chỉ, thanh toán. Giảng viên: doanh thu, lượt đăng ký 12 tháng. Admin: tổng quan, biểu đồ, duyệt khóa học, phân quyền, đơn hàng, giao dịch |
| **Nội dung & SEO** | Trang Giới thiệu, Liên hệ, chính sách (điều khoản, bảo mật, hoàn tiền); thẻ Open Graph, canonical, JSON-LD (Course, Person); `sitemap.xml`, `robots.txt`; giao diện responsive cho điện thoại |
| **Bảo mật** | Rate limit, ProblemDetails tiếng Việt, header bảo mật, lọc HTML chống XSS, kiểm tra magic bytes khi tải tệp, URL video có chữ ký, phân quyền theo vai trò |

## 2. Kiến trúc và công nghệ

```
React SPA (Vite, cổng 5173) ──/api──> ASP.NET Core Web API (cổng 5080) ──EF Core──> SQL Server / SQLite
                                              │
                                              ├── VNPay / MoMo (thanh toán, IPN)
                                              ├── Cloudinary hoặc lưu cục bộ (ảnh, video, tài liệu)
                                              └── QuestPDF (chứng chỉ PDF)
```

Backend theo **Clean Architecture**, gồm bốn project:

| Project | Vai trò |
| --- | --- |
| `OnlineLearning.Domain` | Entity, enum, hằng số nghiệp vụ. Không phụ thuộc thư viện ngoài |
| `OnlineLearning.Application` | Service nghiệp vụ, DTO, FluentValidation, kiểu `Result<T>` |
| `OnlineLearning.Infrastructure` | EF Core DbContext, cấu hình Fluent API, migration, cổng thanh toán, lưu trữ tệp, email, PDF |
| `OnlineLearning.API` | Controller, xác thực JWT, phân quyền, rate limit, Swagger |

Frontend: React 19 + TypeScript, React Router, Tailwind CSS v4 (design token trong `src/index.css`), Recharts cho biểu đồ.

Chi tiết: [tài liệu 02 Kiến trúc](thesis/html/02-kien-truc.md) · [tài liệu 03 Database](thesis/html/03-thiet-ke-database.md).

## 3. Cài đặt và chạy thử

### 3.1. Yêu cầu

| Công cụ | Phiên bản | Bắt buộc |
| --- | --- | --- |
| .NET SDK | 10.0 | Có |
| Node.js | 22 trở lên | Có |
| SQL Server | 2022 (Developer/Express) hoặc LocalDB | Chỉ khi chạy cách B |
| `dotnet-ef` | 10.x | Chỉ khi chạy cách B |

```powershell
winget install Microsoft.DotNet.SDK.10
winget install OpenJS.NodeJS.LTS
dotnet tool install --global dotnet-ef
```

### Cách nhanh nhất: một lệnh

```powershell
git clone https://github.com/Duy-Casino/ASPNET-DK25TTC5-PhamHoangDuy-DEMO.git
cd ASPNET-DK25TTC5-PhamHoangDuy-DEMO
powershell -ExecutionPolicy Bypass -File setup\run-demo.ps1
```

Script kiểm tra công cụ, hỏi mật khẩu demo ở lần đầu, cài gói npm rồi mở API và web trong hai cửa sổ. Sơ đồ triển khai, cài với SQL Server và xử lý lỗi thường gặp: [setup/README.md](setup/README.md). Các bước 3.2–3.4 dưới đây là cách làm thủ công.

### 3.2. Lấy mã nguồn và cấu hình bí mật (một lần)

```powershell
git clone https://github.com/Duy-Casino/ASPNET-DK25TTC5-PhamHoangDuy-DEMO.git
cd ASPNET-DK25TTC5-PhamHoangDuy-DEMO\src\backend\src\OnlineLearning.API
dotnet user-secrets set "Jwt:SecretKey" "<chuỗi ngẫu nhiên ≥ 32 ký tự>"
dotnet user-secrets set "Seed:DemoPassword" "<mật khẩu demo, ≥ 8 ký tự, có hoa/thường/số>"
# Không bắt buộc: bật "Đăng nhập bằng Google" (OAuth Client ID loại Web, thêm http://localhost:5173 vào Authorized JavaScript origins)
dotnet user-secrets set "Authentication:Google:ClientId" "<client-id>.apps.googleusercontent.com"
```

Bí mật được lưu bằng User Secrets, không nằm trong mã nguồn. Sinh chuỗi ngẫu nhiên trong PowerShell:
`[Convert]::ToBase64String((1..48 | % { Get-Random -Max 256 }))`

### 3.3. Cách A: chế độ demo, không cần SQL Server (khuyên dùng để xem thử)

```powershell
# Terminal 1: API tại http://localhost:5080 (Swagger: /swagger)
cd src\backend\src\OnlineLearning.API
dotnet run --launch-profile demo-sqlite

# Terminal 2: Web tại http://localhost:5173
cd src\frontend\online-learning-client
npm install
npm run dev
```

Lần chạy đầu, API tự tạo `eduviet-demo.db` cùng dữ liệu mẫu. Mở <http://localhost:5173>.

> Chế độ demo tạo DB bằng `EnsureCreated` nên **không tự cập nhật khi schema đổi**. Sau khi kéo code có migration mới, hãy dừng API, xóa hoặc đổi tên `eduviet-demo.db`, rồi chạy lại.

### 3.4. Cách B: SQL Server

1. Sửa `ConnectionStrings:DefaultConnection` (hoặc đặt bằng User Secrets) trỏ tới SQL Server của bạn.
2. Tạo database bằng migration:
   ```powershell
   cd src\backend
   dotnet ef database update -p src\OnlineLearning.Infrastructure -s src\OnlineLearning.API
   ```
   Có thể chạy tay các script trong thư mục `setup/database/` (xem [setup/README.md](setup/README.md#3-cài-đặt-với-sql-server)) thay cho bước này.
3. Chạy API bằng `dotnet run` trong `src\OnlineLearning.API`, rồi chạy frontend như cách A.

Hướng dẫn đầy đủ, kể cả cài .NET không cần quyền Admin: [tài liệu 04](thesis/html/04-cai-dat-moi-truong.md). Triển khai lên máy chủ thật (Docker Compose, IIS, Azure) kèm checklist: [tài liệu 11](thesis/html/11-trien-khai.md).

## 4. Tài khoản và dữ liệu mẫu

Dữ liệu mẫu có 24 khóa học đã xuất bản (và 1 khóa chờ duyệt), khoảng 90 đơn hàng, đánh giá, 3 mã giảm giá, 3 giảng viên tự bán (ảnh đại diện minh họa, người không có thật), quy tắc điểm thưởng mặc định và **5 đơn vị liên kết** với 16 khóa học theo lĩnh vực: Trung tâm Tin học DataPro (dữ liệu, marketing), Trung tâm Anh ngữ Mekong (IELTS, giao tiếp, phát âm), Trung tâm Hoa ngữ Đông Phương (HSK, tiếng Trung thương mại), Viện Doanh Trí (quản trị, lãnh đạo, tài chính, bán hàng B2B), Trung tâm Tin học Sao Việt (Word, PowerPoint, chứng chỉ Ứng dụng CNTT, Google Sheets). Tên, người, địa chỉ, logo của các đơn vị đều là minh họa.

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Quản trị viên | `admin@eduviet.local` | Giá trị `Seed:DemoPassword` đã đặt ở bước 3.2 |
| Giảng viên | `giangvien@eduviet.local` | như trên |
| Học viên | `hocvien@eduviet.local` | như trên |
| Chủ đơn vị liên kết (Trung tâm Tin học DataPro) | `trungtam.datapro@eduviet.local` | như trên |
| Chủ đơn vị: Anh ngữ Mekong / Hoa ngữ Đông Phương / Viện Doanh Trí / Tin học Sao Việt | `anhngu.mekong@`, `hoangu.dongphuong@`, `vien.doanhtri@`, `tinhoc.saoviet@` (đuôi `eduviet.local`) | như trên |
| Quản lý đơn vị (Viện Doanh Trí) | `khoa.taichinh@eduviet.local` | như trên |

Thanh toán thử: ở trang thanh toán, chọn **Kênh thử nghiệm**. Đơn được xác nhận tự động và không thu tiền thật.

## 5. Hướng dẫn sử dụng nhanh

| Vai trò | Đường dẫn | Việc có thể thử |
| --- | --- | --- |
| Khách | `/`, `/khoa-hoc`, `/khoa-hoc/:slug`, `/combo`, `/giang-vien/:id`, `/xac-minh/:mã` | Tìm và lọc khóa học, xem học thử, xem combo, xem hồ sơ giảng viên, xác minh chứng chỉ |
| Học viên | `/hoc-vien`, `/hoc/:slug`, `/gio-hang`, `/hoc-vien/yeu-thich`, `/hoc-vien/tin-nhan`, `/hoc-vien/diem-thuong`, `/qua-tang/:mã` | Mua khóa học, combo, mua tặng, lưu yêu thích, học, làm bài kiểm tra, nhận chứng chỉ, nhắn giảng viên, điểm danh, đổi điểm, nhận quà |
| Giảng viên | `/giang-day`, `/giang-day/ho-so`, `/giang-day/tin-nhan`, `/giang-day/hoi-dap`, `/giang-day/doanh-thu` | Tạo khóa học, gửi duyệt, sửa hồ sơ giảng dạy, trả lời tin nhắn và đánh giá, xem thu nhập và rút tiền |
| Quản trị viên | `/quan-tri`, `/quan-tri/bao-cao`, `/quan-tri/hoc-tap`, `/quan-tri/ho-tro-hoc-tap`, `/quan-tri/danh-gia`, `/quan-tri/dang-ky-giang-vien`, `/quan-tri/thong-bao`, `/quan-tri/nhat-ky`, `/quan-tri/cai-dat`, `/quan-tri/he-thong`, `/quan-tri/hoan-tien`, `/quan-tri/chi-tra`, `/quan-tri/combo` | Báo cáo, theo dõi tiến độ và xử lý sự cố học tập, duyệt khóa học, kiểm duyệt đánh giá, duyệt hồ sơ giảng viên, gửi thông báo, nhật ký và cài đặt hệ thống, trạng thái hệ thống, quản lý người dùng, đơn hàng (xuất CSV), hoàn tiền, chi trả giảng viên, combo, mã giảm giá, chứng chỉ, điểm thưởng |

Luồng nên thử: đăng ký học viên → thêm khóa vào giỏ → thanh toán qua kênh thử nghiệm → vào học → hoàn thành bài và bài kiểm tra → tải chứng chỉ → mở trang xác minh. Mỗi bước cũng cộng điểm thưởng tương ứng.

Luồng tăng doanh số: bấm trái tim trên thẻ khóa học → xem `/hoc-vien/yeu-thich`; mở `/combo` mua combo "Phân tích dữ liệu văn phòng"; ở trang khóa học bấm "Mua tặng người khác", nhập email người nhận → người nhận mở liên kết `/qua-tang/:mã`, đăng ký bằng email đó và bấm "Nhận quà". Khóa "Photoshop cơ bản cho người đi làm" có flash sale mẫu với đồng hồ đếm ngược.

Luồng vận hành bán hàng: học viên mua khóa → mở đơn hàng, tải biên nhận PDF, bấm "Yêu cầu hoàn tiền" → Admin vào `/quan-tri/hoan-tien` duyệt → giảng viên vào `/giang-day/doanh-thu` thấy dòng bán và dòng hoàn, gửi yêu cầu rút tiền → Admin vào `/quan-tri/chi-tra` xác nhận đã chuyển.

## 6. Kiểm thử

| Tầng | Công cụ | Kết quả gần nhất |
| --- | --- | --- |
| Backend tích hợp | xUnit + WebApplicationFactory + SQLite in-memory | **105/105 đạt** |
| End-to-end | Playwright (Chrome), 36 kịch bản desktop + 7 kịch bản điện thoại | **43/43 đạt** |
| Build | `dotnet build`, `npm run build` | Đạt |

```powershell
# Backend (dừng API demo trước để tránh khóa DLL)
cd src\backend
dotnet test

# E2E: tự chạy API trên cổng 5081 và Vite trên cổng 5174, dùng DB mới mỗi lần
cd src\frontend\online-learning-client
npx playwright install chrome
$env:E2E_CHANNEL="chrome"; npx playwright test
```

Danh sách kịch bản và các lỗi phát hiện nhờ kiểm thử: [tài liệu 12](thesis/html/12-bao-cao-kiem-thu.md).

## 7. Cấu trúc thư mục

| Thư mục | Nội dung |
| --- | --- |
| [`setup/`](setup/README.md) | Cài đặt: script `run-demo.ps1`, script SQL Server (`database/`), mô tả dữ liệu thử khớp kết quả báo cáo (`test-data/`), sơ đồ triển khai |
| [`src/`](src/) | Mã nguồn và dữ liệu thử nghiệm: `backend/` (ASP.NET Core, kèm test xUnit), `frontend/` (React, kèm kịch bản E2E) |
| [`progress-report/`](progress-report/README.md) | Báo cáo tiến độ theo tuần (tính từ 05/11/2026), mẫu báo cáo tuần, báo cáo chi tiết theo đợt (`theo-dot/`) |
| [`thesis/`](thesis/README.md) | Tài liệu đồ án: `doc/` (Word), `pdf/`, `html/` (tài liệu kỹ thuật 01–14), `abs/` (slide, video), `refs/` (tài liệu tham khảo) |
| [`soft/`](soft/README.md) | Phần mềm sử dụng và liên kết tải |
| [`docker/`](docker/README.md) | Triển khai Docker: `docker-compose.yml`, `.env.example` |
| `.github/workflows/` | CI: build, test backend, build frontend, chạy E2E |

```
src/
├── backend/
│   ├── OnlineLearning.sln
│   ├── src/OnlineLearning.Domain/          Entity, enum, hằng số
│   ├── src/OnlineLearning.Application/     Service nghiệp vụ theo tính năng (Features/*), DTO, validator
│   ├── src/OnlineLearning.Infrastructure/  DbContext, cấu hình EF, Migrations/, Seed/ (dữ liệu mẫu), thanh toán, lưu trữ, PDF
│   ├── src/OnlineLearning.API/             Controllers/, Program.cs, appsettings, launch profile demo-sqlite
│   └── tests/OnlineLearning.IntegrationTests/
└── frontend/online-learning-client/
    ├── src/pages/        Trang theo vai trò: auth, checkout, learn, student, instructor, admin, messages, info
    ├── src/components/   Component dùng chung (ui, layout, dashboard, rewards…)
    ├── src/services/     Gọi API
    ├── e2e/              Kịch bản Playwright
    └── public/           Ảnh tĩnh, robots.txt, ảnh đại diện giảng viên demo
```

## 8. Tài liệu chi tiết

Bản gộp đọc offline: [thesis/html/tai-lieu-ky-thuat.html](thesis/html/tai-lieu-ky-thuat.html) · [thesis/pdf/tai-lieu-ky-thuat.pdf](thesis/pdf/tai-lieu-ky-thuat.pdf). Báo cáo tiến độ: [progress-report/](progress-report/README.md).

| # | Tài liệu |
| --- | --- |
| 01 | [Phân tích yêu cầu, quy tắc nghiệp vụ, Use Case](thesis/html/01-phan-tich-yeu-cau.md) |
| 02 | [Kiến trúc hệ thống và bảo mật](thesis/html/02-kien-truc.md) |
| 03 | [Thiết kế database, ERD](thesis/html/03-thiet-ke-database.md) · [schema.sql](setup/database/schema.sql) |
| 04 | [Cài đặt môi trường, chạy dự án](thesis/html/04-cai-dat-moi-truong.md) |
| 05 | [Design system (phiên bản đầu)](thesis/html/05-design-system.md) |
| 06 | [Backend API, dữ liệu mẫu](thesis/html/06-backend-api.md) |
| 07 | [Frontend: các trang, xác thực phía client](thesis/html/07-frontend.md) |
| 08 | [Học trực tuyến, bài kiểm tra, dashboard](thesis/html/08-hoc-tap-va-dashboard.md) |
| 09 | [Thanh toán VNPay/MoMo/kênh thử nghiệm, lưu trữ Cloudinary](thesis/html/09-thanh-toan-va-luu-tru.md) |
| 10 | [Chứng chỉ PDF, trang xác minh](thesis/html/10-chung-chi.md) |
| 11 | [Triển khai: Docker Compose, IIS, Azure, checklist production](thesis/html/11-trien-khai.md) |
| 12 | [Báo cáo kiểm thử](thesis/html/12-bao-cao-kiem-thu.md) |
| 13 | [Design system giao diện hiện tại](thesis/html/13-design-system.md) |
| 14 | [Điểm thưởng: quy tắc, thiết kế, API](thesis/html/14-diem-thuong.md) |
| 15 | [Chức năng mở rộng: doanh thu, đơn vị liên kết, lớp học, quảng cáo, SignalR, hồ sơ năng lực, kiểm duyệt](thesis/html/15-chuc-nang-mo-rong.md) |

## 9. Nhật ký tiến độ

Mỗi khi hoàn thành một tính năng, thêm một dòng vào bảng này và cập nhật mục 1, 6, 8 nếu có thay đổi. Báo cáo theo tuần và theo đợt nằm trong [progress-report/](progress-report/README.md); tuần 1 bắt đầu ngày 05/11/2026.

| Ngày | Nội dung | Kết quả kiểm thử |
| --- | --- | --- |
| 05/11/2026 | Giai đoạn 1–7: phân tích, thiết kế DB, backend (Auth, khóa học, giỏ hàng, đơn hàng, mã giảm giá, đánh giá, Admin), frontend, học trực tuyến, bài kiểm tra, dashboard, thanh toán VNPay/MoMo, chứng chỉ PDF, kiểm thử, hướng dẫn triển khai | 30/30 backend, 18/18 E2E |
| 05/11/2026 | Trang chủ dạng sàn khóa học nền sáng; ẩn nút đăng ký khi đã đăng nhập | 18/18 E2E |
| 06/11/2026 | Thiết kế lại giao diện theo phong cách nền tảng công nghệ, giữ thương hiệu EduViet ([tài liệu 13](thesis/html/13-design-system.md)) | 18/18 E2E |
| 06/11/2026 | Trang chính sách (điều khoản hoàn tiền: 7 ngày, học tối đa 20%), chuông thông báo, SEO (Open Graph, JSON-LD, sitemap), tối ưu ảnh và gói JS | 31/31 backend, 19/19 E2E |
| 07/11/2026 | Tính năng giảng viên: hồ sơ giảng dạy chi tiết, xác minh, nhắn tin với học viên (migration `InstructorProfileAndMessaging`) | 35/35 backend, 23/23 E2E |
| 07/11/2026 | Hình minh họa ba lợi ích trên trang chủ; ảnh đại diện giảng viên demo | 36/36 backend, 23/23 E2E |
| 07/11/2026 | Điểm thưởng: tích điểm, điểm danh, chia sẻ, giới thiệu, đổi điểm, hoàn tiền thu hồi điểm, trang Admin (migration `RewardPoints`, [tài liệu 14](thesis/html/14-diem-thuong.md)) | 43/43 backend, 25/25 E2E |
| 09/11/2026 | Viết lại README theo trạng thái hiện tại của đồ án; thêm thông tin sinh viên | |
| 09/11/2026 | Tổ chức lại repository theo quy định: `setup/`, `src/`, `progress-report/`, `thesis/`, `soft/`, `docker/`; script cài đặt; báo cáo tiến độ 01–04; tài liệu kỹ thuật bản HTML/PDF | 43/43 backend, 25/25 E2E |
| 09/11/2026 | Báo cáo tiến độ theo tuần: lịch báo cáo, báo cáo tuần 01 (05/11–11/11/2026) gồm công việc theo ngày và 10 điều chỉnh trong tuần, mẫu báo cáo tuần | |
| 15/11/2026 | Dùng điểm thưởng trừ khi thanh toán: học viên tự chọn bật/tắt và số điểm; trừ khi đặt hàng, hoàn khi hủy/hết hạn/hoàn tiền; Admin cấu hình tỷ lệ và % tối đa (migration `CheckoutPoints`, [tài liệu 14](thesis/html/14-diem-thuong.md#11-dùng-điểm-trừ-trực-tiếp-khi-thanh-toán)) | 48/48 backend, 26/26 E2E |
| 16/11/2026 | Báo cáo đồ án đề tài "Xây dựng website chia sẻ khóa học trực tuyến" theo mẫu và quy định của khoa: bìa, 4 chương, 15 sơ đồ, 32 ảnh chức năng, 25 bảng; bản Word (.docx, .doc) trong [`thesis/doc/`](thesis/doc/README.md) và PDF trong `thesis/pdf/`. Thêm `setup/database/full-schema.sql` (đủ 41 bảng) | 48/48 backend, 26/26 E2E |
| 18/11/2026 | Báo cáo: thêm luồng soạn và chia sẻ khóa học (tạo, cập nhật, tải ảnh bìa, video, tài liệu, bài kiểm tra, gửi duyệt, duyệt, công khai) với 9 ảnh mới; mục 2.7 đoạn mã tiêu biểu; mục 3.7 tổng hợp kết quả; rà soát chính tả; điền GVHD TS. Nguyễn Nhứt Lam | 48/48 backend, 26/26 E2E |
| 18/11/2026 | Bài thuyết trình PowerPoint 15 slide có giọng thuyết minh (giọng nam tiếng Việt, tự chuyển slide) và video MP4 dài 9 phút 16 giây trong [`thesis/abs/`](thesis/abs/README.md) | 48/48 backend, 26/26 E2E |
| 25/11/2026 | Vận hành bán hàng: thu nhập giảng viên (70%, giữ 7 ngày) và yêu cầu rút tiền, Admin xác nhận chi; học viên tự yêu cầu hoàn tiền theo chính sách, Admin duyệt/từ chối; email xác nhận thanh toán; biên nhận PDF; xuất CSV đơn hàng và chi trả. Thêm 3 bảng (44 bảng), migration `InstructorPayouts` ([báo cáo tuần 03](progress-report/bao-cao-tuan-03.md)) | 55/55 backend, 27/27 E2E |
| 27/11/2026 | Tăng doanh số: yêu thích, gợi ý "Học viên cũng quan tâm", flash sale có đếm ngược, combo khóa học, mua tặng (nhận quà bằng email), email nhắc giỏ hàng. Thêm 4 bảng (48 bảng), migration `SalesGrowth` ([báo cáo tuần 04](progress-report/bao-cao-tuan-04.md)) | 61/61 backend, 28/28 E2E |
| 27/11/2026 | Tiện ích người học: sửa video bài học mẫu (máy chủ ngoài trả 403) bằng video đóng gói cùng Frontend, thông báo lỗi video; hỏi đáp theo từng bài học, ghi chú gắn mốc thời gian, email nhắc học, tắt email nhắc nhở; trang `/giang-day/hoi-dap`. Thêm 3 bảng (51 bảng), migration `LearnerTools` | 65/65 backend, 29/29 E2E |
| 27/11/2026 | Quản lý học tập cho Admin: trang Tiến độ học tập (phân loại chưa bắt đầu, đang học, hoàn thành, hết lượt chưa đạt, bỏ dở, chưa có chứng chỉ), chi tiết học viên với dòng thời gian; quy trình khi chưa đạt bài cuối khóa (hướng dẫn ôn tập, xin thêm lượt, Admin cấp lượt); thao tác xử lý sự cố có nhật ký; học viên báo sự cố, trang Hỗ trợ học tập. Thêm 3 bảng (54 bảng), migration `LearningSupport` | 69/69 backend, 30/30 E2E |
| 27/11/2026 | Công cụ quản trị: báo cáo theo khoảng ngày và tỷ lệ hoàn thành từng bài, kiểm duyệt đánh giá, đăng ký làm giảng viên và duyệt hồ sơ, thông báo hàng loạt, nhật ký quản trị, cài đặt hệ thống có hiệu lực ngay, trang trạng thái hệ thống, xuất CSV người dùng và tiến độ học tập; thanh bên Admin chia nhóm. Thêm 4 bảng (58 bảng), migration `AdminTools` | 76/76 backend, 31/31 E2E |
| 27/11/2026 | Tiện ích người học và giảng viên: tốc độ phát được nhớ, phím tắt, tự chuyển bài, phụ đề `.vtt`/`.srt`, tìm bài trong mục lục, lọc và luyện lại câu sai, gợi ý khi gõ tìm kiếm, đăng nhập bằng Google, trang Học viên của giảng viên lọc học viên hết lượt/bỏ dở và cấp thêm lượt. Thêm cột `Lessons.SubtitlePublicId`, migration `LessonSubtitles` | 81/81 backend, 34/34 E2E |
| 29/11/2026 | Đơn vị liên kết (trung tâm, trường, doanh nghiệp) bán khóa học: đăng ký và Admin duyệt, tỷ lệ chia doanh thu riêng, mời thành viên bằng email, khóa học mang tên đơn vị, sổ thu nhập và rút tiền của đơn vị, khu vực quản lý đơn vị, trang công khai; dữ liệu mẫu "Trung tâm Tin học DataPro". Thêm 3 bảng (61 bảng), migration `Organizations` | 85/85 backend, 36/36 E2E |
| 29/11/2026 | Đồng bộ thông tin đơn vị giữa trang người dùng và Admin: Admin xem chi tiết, sửa hồ sơ và đường dẫn, chuyển quyền Chủ đơn vị, lọc theo loại; tên đơn vị ở Duyệt khóa học, Người dùng, Báo cáo; tải logo và ảnh bìa; ghi chú doanh thu cho giảng viên; lọc khóa học theo đơn vị, gợi ý tìm kiếm, sitemap | 87/87 backend, 37/37 E2E |
| 29/11/2026 | Dữ liệu mẫu thêm 4 đơn vị liên kết (Anh ngữ Mekong, Hoa ngữ Đông Phương, Viện Doanh Trí, Tin học Sao Việt) với 14 khóa học theo lĩnh vực, giảng viên, học viên, đánh giá và sổ thu nhập của đơn vị; tự thêm vào DB demo đã có. Sửa tràn ngang trên điện thoại (khối đánh giá trang chủ, thanh đầu trang khi đã đăng nhập) | 91/91 backend, 37/37 E2E |
| 29/11/2026 | Hình thức khóa học (tự học, lớp trực tuyến, kết hợp, học tại địa điểm) và lớp học: giới hạn sĩ số, tối thiểu để mở lớp, tự mở/hủy lớp đến hạn, chọn lớp khi mua, lịch học và vào lớp (Zoom, Google Meet, Teams) có điểm danh, chuyển lớp, nhắc lịch; quản lý lớp cho giảng viên; trang Lớp học, xếp/chuyển lớp, cài đặt quy tắc lớp cho Admin; 4 khóa theo lớp mẫu. Thêm 3 bảng (64 bảng), migration `CourseClasses` | 96/96 backend, 38/38 E2E |
| 29/11/2026 | Trang Lịch học đầy đủ cho học viên đã đăng ký lớp: link phòng học, mã phòng, mật khẩu, đếm ngược buổi tới, thêm vào Google Calendar/tải .ics, thông báo của lớp, nhắn tin giảng viên và liên hệ đơn vị, thông tin khóa học, đơn hàng và chính sách; nhắc "sắp đến giờ học" trước 60 phút; giảng viên gửi thông báo cho lớp. Migration `ClassSessionReminders` | 96/96 backend, 38/38 E2E |
| 29/11/2026 | Thiết kế lại giao diện theo hướng A (mockup tạo bằng Higgsfield Ideogram 4.0): trang chủ có ô tìm kiếm, dải lĩnh vực, mục "Khóa học nổi bật" và "Lớp sắp khai giảng"; thẻ khóa học có huy hiệu Bán chạy, Giảm %, hình thức học; trang chi tiết có nền mới và khung mua nổi bật hơn | 96/96 backend, 38/38 E2E |
| 29/11/2026 | Trang chủ: mục "Lớp sắp khai giảng" lấy từ API trang chủ (mỗi khóa một lớp còn chỗ, hiện "Còn x/y chỗ"); bộ lọc "Mọi khóa học theo lớp" (`mode=lop`, API `byClass=true`) gồm lớp trực tuyến, kết hợp, học tại địa điểm | 96/96 backend, 38/38 E2E |
| 29/11/2026 | Trang chủ: dải "Đối tác đào tạo" dưới dải lĩnh vực (logo, tên, số khóa học và học viên của 4 đơn vị liên kết), thu hẹp khoảng trống giữa hero và "Khóa học nổi bật" | 96/96 backend, 38/38 E2E |
| 29/11/2026 | Banner quảng cáo cho nhãn hàng, đối tác: 4 vị trí có giới hạn (dải lớn trang chủ, giữa trang, trong danh sách khóa học, cột hai bên), nhãn "Quảng cáo", đóng được, đếm lượt hiển thị và nhấn; trang Quảng cáo cho Admin, bật tắt trong Cài đặt. Thêm 1 bảng (65 bảng), migration `AdBanners` | 98/98 backend, 39/39 E2E |
| 29/11/2026 | Liên hệ và chat tư vấn: cụm nút nổi (lên đầu trang, hotline, Zalo, Messenger Fanpage, chat web), chat realtime SignalR giữa khách và tư vấn viên, trang Chat tư vấn cho Admin, cấu hình kênh liên hệ trong Cài đặt. Thêm 2 bảng (67 bảng), migration `SupportChat` | 100/100 backend, 40/40 E2E |
| 29/11/2026 | Thông báo realtime: đẩy mọi thông báo qua SignalR ngay khi lưu, popup nhắc kèm nút "Xem", chuông rung, số chưa đọc trên tiêu đề tab, thông báo trình duyệt; chuông ở cả trang học viên và quản trị, trang Thông báo; huy hiệu việc cần xử lý trên menu Admin cập nhật realtime | 100/100 backend, 41/41 E2E |
| 29/11/2026 | Hồ sơ cá nhân và hồ sơ năng lực: đổi ảnh đại diện nhanh, độ hoàn thiện hồ sơ, tab thông tin/năng lực/bảo mật; hồ sơ năng lực có số liệu, khóa đã hoàn thành, chứng chỉ, 12 thành tích tự tính, kỹ năng, hành trình học tập; công khai qua đường dẫn riêng hoặc giữ riêng tư. Migration `LearnerPortfolio` (6 cột hồ sơ trên bảng người dùng) | 102/102 backend, 42/42 E2E |
| 30/11/2026 | Rà soát liên kết trang ↔ Admin và bổ sung: thông tin liên hệ một nguồn từ Cài đặt; báo cáo vi phạm (hỏi đáp, tin nhắn, hồ sơ) và trang xử lý cho Admin; Admin xem, ẩn/hiện hồ sơ năng lực; Admin sửa trang Giới thiệu và Chính sách. Thêm 2 bảng (69 bảng), migration `ModerationAndPages` | 105/105 backend, 43/43 E2E |
| 30/11/2026 | Báo cáo đồ án bổ sung các chức năng mở rộng (mục 1.9, 2.9, 3.5, 18 ảnh mới). Tài liệu kỹ thuật theo phiên bản mới: thêm [tài liệu 15](thesis/html/15-chuc-nang-mo-rong.md) (thiết kế, bảng, API, quy tắc BR-13…BR-19 của 10 nhóm chức năng), cập nhật tài liệu 01, 02, 03, 06, 11, 12; `nginx.conf` chuyển tiếp WebSocket `/hubs/` cho SignalR | 105/105 backend, 43/43 E2E |
| 02/12/2026 | Rà soát theo phiếu đánh giá đồ án: sửa **tìm kiếm tương đối** (không dấu, không phân biệt hoa thường, nhiều từ, theo tên giảng viên; cột `Courses.SearchText`, migration `CourseSearchText`, [tài liệu 15 mục 13](thesis/html/15-chuc-nang-mo-rong.md)); báo cáo đồ án thêm mục 1.10 công trình liên quan (Bảng 1.1), lý thuyết nghiệp vụ, bảng thuộc tính các bảng mới (Bảng 2.12–2.13), sơ đồ trạng thái lớp (Hình 2.16), tìm kiếm và báo cáo thống kê (Hình 3.53–3.55), đối chiếu tiêu chí (Bảng 3.3), 26 tài liệu tham khảo; slide tối đa 3 màu chữ mỗi trang | 105/105 backend |
| 02/12/2026 | Slide bảo vệ lên 19 slide ([`thesis/abs/`](thesis/abs/README.md)): thêm slide **Tìm kiếm thông minh và báo cáo thống kê** và slide bảng **Tính năng nổi bật theo từng vai trò** (lợi ích cho học viên, giảng viên/đơn vị, quản trị viên); lời trình bày từng slide cập nhật trong Notes và `LoiTrinhBay_…docx` (khoảng 17 phút) | 105/105 backend |
| 02/12/2026 | [Video demo hướng dẫn sử dụng](thesis/abs/video-demo/README.md) theo 3 vai trò (9 phút 21 giây, có phần học và dạy theo lớp): quay tự động bằng Playwright trên giao diện thật, phụ đề tiếng Việt chạy ở đáy, con trỏ chuột; xuất MP4, phụ đề `.srt` và lời đọc thu âm (`LoiThuyetMinh_VideoDemo.docx`). Kịch bản `demo-video/`, cấu hình `playwright.demo.config.ts` | 105/105 backend |
| 02/12/2026 | Chấm thử báo cáo theo phiếu đánh giá và sửa: thống nhất số liệu kiểm thử (105/105 backend, 43/43 đầu cuối) ở phần Tóm tắt, số slide (19) và môi trường chạy thử (SQLite) ở Bảng 3.3; bổ sung mô tả xử lý cho Hình 2.11, 2.12 (mục 2.5.2) và lời giải thích cho 11 hình ở Chương 3. Báo cáo 91 trang, đã xuất lại `.docx`, `.doc`, PDF. |
| 02/12/2026 | Ghép lời thuyết minh thu âm vào [video demo](thesis/abs/video-demo/README.md): script `demo-video/ghep_tieng.py` nhận dạng giọng nói, khớp 62 câu đọc với phụ đề, căn hình, tiếng, chữ theo từng câu. Đã cắt 8 chỗ vấp, lặp từ trong lời đọc. Bản có tiếng `ban-co-tieng/VideoDemo_EduViet_ThuyetMinh.mp4` dài 9 phút 29 giây. |
| 02/12/2026 | Ghép lời trình bày thu âm vào slide: [`ThuyetTrinh_..._CoTieng.pptx`](thesis/abs/README.md) (19 slide, khoảng 13 phút, tự phát tiếng và tự chuyển slide). Ghép tệp với slide theo nội dung đọc (6 tệp bị đặt tên tráo cặp), cắt 7 chỗ vấp, lặp từ và tiếng ồn cuối tệp, chuẩn hóa âm lượng. |
| 03/12/2026 | Bảng Thông tin sinh viên thêm liên kết truy cập nhanh: video demo có tiếng, file thuyết trình có tiếng (xem và tải về), tài liệu kỹ thuật (PDF, HTML), hướng dẫn cài đặt và chạy. |
| 04/12/2026 | Báo cáo: mục 2.4 đổi thành "Phân tích tác nhân và Use case": bảng 9 tác nhân (4 chính, 5 hệ thống ngoài) và quan hệ kế thừa, danh sách 27 Use case UC01–UC27, lược đồ Use case tổng quát (Hình 2.7, `thesis/doc/hinh/so-do-use-case-tong-quat.png`), thêm 4 đặc tả (đăng nhập, gửi duyệt, kiểm duyệt khóa học, yêu cầu hoàn tiền); đánh lại số hình, bảng Chương 2; PDF 97 trang. |
| 10/12/2026 | Báo cáo: soát lần cuối trước khi nộp; sửa số kịch bản kiểm thử cũ ở Bảng 2.16 (105 backend, 43 E2E), bỏ trạng thái Unpublished không có trong mã ở Bảng 2.4, thống nhất cách viết (Use case, mục, Bảng), định dạng IEEE cho tài liệu [5], [17]; bổ sung lời dẫn cho Hình 2.14–2.16 ở mục 2.6. Cập nhật ngày ký Lời cảm ơn (10/12/2026) và tháng trên bìa (tháng 12 năm 2026). |
| 10/12/2026 | Đối chiếu quy định chung về hình thức đồ án: hoàn thiện [báo cáo tuần 04](progress-report/bao-cao-tuan-04.md), thêm [tuần 05](progress-report/bao-cao-tuan-05.md) và [tuần 06](progress-report/bao-cao-tuan-06.md); PDF báo cáo ghép lại bìa chính và bìa phụ ở đầu tệp (99 trang). |

## 10. Hạn chế và việc còn lại

**Chưa kiểm thử được trên máy phát triển**
- Chạy trên SQL Server thật. Migration đã sinh và đã viết script, nhưng hiện mới chạy trên SQLite.
- Cổng VNPay/MoMo sandbox thật: cần khóa merchant và URL công khai (ngrok) để nhận IPN. Thuật toán ký đã test bằng khóa giả.
- Cloudinary thật: cần khóa. Đã test với lưu trữ cục bộ.
- Đăng nhập bằng Google với Client ID thật: cần tạo OAuth Client trên Google Cloud. Luồng xác minh đã test bằng bộ xác thực giả; nút Google chỉ hiện khi đã cấu hình Client ID.
- Docker Compose: chưa build vì máy không có Docker.

**Cần làm trước khi đưa vào sử dụng thật**
- Thay email, điện thoại, địa chỉ mẫu trong `src/frontend/online-learning-client/src/config/site.ts`.
- Tắt kênh thanh toán thử nghiệm (`Payments:TestGateway:Enabled=false`).
- Thay ảnh đại diện giảng viên minh họa bằng ảnh thật.
- Xem checklist đầy đủ ở [tài liệu 11](thesis/html/11-trien-khai.md#checklist-trước-khi-mở-cho-người-dùng).
