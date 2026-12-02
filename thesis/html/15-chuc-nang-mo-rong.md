# 15 — Các chức năng mở rộng (phiên bản 30/11/2026)

Tài liệu 01–14 mô tả phiên bản nền (41 bảng, 4 migration). Từ 25/11 đến 30/11/2026, hệ thống được bổ sung 10 nhóm chức năng, tăng lên **69 bảng** (62 bảng nghiệp vụ và 7 bảng Identity), **18 migration** (tính cả CourseSearchText ngày 02/12), **302 endpoint** trong 23 controller, **2 SignalR hub** và **4 công việc nền**. Tài liệu này mô tả thiết kế, bảng dữ liệu, API và quy tắc của từng nhóm.

| # | Nhóm | Migration | Bảng mới |
| --- | --- | --- | --- |
| 1 | Doanh thu giảng viên, rút tiền, hoàn tiền | `InstructorPayouts` | `InstructorEarnings`, `InstructorPayouts`, `RefundRequests` |
| 2 | Tăng doanh số | `SalesGrowth` | `WishlistItems`, `Bundles`, `BundleCourses`, `CourseGifts` |
| 3 | Tiện ích người học | `LearnerTools`, `LessonSubtitles` | `LessonQuestions`, `LessonAnswers`, `LessonNotes` (+ cột `Lessons.SubtitlePublicId`) |
| 4 | Quản lý học tập | `LearningSupport` | `QuizAttemptGrants`, `LearningSupportRequests`, `LearningActionLogs` |
| 5 | Công cụ quản trị | `AdminTools` | `InstructorApplications`, `AdminAuditLogs`, `SystemSettings`, `Announcements` |
| 6 | Đơn vị đào tạo liên kết | `Organizations` | `Organizations`, `OrganizationMembers`, `OrganizationInvitations` |
| 7 | Hình thức khóa học và lớp học | `CourseClasses`, `ClassSessionReminders` | `CourseClasses`, `ClassSessions`, `SessionAttendances` |
| 8 | Banner quảng cáo | `AdBanners` | `AdBanners` |
| 9 | Chat tư vấn, thông báo realtime | `SupportChat` | `SupportChats`, `SupportChatMessages` |
| 10 | Hồ sơ năng lực, kiểm duyệt, trang nội dung | `LearnerPortfolio`, `ModerationAndPages` | `ContentReports`, `SitePages` (+ 7 cột hồ sơ trên `Users`) |

## 1. Quy tắc nghiệp vụ bổ sung

| Mã | Quy tắc | Nơi thực thi |
| --- | --- | --- |
| BR-12 (sửa) | Doanh thu mỗi khóa bán được chia: giảng viên nhận `Revenue:InstructorSharePercent` (mặc định 70%) số tiền học viên thực trả; khóa thuộc đơn vị liên kết thì đơn vị nhận theo tỷ lệ riêng của đơn vị (mặc định `Revenue:OrganizationSharePercent` = 75%) | `RevenueService` khi đơn chuyển `Paid` |
| BR-13 | Lớp học giới hạn sĩ số; chỗ được giữ cả khi đơn đang chờ thanh toán. Lớp tự mở khi đủ số học viên tối thiểu; đến hạn đăng ký mà chưa đủ thì vẫn mở đúng lịch hoặc tự hủy và tạo yêu cầu hoàn tiền, theo lựa chọn `RunIfBelowMinimum` của giảng viên | `ClassService`, `ClassLifecycleJob` |
| BR-14 | Khóa theo lớp hoàn thành khi dự tối thiểu `Classes:MinAttendancePercent` (80%) số buổi bắt buộc; học viên tự điểm danh khi bấm "Vào lớp" trong khung giờ buổi học | `ClassService.JoinAsync` |
| BR-15 | Chỉ rút được khoản thu nhập đã qua `Revenue:HoldDays` (7 ngày, bằng hạn yêu cầu hoàn tiền); mỗi lần rút tối thiểu `Revenue:MinPayoutAmount` (100.000đ) | `RevenueService` |
| BR-16 | Mỗi vị trí quảng cáo có giới hạn số banner; không có quảng cáo ở trang học, kiểm tra, giỏ hàng, thanh toán, tài khoản; banner luôn có nhãn "Quảng cáo · nhãn hàng" | `AdService`, `AdSlots.tsx` (frontend) |
| BR-17 | Hồ sơ năng lực mặc định riêng tư; khi công khai luôn ẩn khóa đang học, email, số điện thoại; Admin ẩn hồ sơ vi phạm phải ghi lý do và người dùng không tự công khai lại được | `LearnerProfileService`, `ModerationService` |
| BR-18 | Không tự báo cáo nội dung của mình, mỗi người báo cáo một nội dung một lần; xử lý một báo cáo đóng mọi báo cáo cùng nội dung và thông báo cho tác giả và người báo cáo | `ModerationService` |
| BR-19 | Hoàn tiền tự phục vụ: đơn có phí, trong `Revenue:RefundRequestDays` (7 ngày), học không quá `Revenue:RefundMaxProgressPercent` (20%), chưa có chứng chỉ. Duyệt hoàn tiền thu hồi quyền học, điểm thưởng và ghi dòng trừ thu nhập | `RefundRequestService` |

