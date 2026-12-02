# 02 — Kiến trúc hệ thống

## 1. Tổng quan

```mermaid
flowchart LR
  subgraph Client
    B[Trình duyệt<br/>React + TS + Vite]
  end
  subgraph Server[ASP.NET Core 10 Web API]
    API[OnlineLearning.API<br/>Controllers, Middleware, Auth]
    APP[OnlineLearning.Application<br/>Services, DTO, Validators, Interfaces]
    DOM[OnlineLearning.Domain<br/>Entities, Enums, Rules]
    INF[OnlineLearning.Infrastructure<br/>EF Core, Identity, VNPay, MoMo,<br/>Cloudinary, QuestPDF, Email]
  end
  DB[(SQL Server)]
  CLD[(Cloudinary)]
  PAY[[VNPay / MoMo Sandbox]]
  SMTP[[SMTP]]
  HUB[SignalR Hubs<br/>/hubs/notifications, /hubs/support]
  JOB[Công việc nền<br/>đơn hết hạn, nhắc giỏ, nhắc học, lớp học]

  B -- HTTPS JSON + JWT --> API
  B <-- WebSocket --> HUB
  HUB --> APP
  JOB --> INF
  API --> APP --> DOM
  API --> INF
  INF --> APP
  INF --> DB
  INF --> CLD
  INF <--> PAY
  INF --> SMTP
```

## 2. Clean Architecture — quy tắc phụ thuộc

| Project | Phụ thuộc | Chứa |
| --- | --- | --- |
| `OnlineLearning.Domain` | (không, trừ `Microsoft.Extensions.Identity.Stores` cho `IdentityUser<Guid>`) | Entity, Enum, hằng số vai trò, quy tắc thuần |
| `OnlineLearning.Application` | Domain | Interface (`IAppDbContext`, `IPaymentGateway`, `IFileStorage`, `ICertificateGenerator`, `IEmailSender`, `ICurrentUser`), DTO, service nghiệp vụ, FluentValidation, `Result<T>` |
| `OnlineLearning.Infrastructure` | Application, Domain | `AppDbContext`, cấu hình Fluent API, Migrations, seed, Identity, JWT, VNPay/MoMo, Cloudinary, QuestPDF, SMTP |
| `OnlineLearning.API` | Application, Infrastructure | Controllers, middleware lỗi, CORS, rate limiting, Swagger, `Program.cs` |

Lõi nghiệp vụ (Domain + Application) không biết đến SQL Server, VNPay hay Cloudinary → đổi nhà cung cấp chỉ sửa Infrastructure.

## 3. Cấu trúc thư mục

```
(thư mục gốc repository)
├── setup/database/schema.sql     Script SQL Server tham chiếu (tương đương migration)
├── thesis/html/                  Tài liệu phân tích, thiết kế, hướng dẫn (các tệp 01–14 này)
├── docker/                       docker-compose.yml, .env.example
└── src/
    ├── backend/
    │   ├── OnlineLearning.sln
    │   └── src/
    │       ├── OnlineLearning.Domain/
    │       │   ├── Common/           BaseEntity, AuditableEntity
    │       │   ├── Constants/        Roles
    │       │   ├── Entities/         62 entity nghiệp vụ (+ Identity)
    │       │   └── Enums/
    │       ├── OnlineLearning.Application/
    │       │   ├── Common/           Result, PagedResult, interfaces
    │       │   ├── Features/         Auth, Courses, Orders, Learning, Quizzes, Certificates, Admin, Revenue,
    │       │   │                     Growth, Organizations, Classes, Ads, SupportChat, Profiles, Moderation…
    │       │   └── DependencyInjection.cs
    │       ├── OnlineLearning.Infrastructure/
    │       │   ├── Persistence/      AppDbContext, Configurations/, Migrations/ (18), Seed/
    │       │   ├── BackgroundJobs/   OrderExpiry, CartReminder, StudyReminder, ClassLifecycle
    │       │   ├── Identity/         JwtTokenService
    │       │   ├── Payments/         VnPayGateway, MoMoGateway
    │       │   ├── Storage/          CloudinaryStorage
    │       │   ├── Certificates/     QuestPdfCertificateGenerator
    │       │   └── DependencyInjection.cs
    │       └── OnlineLearning.API/
    │           ├── Controllers/      23 controller, 302 endpoint
    │           ├── Common/           SupportHub, NotificationHub, AdminAuditFilter…
    │           ├── Middleware/
    │           ├── Program.cs
    │           └── appsettings.json
    └── frontend/
        └── online-learning-client/
            └── src/
                ├── assets/  components/  contexts/  hooks/
                ├── layouts/ pages/       services/  types/
                └── main.tsx, App.tsx, index.css
```

## 4. Bảo mật — quyết định kiến trúc

