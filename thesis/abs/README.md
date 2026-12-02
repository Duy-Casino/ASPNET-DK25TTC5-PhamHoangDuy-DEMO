# abs: Báo cáo trình bày trước Hội đồng

Bài thuyết trình đồ án **Xây dựng website chia sẻ khóa học trực tuyến** (EduViet), phiên bản 02/12/2026. Không có giọng đọc: sinh viên tự trình bày và tự bấm chuyển slide.

| Tệp | Nội dung |
| --- | --- |
| `ThuyetTrinh_PhamHoangDuy_170125375.pptx` | 19 slide, không âm thanh, không tự chuyển slide. Lời trình bày của từng slide nằm trong ghi chú (Notes), xem ở Presenter View |
| `ThuyetTrinh_PhamHoangDuy_170125375_CoTieng.pptx` | Bản có lời trình bày thu âm (khoảng 13 phút): mỗi slide tự phát tiếng khi mở, ẩn biểu tượng loa, tự chuyển slide 1 giây sau khi đọc xong (bấm chuột để chuyển sớm). Âm thanh lấy từ `thuyet-minh-slide/` |
| `thuyet-minh-slide/` | Lời trình bày từng slide (`slide-NN.m4a`) đã cắt chỗ vấp, lặp từ, khoảng lặng thừa và chuẩn hóa âm lượng; `danh-sach.json` ghi tệp gốc, thời lượng, chỗ đã cắt. Tạo lại: `python thesis/abs/ghep_tieng_slide.py` rồi `powershell -File thesis/abs/chen_tieng_slide.ps1` (ghi âm gốc ở `thesis/pdf/ghi am/`) |
| `LoiTrinhBay_PhamHoangDuy_170125375.docx` | Lời trình bày từng slide để in ra đọc, kèm bảng thời lượng (tổng khoảng 17 phút) |
| [`video-demo/`](video-demo/README.md) | Video demo hướng dẫn sử dụng theo 3 vai trò (học viên, giảng viên, quản trị viên), phụ đề tiếng Việt, kèm lời đọc để thu âm |
| `ThuyetTrinh_PhamHoangDuy_170125375.mp4` | Video bản cũ ngày 18/11/2026 (15 slide, có giọng thuyết minh), chưa có các chức năng mở rộng |

## Bố cục slide

| # | Slide | Nội dung chính |
| --- | --- | --- |
| 1 | Tiêu đề | Đề tài, sinh viên, GVHD TS. Nguyễn Nhứt Lam |
| 2 | Nội dung trình bày | 5 phần; phần 04 có tính năng nổi bật |
| 3 | Lý do và mục tiêu | Thực trạng, 4 mục tiêu |
| 4 | Công nghệ và kiến trúc tổng thể | ASP.NET Core 10, EF Core (18 migration), React 19, SignalR, VNPay/MoMo, Docker |
| 5 | Clean Architecture | 4 tầng; 302 endpoint, 2 hub SignalR |
| 6 | Chức năng theo 4 vai trò | Khách, học viên, giảng viên, quản trị viên (kèm lớp học, chat tư vấn, thu nhập, kiểm duyệt) |
| 7 | Cơ sở dữ liệu | 69 bảng (62 nghiệp vụ + 7 Identity), 5 nhóm, ERD nhóm khóa học |
| 8 | Soạn và chia sẻ khóa học | Nháp → Chờ duyệt → Xuất bản |
| 9 | Mua khóa học và thanh toán | Mã giảm giá, điểm thưởng, IPN có chữ ký, ghi danh tự động, hoàn tiền |
| 10 | Học và chứng chỉ | Trình học video, bài kiểm tra, chứng chỉ PDF có QR, xác minh công khai |
| 11 | Điểm thưởng | Cách nhận điểm, 1 điểm = 100đ, tối đa 50%, tự hoàn điểm |
| 12 | Khóa học theo lớp và đơn vị liên kết | 4 hình thức học, sĩ số, tự mở/hủy lớp, trang Lịch học; đơn vị đào tạo chia doanh thu |
| 13 | Tương tác thời gian thực và hồ sơ năng lực | Chat tư vấn và thông báo qua SignalR, hồ sơ năng lực, quảng cáo, báo cáo vi phạm |
| 14 | Tìm kiếm thông minh và báo cáo thống kê | Tìm không dấu, nhiều từ, gợi ý khi gõ; báo cáo doanh thu, khóa bán chạy, xuất CSV (ảnh `anh-72`, `anh-74`) |
| 15 | Tính năng nổi bật theo từng vai trò | Bảng: học viên, giảng viên/đơn vị, quản trị viên → tính năng → lợi ích |
| 16 | Bảo mật | JWT, phân quyền, băm mật khẩu, chữ ký giao dịch, kiểm tra tệp, giới hạn tần suất |
| 17 | Kiểm thử và số liệu | 105/105 backend, 43/43 E2E, 302 endpoint, 69 bảng |
| 18 | Đa thiết bị, triển khai, GitHub | Giao diện điện thoại, Docker Compose, quản lý mã nguồn |
| 19 | Kết luận | Đạt được, hạn chế, hướng phát triển, lời cảm ơn |

## Sử dụng khi bảo vệ

- Mở `.pptx`, nhấn F5 rồi bấm chuột hoặc phím mũi tên để chuyển slide. Dùng *Slide Show → Use Presenter View* để vừa xem slide vừa đọc ghi chú trên màn hình của mình.
- In `LoiTrinhBay_…docx` để luyện đọc; cột thời lượng cho biết nên đến slide nào vào phút thứ mấy.

## Cách làm

Slide gốc dựng bằng `pptxgenjs` (theme EduViet: xanh `005CF8`, cam `EF8000`, nền tối `0B1B3A`; tiêu đề Cambria, nội dung Calibri), hình lấy từ `thesis/doc/hinh/`. Bản 30/11/2026 gỡ âm thanh thuyết minh và thời gian tự chuyển slide, cập nhật số liệu, thêm slide 12 và 13 (ảnh `anh-58`, `anh-60`, `anh-64`, `anh-62`).

Bản 02/12/2026 thêm slide 14 (tìm kiếm thông minh, báo cáo thống kê) và slide 15 (bảng tính năng nổi bật, lợi ích cho học viên, giảng viên, quản trị viên); cập nhật slide 2, slide Kết luận, ghi chú và lời trình bày cho 19 slide. Mỗi slide dùng không quá 3 màu chữ.