## 2. Doanh thu, rút tiền, hoàn tiền

- **Sổ thu nhập** `InstructorEarnings`: mỗi dòng ứng với một `OrderItem` (loại `Sale`) hoặc một lần hoàn tiền (loại `Refund`, số âm), lưu `GrossAmount`, `SharePercent`, `Amount` và `AvailableAt` (ngày được rút). Dòng thuộc đơn vị có `OrganizationId`.
- **Yêu cầu rút tiền** `InstructorPayouts`: `Requested → Paid | Rejected | Cancelled`. Admin chuyển khoản ngoài hệ thống rồi bấm "Đã chi" kèm mã giao dịch (`TransferReference`).
- **Yêu cầu hoàn tiền** `RefundRequests`: `Pending → Approved | Rejected`, gửi email kết quả.
- Đơn hàng có **biên nhận PDF** (`GET /api/orders/{id}/invoice`, QuestPDF) và email xác nhận thanh toán.

| Method | Đường dẫn | Vai trò |
| --- | --- | --- |
| GET | `/api/instructor/earnings/summary` · `/api/instructor/earnings` | Giảng viên |
| GET/POST | `/api/instructor/payouts` · `POST /{id}/cancel` | Giảng viên |
| GET/POST | `/api/orders/{id}/refund-request` · `GET /api/orders/{id}/invoice` | Học viên |
| GET | `/api/admin/revenue` · `/api/admin/payouts` · `/api/admin/payouts/export` (CSV) | Admin |
| POST | `/api/admin/payouts/{id}/paid` · `/reject` | Admin |
| GET/POST | `/api/admin/refund-requests` · `/{id}/approve` · `/{id}/reject` | Admin |

## 3. Tăng doanh số

| Chức năng | Thiết kế |
| --- | --- |
| Yêu thích | `WishlistItems (UserId, CourseId)` duy nhất; `GET /api/wishlist/ids` cho trái tim trên thẻ khóa học |
| Gợi ý "Học viên cũng quan tâm" | Tính từ ghi danh thật: học viên của khóa này còn mua khóa nào, bổ sung bằng khóa cùng chủ đề (`/api/courses/{slug}/related`, `/api/cart/suggestions`) |
| Flash sale | Cột hạn giảm giá trên `Courses`; quá hạn thì `EffectivePrice` tự về giá gốc |
| Combo | `Bundles` + `BundleCourses`; giá combo chia theo tỷ lệ cho từng khóa nên thu nhập giảng viên đúng |
| Mua tặng | `CourseGifts` (`Pending → Sent → Redeemed`), người nhận đăng nhập đúng email để nhận khóa (`POST /api/gifts/{code}/redeem`) |
| Nhắc giỏ hàng | `CartReminderJob` (1 giờ/lần) gửi email cho giỏ bỏ quên 24 giờ, mỗi lần giỏ thay đổi nhắc một lần |