| Mối nguy | Giải pháp |
| --- | --- |
| Lộ mật khẩu | ASP.NET Core Identity (PBKDF2 + salt), khóa tài khoản sau 5 lần sai |
| Đánh cắp token | Access token 15 phút trong bộ nhớ (không localStorage); refresh token HttpOnly + Secure + SameSite=Strict cookie, lưu **hash** trong DB, rotation + phát hiện tái sử dụng |
| Leo thang quyền | `[Authorize(Roles=…)]` + kiểm tra sở hữu tài nguyên trong service (Instructor chỉ sửa khóa của mình) |
| Sửa giá phía client | Backend tính lại giá từ DB; request chỉ chứa `courseIds` |
| Giả mạo callback | Xác thực HMAC-SHA512 (VNPay) / HMAC-SHA256 (MoMo), so khớp số tiền, chỉ IPN mới cấp quyền |
| Callback lặp | Unique index `(Provider, ProviderTransactionId)` + kiểm tra trạng thái trong transaction `Serializable`/rowversion |
| Truy cập video trả phí | Cloudinary `type=authenticated`, API cấp signed URL hết hạn sau 1 giờ khi có Enrollment |
| SQL Injection | Chỉ dùng EF Core LINQ (tham số hóa) |
| XSS | React escape mặc định; HTML bài viết lọc bằng DOMPurify; header CSP |
| Lộ bí mật | `appsettings.json` không chứa khóa thật; dùng User Secrets (dev) và biến môi trường (prod) |
| Brute force | `AddRateLimiter` cho `/auth/*`, `/payments/*`, chat tư vấn và báo cáo vi phạm |
| Token qua WebSocket | SignalR không gửi được header: chỉ nhận `access_token` trên query với đường dẫn `/hubs`; hub thông báo bắt buộc đăng nhập, nhóm tư vấn viên chỉ cho Admin |
| Lộ link phòng học | `MeetingUrl`, mã phòng, mật khẩu chỉ trả cho học viên của lớp và giảng viên; nút "Vào lớp" mở 15 phút trước giờ học |
| Thao tác quản trị | `AdminAuditFilter` ghi mọi request thay đổi dữ liệu của Admin (người thực hiện, đường dẫn, tham số tối đa 2.000 ký tự, kết quả, IP), xuất CSV |
| Nội dung người dùng | Báo cáo vi phạm, Admin gỡ nội dung hoặc ẩn hồ sơ; HTML trang nội dung lọc bằng `ContentSanitizer` |
| Quảng cáo | Liên kết `rel="sponsored noopener noreferrer"`, nhãn "Quảng cáo", không đặt ở trang học, thanh toán |

## 5. Quy ước API

- Tiền tố `/api`, REST, JSON camelCase, phiên bản qua route khi cần (`/api/v1`).
- Phản hồi lỗi chuẩn `ProblemDetails` (RFC 7807) + danh sách lỗi validation.
- Phân trang: `?page=1&pageSize=12` → `{ items, page, pageSize, totalCount, totalPages }`.
- Thời gian lưu UTC (`datetime2`), Frontend hiển thị múi giờ `Asia/Ho_Chi_Minh`.

## 6. Frontend

| Thư mục | Vai trò |
| --- | --- |
| `services/` | Axios instance + interceptor tự refresh token, mỗi module 1 file (`courseService.ts`…) |
| `contexts/` | `AuthContext` (user, roles, accessToken), `CartContext` |
| `hooks/` | `useAuth`, `useDebounce`, `usePagination`… |
| `layouts/` | `MainLayout`, `LearningLayout`, `DashboardLayout` (Student/Instructor/Admin) |
| `pages/` | Theo route, tiếng Việt slug: `/khoa-hoc/:slug`, `/gio-hang`, `/hoc/:courseId/:lessonId`… |
| `components/` | UI dùng chung: `CourseCard`, `Button`, `EmptyState`, `Skeleton`, `ProtectedRoute` |
| `types/` | Kiểu TS khớp DTO Backend |

Biểu đồ dashboard: Recharts. Thông báo: Sonner. HTML sanitize: DOMPurify. Realtime: `@microsoft/signalr` (tự kết nối lại).

## 7. Thời gian thực và công việc nền (phiên bản 30/11/2026)

- **SignalR**: `/hubs/notifications` đẩy mọi thông báo ngay khi lưu (DbContext gọi `INotificationPublisher` sau `SaveChanges`) và số việc cần xử lý của Admin; `/hubs/support` cho chat tư vấn giữa khách và tư vấn viên. Reverse proxy phải chuyển tiếp WebSocket cho `/hubs/` (xem [tài liệu 11](11-trien-khai.md)).
- **Công việc nền** (`BackgroundService` + `PeriodicTimer`): `OrderExpiryService` 5 phút, `CartReminderJob` 1 giờ, `StudyReminderJob` 6 giờ, `ClassLifecycleJob` 15 phút. Admin chạy ngay từ trang Trạng thái hệ thống.
- **Cài đặt lúc chạy**: bảng `SystemSettings` ghi đè `appsettings.json` qua `IOptionsSnapshot`, có hiệu lực ngay không cần khởi động lại.

Chi tiết: [tài liệu 15](15-chuc-nang-mo-rong.md).
