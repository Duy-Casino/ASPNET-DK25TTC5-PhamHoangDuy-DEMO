# abs: Báo cáo trình bày trước Hội đồng

Bài thuyết trình đồ án **Xây dựng website chia sẻ khóa học trực tuyến** (EduViet), phiên bản 30/11/2026. Không có giọng đọc: sinh viên tự trình bày và tự bấm chuyển slide.

| Tệp | Nội dung |
| --- | --- |
| `ThuyetTrinh_PhamHoangDuy_170125375.pptx` | 17 slide, không âm thanh, không tự chuyển slide. Lời trình bày của từng slide nằm trong ghi chú (Notes), xem ở Presenter View |
| `LoiTrinhBay_PhamHoangDuy_170125375.docx` | Lời trình bày từng slide để in ra đọc, kèm bảng thời lượng (tổng khoảng 14–15 phút) |
| `ThuyetTrinh_PhamHoangDuy_170125375.mp4` | Video bản cũ ngày 18/11/2026 (15 slide, có giọng thuyết minh), chưa có các chức năng mở rộng |

## Bố cục slide

| # | Slide | Nội dung chính |
| --- | --- | --- |
| 1 | Tiêu đề | Đề tài, sinh viên, GVHD TS. Nguyễn Nhứt Lam |
| 2 | Nội dung trình bày | 5 phần |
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
| 14 | Bảo mật | JWT, phân quyền, băm mật khẩu, chữ ký giao dịch, kiểm tra tệp, giới hạn tần suất |
| 15 | Kiểm thử và số liệu | 105/105 backend, 43/43 E2E, 302 endpoint, 69 bảng |
| 16 | Đa thiết bị, triển khai, GitHub | Giao diện điện thoại, Docker Compose, quản lý mã nguồn |
| 17 | Kết luận | Đạt được, hạn chế, hướng phát triển, lời cảm ơn |

## Sử dụng khi bảo vệ

- Mở `.pptx`, nhấn F5 rồi bấm chuột hoặc phím mũi tên để chuyển slide. Dùng *Slide Show → Use Presenter View* để vừa xem slide vừa đọc ghi chú trên màn hình của mình.
- In `LoiTrinhBay_…docx` để luyện đọc; cột thời lượng cho biết nên đến slide nào vào phút thứ mấy.

## Cách làm

Slide gốc dựng bằng `pptxgenjs` (theme EduViet: xanh `005CF8`, cam `EF8000`, nền tối `0B1B3A`; tiêu đề Cambria, nội dung Calibri), hình lấy từ `thesis/doc/hinh/`. Bản 30/11/2026 gỡ âm thanh thuyết minh và thời gian tự chuyển slide, cập nhật số liệu, thêm slide 12 và 13 (ảnh `anh-58`, `anh-60`, `anh-64`, `anh-62`).