## 4. Tiện ích người học và quản lý học tập

- **Hỏi đáp theo bài** (`LessonQuestions`, `LessonAnswers`): chỉ học viên cùng khóa và giảng viên xem được; câu trả lời của giảng viên được đánh dấu; hộp "Hỏi đáp" của giảng viên (`GET /api/instructor/questions`).
- **Ghi chú gắn mốc thời gian video** (`LessonNotes.PositionSeconds`), chỉ chủ ghi chú xem được.
- **Phụ đề**: giảng viên tải `.vtt` hoặc `.srt`, hệ thống đổi sang WebVTT, lưu `Lessons.SubtitlePublicId`.
- **Nhắc học**: `StudyReminderJob` (6 giờ/lần) gửi email khi bỏ dở khóa 7 ngày; học viên tắt được tại `/api/account/reminder-settings`.
- **Tiến độ học tập (Admin)**: phân loại ghi danh (chưa bắt đầu, đang học, hoàn thành, hết lượt chưa đạt, bỏ dở > 14 ngày, chưa có chứng chỉ, đã thu hồi). Mọi thao tác xử lý sự cố (`grant-attempts`, `lesson`, `reset-progress`, `recalculate`, `revoke`, `restore`, `class`) bắt buộc lý do và ghi `LearningActionLogs`. Lượt kiểm tra cấp thêm lưu ở `QuizAttemptGrants`.
- **Hỗ trợ học tập**: học viên báo sự cố trong trình học (`LearningSupportRequests`), Admin phản hồi.

## 5. Công cụ quản trị

| Chức năng | Thiết kế |
| --- | --- |
| Cài đặt hệ thống | `SystemSettings (Key, Value)` ghi đè `appsettings.json` lúc chạy qua `IOptionsSnapshot`; danh mục khóa cài đặt trong `SettingCatalog` (kiểu, giới hạn, nhóm). Gửi `null` = "Về mặc định" (xóa dòng ghi đè); chuỗi rỗng ở cài đặt chữ = cố ý để trống |
| Nhật ký quản trị | Bộ lọc `AdminAuditFilter` ghi mọi request thay đổi dữ liệu của Admin (cả thao tác lỗi) vào `AdminAuditLogs` kèm tham số (tối đa 2.000 ký tự), mã kết quả, IP; xuất CSV |
| Thông báo hàng loạt | `Announcements` với đối tượng `Everyone`, `Students`, `Instructors`, `CourseStudents`; xem trước số người nhận, gửi kèm email tùy chọn |
| Đăng ký làm giảng viên | `InstructorApplications`; duyệt thì tự cấp vai trò Instructor |
| Báo cáo | Doanh thu, khóa bán chạy, giảng viên nổi bật theo khoảng ngày; tỷ lệ hoàn thành từng bài; xuất CSV |
| Trạng thái hệ thống | Kiểm tra CSDL, SMTP, cổng thanh toán, lưu trữ; danh sách công việc nền với nút "Chạy ngay" (`POST /api/admin/system/jobs/{key}/run`) |
| Thông tin công khai | `GET /api/settings/public`: một nguồn cho hotline, email, địa chỉ, giờ hỗ trợ, kênh Zalo/Fanpage, thông tin bên bán trên biên nhận |

## 6. Đơn vị đào tạo liên kết

Trung tâm đào tạo, trường học, doanh nghiệp đăng ký bán khóa học dưới tên đơn vị.

