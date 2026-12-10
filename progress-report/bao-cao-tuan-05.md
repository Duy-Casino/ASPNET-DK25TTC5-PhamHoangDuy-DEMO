# Báo cáo tiến độ Tuần 05

| | |
| --- | --- |
| Đồ án | Website bán khóa học trực tuyến (EduViet) |
| Sinh viên | Phạm Hoàng Duy, MSSV 170125375, lớp DK25TTC5 |
| Thời gian | **Thứ Năm 03/12/2026 – Thứ Tư 09/12/2026** |
| Trạng thái | Đã kết thúc (chốt số liệu ngày 09/12/2026) |
| Commit trong tuần | 3 commit, từ `4a6c78f` (03/12) đến `37d9f6c` (04/12) |

## 1. Tóm tắt tuần

- Mã nguồn đã đủ chức năng từ cuối tuần 04, tuần này tập trung hoàn thiện **tài liệu nộp bài**.
- README gốc thêm liên kết truy cập nhanh trong bảng Thông tin sinh viên: báo cáo (Word, PDF), video demo có tiếng, slide có lời trình bày, tài liệu kỹ thuật, hướng dẫn cài đặt và chạy.
- Báo cáo đồ án bổ sung **phân tích tác nhân và Use case** (mục 2.4): bảng 9 tác nhân (4 tác nhân chính, 5 hệ thống ngoài), danh sách 27 Use case UC01–UC27, lược đồ Use case tổng quát (Hình 2.7) và 4 đặc tả Use case (đăng nhập, gửi duyệt khóa học, kiểm duyệt khóa học, yêu cầu hoàn tiền). Báo cáo tăng từ 91 lên 97 trang.
- Kiểm thử: không thay đổi mã nguồn, giữ **backend 105/105, E2E 43/43**.

## 2. Công việc theo ngày

| Ngày | Commit | Nội dung | Quy mô thay đổi | Kiểm thử |
| --- | --- | --- | --- | --- |
| Thứ Năm 03/12 | `4a6c78f` | README: liên kết nhanh video demo, thuyết trình có tiếng, tài liệu kỹ thuật | 1 tệp | |
| Thứ Năm 03/12 | `e728f13` | README: liên kết hướng dẫn cài đặt, chạy | 1 tệp | |
| Thứ Sáu 04/12 | `37d9f6c` | Báo cáo: phân tích tác nhân và Use case (mục 2.4), đánh số lại hình và bảng của Chương 2 | 6 tệp (docx, doc, pdf, hình) | 105/105 backend, 43/43 E2E |
| 05/12 – 09/12 | | Đọc lại báo cáo, chuẩn bị nội dung bảo vệ | | |

## 3. Các điều chỉnh trong tuần

| # | Điều chỉnh | Lý do | Kết quả |
| --- | --- | --- | --- |
| 1 | Mục 2.4 đổi tên thành "Phân tích tác nhân và Use case" | Quy định yêu cầu hồ sơ thiết kế theo các dạng lược đồ phổ biến trong ngành; báo cáo trước đó chỉ liệt kê vai trò | Có lược đồ Use case và đặc tả Use case chuẩn |
| 2 | Đánh số lại Hình 2.7 trở đi và Bảng 2.4 trở đi | Chèn hình và bảng mới vào giữa Chương 2 | Danh mục hình, bảng và các chỗ dẫn chiếu trong bài khớp số mới |

## 4. Khó khăn và cách xử lý

| Khó khăn | Cách xử lý |
| --- | --- |
| Dẫn chiếu dạng khoảng ("Bảng 2.1–2.7") không được đổi số tự động | Rà lại bằng tay các ô của Bảng 3.3 sau khi đánh số lại |
| Đường nối tác nhân bị che bởi hình elip trong lược đồ Use case | Vẽ lại, nối đường vào mép elip |

## 5. Đánh giá so với kế hoạch

- **Đã xong:** liên kết nhanh trong README; phân tích tác nhân và Use case.
- **Chưa xong:** soát báo cáo lần cuối (chuyển sang tuần 06).

## 6. Kế hoạch tuần sau

| Việc | Đầu ra |
| --- | --- |
| Soát chính tả, lặp từ, nội dung thừa trong báo cáo | `thesis/doc`, `thesis/pdf` |
| Đối chiếu quy định chung lần cuối, chốt ngày nộp | Báo cáo, bìa, `progress-report` |
