# Video demo hướng dẫn sử dụng EduViet

Video quay trên giao diện thật của website (dữ liệu mẫu), có phụ đề tiếng Việt chạy ở đáy màn hình, con trỏ chuột và hiệu ứng bấm. Bản có lời thuyết minh nằm trong `ban-co-tieng/` (dài 9:29); các tệp ở thư mục gốc là bản không tiếng.

| Tệp | Nội dung |
| --- | --- |
| `VideoDemo_EduViet.mp4` | Bản ghép đủ 3 phần, 1366×768, dài 9:21 |
| `1-hoc-vien.mp4` | Phần 1, Học viên (4:10): đăng ký, tìm kiếm không dấu và gợi ý, mua khóa học có mã giảm giá, học video, hoàn thành khóa, bài kiểm tra, chứng chỉ và xác minh, học theo lớp (đăng ký lớp, Lịch học, vào lớp tự điểm danh, chuyển lớp), điểm thưởng, thông báo, chat tư vấn |
| `2-giang-vien.mp4` | Phần 2, Giảng viên (3:01): đăng nhập, tổng quan, tạo khóa học, chương, bài học, bài kiểm tra, gửi duyệt, học viên, hỏi đáp, doanh thu và rút tiền, hồ sơ; dạy theo lớp: tạo lớp, xếp nhiều buổi, danh sách và điểm danh, thông báo cho lớp |
| `3-quan-tri.mp4` | Phần 3, Quản trị viên (2:09): đăng nhập, tổng quan và huy hiệu việc cần xử lý, duyệt khóa học, quản lý lớp học, chat tư vấn realtime, người dùng, đơn hàng và hoàn tiền, báo cáo và xuất CSV, nhật ký, cài đặt |
| `ban-co-tieng/VideoDemo_EduViet_ThuyetMinh.mp4` | **Bản hoàn chỉnh có tiếng**, 1366×768, dài 9:29; kèm từng phần `1-hoc-vien.mp4`, `2-giang-vien.mp4`, `3-quan-tri.mp4` và phụ đề `.srt` theo mốc mới |
| `ghi am/` | Tệp ghi âm lời thuyết minh của từng phần (.m4a) |
| `*.srt` | Phụ đề có mốc thời gian (từng phần và bản ghép) |
| `LoiThuyetMinh_VideoDemo.docx` / `.txt` | Lời đọc để thu âm: mỗi dòng phụ đề kèm thời điểm bắt đầu, kết thúc |

## Thu âm và ghép tiếng

1. Thu riêng từng phần (mỗi phần một tệp âm thanh), đọc lần lượt các dòng trong `LoiThuyetMinh_VideoDemo.docx`, nghỉ khoảng 1 giây giữa hai dòng.
2. Mỗi dòng có khung thời gian đủ để đọc chậm; đọc nhanh hơn thì để khoảng lặng.
3. Gửi lại các tệp âm thanh để ghép vào video, căn từng câu theo mốc trong tệp `.srt`.

## Ghép tiếng

```powershell
cd src/frontend/online-learning-client
python demo-video/ghep_tieng.py
```

Script nhận dạng giọng nói trong `ghi am/` (faster-whisper large-v3-turbo, chạy trên máy, kết quả lưu ở `ban-co-tieng/nhan-dang.json`), khớp từng câu đọc với dòng phụ đề rồi đặt câu đó bắt đầu ngay khi phụ đề hiện. Câu đọc dài hơn cảnh thì giữ khung hình cuối của cảnh cho tới khi đọc xong, nên hình, tiếng và chữ luôn cùng thời điểm. Trước khi ghép, script cắt các chỗ vấp, lặp từ ghi trong danh sách `CUTS` (8 chỗ, tìm bằng cách so lời đọc với phụ đề rồi nghe lại bằng nhận dạng giọng nói) và rút các khoảng ngắt dài hơn 0,7 giây còn 0,45 giây. Âm thanh được lọc ồn và chuẩn hóa âm lượng (-16 LUFS).

## Quay lại video

```powershell
cd src/frontend/online-learning-client
$env:E2E_CHANNEL = "chrome"; npx playwright test -c playwright.demo.config.ts
python demo-video/xuat_video.py
```

Kịch bản nằm ở `demo-video/demo.spec.ts` (lời phụ đề và thao tác của từng cảnh), lớp phủ phụ đề và con trỏ ở `demo-video/studio.ts`. Bước 1 ghi `raw/*.webm` và mốc phụ đề; bước 2 tự dò thẻ tiêu đề đầu và thẻ "HẾT PHẦN" để cắt bỏ lúc chờ tải trang và lúc đóng trình duyệt, chuyển MP4 (H.264), ghép 3 phần và xuất file lời đọc. Cần `ffmpeg` trong PATH. Quay riêng phần 3: thêm `-g "3 quản trị"` và đặt `$env:DEMO_SEED_CHAT = "1"` để tạo sẵn học viên và tin nhắn chat.