| Bảng | Cột chính |
| --- | --- |
| `Organizations` | `Name`, `Slug` (duy nhất), `Type` (`TrainingCenter`, `School`, `University`, `Enterprise`, `Other`), `Status` (`Pending`, `Active`, `Rejected`, `Suspended`), `TaxCode`, `RevenueSharePercent`, `OwnerId`, logo, ảnh bìa, liên hệ |
| `OrganizationMembers` | `(OrganizationId, UserId)` duy nhất, `Role` (Owner, Manager, Instructor), chức danh |
| `OrganizationInvitations` | Mời bằng email, có hạn (`ExpiresAt`), chấp nhận, từ chối, thu hồi |
| `Courses.OrganizationId` | Đơn vị phát hành khóa học (giảng viên chọn khi soạn) |

Luồng: người dùng đăng ký tại `/dang-ky-don-vi` → Admin xác minh, duyệt và đặt tỷ lệ chia → Chủ đơn vị mời thành viên → giảng viên gắn khóa vào đơn vị → doanh thu ghi vào sổ của đơn vị (`InstructorEarnings.OrganizationId`) → Chủ đơn vị rút tiền về tài khoản đơn vị (dùng chung bảng `InstructorPayouts`).

| Nhóm | Endpoint |
| --- | --- |
| Công khai | `GET /api/organizations` · `/api/organizations/{slug}` |
| Người dùng | `GET/POST /api/organizations/me` · lời mời `accept`/`decline` · `leave` |
| Quản lý đơn vị (Owner, Manager) | `/api/organizations/{id}/manage` · `profile` · `members` · `invitations` · `courses` (`detach`) · `earnings` · `payouts` |
| Giảng viên | `PUT /api/instructor/courses/{courseId}/organization` |
| Admin | `/api/admin/organizations` · `approve` · `reject` · `suspend` · `reactivate` · `PUT` hồ sơ · `owner` (chuyển quyền Chủ đơn vị) · `share` (tỷ lệ chia) |

## 7. Hình thức khóa học và lớp học

`Courses.DeliveryMode`: `SelfPaced` (tự học), `LiveOnline` (lớp trực tuyến), `Blended` (kết hợp), `InPerson` (học tại địa điểm). Ba hình thức sau đăng ký theo lớp.

| Bảng | Cột chính |
| --- | --- |
| `CourseClasses` | `Name`, `StartDate`, `EndDate`, `RegistrationDeadline`, `Capacity`, `MinStudents`, `RunIfBelowMinimum`, `Platform` (`Zoom`, `GoogleMeet`, `MicrosoftTeams`, `Other`, `InPerson`), `Location`, `Status` (`Open`, `Confirmed`, `Ongoing`, `Completed`, `Cancelled`) |
| `ClassSessions` | `StartsAt`, `DurationMinutes`, `MeetingUrl`, `MeetingId`, `Passcode`, `RecordingUrl`, `IsRequired`, `ReminderSentAt`, `SoonReminderSentAt` |
| `SessionAttendances` | `(SessionId, EnrollmentId)` duy nhất, `JoinedAt`, `MarkedByInstructor` |
| `Enrollments.ClassId`, `CartItems.ClassId`, `OrderItems.ClassId` | Lớp học viên chọn; chỗ đã dùng = ghi danh + đơn `Pending` của lớp |

**`ClassLifecycleJob`** (15 phút/lần): tự xác nhận lớp đủ tối thiểu; đến hạn đăng ký thì mở hoặc hủy lớp và tạo yêu cầu hoàn tiền; nhắc lịch trước `Classes:ReminderHoursBefore` (24 giờ) và "sắp đến giờ học" trước `Classes:SoonReminderMinutes` (60 phút); cảnh báo lớp có nguy cơ không đủ học viên trước `Classes:AtRiskDays` ngày.

**Bảo mật link phòng học**: `MeetingUrl`, `Passcode` chỉ trả về cho học viên của lớp và giảng viên; nút "Vào lớp" mở từ `Classes:JoinOpensMinutesBefore` (15 phút) trước giờ học và tự điểm danh.

| Vai trò | Endpoint |
| --- | --- |
| Công khai | `GET /api/courses/{courseId}/classes` (lớp còn mở, số chỗ còn lại); `GET /api/courses?byClass=true` |
| Học viên | `GET /api/learning/courses/{courseId}/class` (trang Lịch học) · `POST /api/learning/sessions/{id}/join` · `GET …/class/calendar.ics` · `POST …/class/transfer` (chuyển lớp trước khai giảng) |
| Giảng viên | `GET/POST /api/instructor/courses/{courseId}/classes` · `PUT /api/instructor/classes/{id}` · `confirm` · `cancel` · `sessions` · `sessions/generate` (tạo nhiều buổi theo tuần) · `announcements` · `PUT /api/instructor/sessions/{id}/attendance` |
| Admin | `GET /api/admin/classes` · `/api/admin/classes/stats`; xếp/chuyển lớp `POST /api/admin/learning/enrollments/{id}/class` |

## 8. Banner quảng cáo

`AdBanners`: `Title`, `Advertiser`, `Placement`, `ImageUrl`, `AltText`, `LinkUrl`, `StartsAt`, `EndsAt`, `Priority`, `IsActive`, `Impressions`, `Clicks`.

| Vị trí (`Placement`) | Giới hạn | Ghi chú |
| --- | --- | --- |
| `HomeHero` | 3 banner | Sau "Khóa học nổi bật", tự chuyển 7 giây, dừng khi rê chuột hoặc khi bật giảm chuyển động |
| `HomeMiddle` | 1 | Đóng được |
| `CatalogInline` | 1 | Sau 6 khóa đầu, chỉ trang 1 |
| `SideRail` | 2 | Chỉ màn hình từ 1760px, bật tắt bằng `Ads:ShowSideRails` |

Lượt hiển thị được gửi theo lô (`POST /api/ads/impressions`) khi banner hiện ≥ 50% trong 1 giây, mỗi phiên một lần; lượt nhấn qua `/api/ads/{id}/click` rồi chuyển hướng. Liên kết ra ngoài có `rel="sponsored noopener noreferrer"`. Tắt toàn bộ bằng `Ads:Enabled`. Admin quản lý tại `/api/admin/ads` và xem CTR tại `/api/admin/ads/stats`.

## 9. Thời gian thực với SignalR

```
Trình duyệt ──WebSocket /hubs/notifications──> NotificationHub ── nhóm user:{id}, nhóm admins
           ──WebSocket /hubs/support──────────> SupportHub      ── nhóm chat:{id}, nhóm agents
```

| Hub | Xác thực | Sự kiện |
| --- | --- | --- |
| `/hubs/notifications` | Bắt buộc JWT. WebSocket không gửi được header, nên token đi qua query `access_token` (chỉ chấp nhận với đường dẫn `/hubs`) | `notification` (thông báo mới), `pendingChanged` (huy hiệu việc cần xử lý của Admin) |
| `/hubs/support` | Khách không cần đăng nhập (mã phiên `VisitorKey` lưu ở trình duyệt); `JoinAgents` chỉ cho Admin | `message` (tin mới), `typing` (đang nhập), `status` (kết thúc/mở lại), `chatUpdated` (danh sách của tư vấn viên) |

**Đẩy thông báo không cần sửa từng nghiệp vụ**: `AppDbContext.SaveChangesAsync` gom các `Notification` vừa thêm và sau khi lưu thành công thì gọi `INotificationPublisher` (chạy nền, lỗi không làm hỏng giao dịch). Mọi nghiệp vụ cũ (thanh toán, hoàn tiền, lớp học, chứng chỉ…) tự có thông báo realtime.

**Phía client**: popup nhắc kèm nút "Xem", chuông rung và số chưa đọc, số chưa đọc trên tiêu đề tab, thông báo trình duyệt khi ở tab khác (chỉ hỏi quyền khi người dùng bấm "Bật"). Mất kết nối thì tự nối lại; dự phòng hỏi lại mỗi phút (thông báo) và 5 giây (chat).

**Chat tư vấn**: `SupportChats` (`VisitorKey`, `UserId`, tên và liên hệ khách, `PageUrl`, `Status`, số chưa đọc hai phía) và `SupportChatMessages` (`Sender` = Visitor/Agent/System). Lời chào tự động từ `Support:WelcomeMessage`; tắt chat bằng `Support:LiveChatEnabled`. Cụm nút liên hệ dùng `Support:Hotline`, `Support:Zalo`, `Support:FacebookPage`; kênh để trống thì ẩn nút.

| Endpoint | Mô tả |
| --- | --- |
| `POST/GET /api/support-chat` · `/messages` · `/read` · `/close` | Khách mở chat, gửi tin, đánh dấu đã đọc, kết thúc (rate limit chống spam) |
| `GET /api/admin/support-chats[/{id}]` · `/unread-count` · `POST /{id}/messages` · `/close` · `/reopen` | Tư vấn viên |
| `GET /api/admin/pending-counts` | Số việc cần xử lý: khóa chờ duyệt, đăng ký giảng viên, đơn vị, hoàn tiền, rút tiền, hỗ trợ học tập, chat chưa đọc, báo cáo vi phạm |

## 10. Hồ sơ năng lực, kiểm duyệt, trang nội dung

**Hồ sơ năng lực** thêm 7 cột trên `Users`: `ProfileSlug` (duy nhất), `IsProfilePublic`, `Location`, `Skills` (phân tách `;`), `LearningGoals`, `GitHubUrl`, và cặp `ProfileHiddenByAdmin`/`ProfileHiddenReason`. Số liệu (khóa hoàn thành, chứng chỉ, giờ học gồm video và buổi học trực tuyến đã dự, bài kiểm tra đạt), **12 thành tích** và hành trình học tập được tính khi đọc, không lưu thêm bảng.

| Endpoint | Mô tả |
| --- | --- |
| `GET /api/profiles/me` · `GET/PUT /api/profiles/me/settings` · `GET /api/profiles/slug-available` | Chủ hồ sơ |
| `GET /api/profiles/{slug}` | Công khai; 404 khi riêng tư hoặc bị Admin ẩn |

**Báo cáo vi phạm** `ContentReports`: `TargetType` (`LessonQuestion`, `LessonAnswer`, `Message`, `Profile`), `TargetId`, `TargetUserId`, `Reason` (Spam, Offensive, Scam, Privacy, Other — Other bắt buộc mô tả), `Snapshot` (bản sao nội dung lúc báo cáo), `Status` (`Open`, `Resolved`, `Dismissed`). Xử lý "gỡ nội dung" xóa hỏi đáp, thay tin nhắn bằng "[Tin nhắn đã bị gỡ…]" hoặc ẩn hồ sơ.

**Trang nội dung** `SitePages (Slug, Title, ContentHtml)`: Admin sửa Giới thiệu, Điều khoản, Hoàn tiền, Bảo mật; HTML được lọc bằng `ContentSanitizer`; xóa dòng = khôi phục nội dung mặc định trong mã nguồn.

| Endpoint | Vai trò |
| --- | --- |
| `POST /api/reports` | Người dùng đã đăng nhập (chỉ báo cáo nội dung mình xem được) |
| `GET /api/admin/content-reports` · `POST /{id}/resolve` | Admin |
| `GET /api/admin/users/{id}/portfolio` · `PUT /api/admin/users/{id}/profile-visibility` | Admin xem, ẩn/hiện hồ sơ |
| `GET /api/pages/{slug}` · `GET /api/admin/pages` · `PUT/DELETE /api/admin/pages/{slug}` | Công khai / Admin |

## 11. Công việc nền

| Công việc | Chu kỳ | Nhiệm vụ |
| --- | --- | --- |
| `OrderExpiryService` | 5 phút | Đơn `Pending` quá hạn → `Expired`, hoàn điểm thưởng đã trừ; chỗ lớp giữ cho đơn tự được nhả |
| `CartReminderJob` | 1 giờ | Email nhắc giỏ hàng bỏ quên 24 giờ |
| `StudyReminderJob` | 6 giờ | Email nhắc học khi bỏ dở khóa 7 ngày |
| `ClassLifecycleJob` | 15 phút | Mở/hủy lớp, nhắc lịch 24 giờ và 60 phút, cảnh báo lớp nguy cơ |

Admin chạy ngay một công việc tại trang Trạng thái hệ thống. Các công việc chạy trong tiến trình API; khi chạy nhiều bản API cần chuyển sang bộ lập lịch có khóa phân tán (xem [tài liệu 11](11-trien-khai.md)).

## 12. Giao diện mới (hướng A)

Trang chủ thiết kế lại: ô tìm kiếm lớn, dải lĩnh vực, dải "Đối tác đào tạo" (4 đơn vị liên kết), "Khóa học nổi bật", "Lớp sắp khai giảng" (lấy từ `GET /api/home`, mỗi khóa một lớp còn chỗ, hiện "Còn x/y chỗ"), banner quảng cáo. Thẻ khóa học có huy hiệu Bán chạy, Giảm %, hình thức học. Trang chi tiết có khung mua nổi bật, chọn lớp và lịch khai giảng. Bộ lọc "Mọi khóa học theo lớp" (`/khoa-hoc?mode=lop`). Token màu và phông chữ vẫn theo [tài liệu 13](13-design-system.md).

## 13. Tìm kiếm tương đối (02/12/2026)

So khớp `Contains` nguyên chuỗi phân biệt hoa thường và dấu trên SQLite, nên "excel" hay "thuyet trinh" không ra kết quả. Bản 02/12 sửa như sau:

- `SlugHelper.NormalizeSearch`: chữ thường, `đ` → `d`, tách dấu (Unicode NFD) rồi bỏ dấu, ký tự không phải chữ/số thành khoảng trắng. `SearchTerms` tách tối đa 8 từ.
- Cột `Courses.SearchText` (nvarchar(1000), migration `CourseSearchText`) chứa tiêu đề + mô tả ngắn đã chuẩn hóa. `AppDbContext.SaveChangesAsync` tính lại khi khóa học được thêm/sửa; `DbSeeder` điền bù cho khóa học cũ khi khởi động (cả SQLite demo lẫn SQL Server).
- `CatalogService`: mỗi từ phải có trong `SearchText` hoặc tên giảng viên (tên chuẩn hóa trong bộ nhớ, chỉ gồm giảng viên có khóa đã xuất bản). Gợi ý khi gõ dùng cùng cách khớp cho khóa học, giảng viên, danh mục, đơn vị.
- Kiểm thử: `ApiFlowTests` thử `excel`, `EXCEL`, `excel nang cao`, `lap trinh C#`, `Lập trình`, `pham quang` và một từ khóa không khớp.

## 14. Kiểm thử bổ sung

Mỗi nhóm có test tích hợp backend (`RevenueTests`, `GrowthTests`, `LearnerToolsTests`, `LearnerInstructorToolsTests`, `LearningSupportTests`, `AdminToolsTests`, `OrganizationTests`, `ClassTests`, `AdTests`, `SupportChatTests`, `ProfileTests`, `ModerationTests`) và kịch bản E2E tương ứng trong `src/frontend/online-learning-client/e2e/`. Kết quả: **105/105** kịch bản backend, **43/43** kịch bản E2E (36 desktop, 7 điện thoại). Nội dung từng nhóm ở [tài liệu 12](12-bao-cao-kiem-thu.md).
