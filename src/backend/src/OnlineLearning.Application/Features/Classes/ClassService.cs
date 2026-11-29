using System.Text.Encodings.Web;
using System.Text.Unicode;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using OnlineLearning.Application.Common.Interfaces;
using OnlineLearning.Application.Common.Models;
using OnlineLearning.Application.Common.Options;
using OnlineLearning.Application.Features.Learning;
using OnlineLearning.Application.Features.Notifications;
using OnlineLearning.Domain.Constants;
using OnlineLearning.Domain.Entities;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Application.Features.Classes;

public sealed class AdminClassQuery : PagedQuery
{
    public ClassStatus? Status { get; set; }
    public string? Keyword { get; set; }
    public CourseDeliveryMode? Mode { get; set; }
    /// <summary>Chỉ lớp đang tuyển sinh sắp hết hạn đăng ký mà chưa đủ số tối thiểu.</summary>
    public bool AtRisk { get; set; }
}

public sealed record AdminClassStatsDto(int Open, int Confirmed, int Ongoing, int Completed, int Cancelled, int AtRisk, int SessionsNext7Days,
    int StudentsInActiveClasses, int AtRiskDays, int MinAttendancePercent);

public interface IClassService
{
    // ----- Công khai và mua hàng -----
    Task<IReadOnlyList<ClassSummaryDto>> ListForCourseAsync(Guid courseId, CancellationToken ct = default);
    /// <summary>Lớp sắp khai giảng còn nhận đăng ký và còn chỗ (khóa đã xuất bản), mỗi khóa lấy lớp gần nhất.</summary>
    Task<IReadOnlyList<ClassSummaryDto>> ListUpcomingAsync(int take, CancellationToken ct = default);
    /// <summary>Kiểm tra lựa chọn lớp khi thêm giỏ/đặt hàng: khóa theo lớp bắt buộc chọn lớp còn nhận đăng ký và còn chỗ.</summary>
    Task<Error?> ValidateSelectionAsync(IReadOnlyCollection<(Course Course, Guid? ClassId)> lines, CancellationToken ct = default);
    /// <summary>Sau khi ghi danh: lớp đủ số tối thiểu thì tự xác nhận mở lớp.</summary>
    Task AfterEnrollAsync(Guid classId, CancellationToken ct = default);

    // ----- Học viên -----
    Task<Result<MyClassDto>> GetMyClassAsync(Guid userId, Guid courseId, CancellationToken ct = default);
    Task<Result<JoinSessionDto>> JoinAsync(Guid userId, Guid sessionId, CancellationToken ct = default);
    Task<Result> TransferAsync(Guid userId, Guid courseId, Guid targetClassId, CancellationToken ct = default);
    /// <summary>Lịch các buổi học của lớp dạng iCalendar (.ics) để học viên thêm vào lịch cá nhân.</summary>
    Task<Result<string>> CalendarAsync(Guid userId, Guid courseId, CancellationToken ct = default);

    // ----- Giảng viên (chủ khóa học hoặc Admin) -----
    Task<Result<IReadOnlyList<InstructorClassDto>>> ListManagedAsync(Guid courseId, CancellationToken ct = default);
    Task<Result<InstructorClassDto>> CreateClassAsync(Guid courseId, SaveClassRequest request, CancellationToken ct = default);
    Task<Result<InstructorClassDto>> UpdateClassAsync(Guid classId, SaveClassRequest request, CancellationToken ct = default);
    Task<Result> ConfirmClassAsync(Guid classId, CancellationToken ct = default);
    Task<Result> CancelClassAsync(Guid classId, string reason, CancellationToken ct = default);
    Task<Result<InstructorSessionDto>> AddSessionAsync(Guid classId, SaveSessionRequest request, CancellationToken ct = default);
    Task<Result<int>> GenerateSessionsAsync(Guid classId, GenerateSessionsRequest request, CancellationToken ct = default);
    Task<Result<InstructorSessionDto>> UpdateSessionAsync(Guid sessionId, SaveSessionRequest request, CancellationToken ct = default);
    Task<Result> DeleteSessionAsync(Guid sessionId, CancellationToken ct = default);
    Task<Result> SetAttendanceAsync(Guid sessionId, AttendanceRequest request, CancellationToken ct = default);
    /// <summary>Giảng viên/Admin gửi thông báo cho toàn bộ học viên của lớp (thông báo trong hệ thống, tùy chọn email).</summary>
    Task<Result<int>> AnnounceAsync(Guid classId, AnnounceClassRequest request, CancellationToken ct = default);

    // ----- Admin và công việc nền -----
    Task<PagedResult<AdminClassDto>> ListAdminAsync(AdminClassQuery query, CancellationToken ct = default);
    Task<AdminClassStatsDto> GetAdminStatsAsync(CancellationToken ct = default);
    /// <summary>Chạy định kỳ: đến hạn đăng ký thì mở hoặc hủy lớp, chuyển trạng thái đang học/kết thúc, nhắc lịch học trước 24 giờ.</summary>
    Task<string> ProcessLifecycleAsync(CancellationToken ct = default);
}

public sealed class ClassService(
    IAppDbContext db,
    ICurrentUser currentUser,
    IDateTimeProvider clock,
    INotificationService notifications,
    ILearningService learning,
    IEmailSender email,
    IOptions<AppOptions> app,
    IOptionsSnapshot<ClassOptions> options,
    ILogger<ClassService> logger) : IClassService
{
    private ClassOptions O => options.Value;
    private static readonly HtmlEncoder Html = HtmlEncoder.Create(UnicodeRanges.All);
    private static readonly Error NotFoundClass = Error.NotFound("Không tìm thấy lớp học.");
    private static readonly Error NotFoundSession = Error.NotFound("Không tìm thấy buổi học.");

    // =====================================================================
    // Chỗ ngồi và tóm tắt lớp
    // =====================================================================

    /// <summary>Số chỗ đã dùng: học viên đã ghi danh + đơn đang chờ thanh toán còn hạn (giữ chỗ).</summary>
    private async Task<Dictionary<Guid, int>> SeatsTakenAsync(IReadOnlyCollection<Guid> classIds, CancellationToken ct)
    {
        if (classIds.Count == 0) return [];
        var now = clock.UtcNow;
        var enrolled = await db.Enrollments.AsNoTracking()
            .Where(e => e.ClassId != null && classIds.Contains(e.ClassId.Value) && e.Status != EnrollmentStatus.Revoked)
            .GroupBy(e => e.ClassId!.Value).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);
        var holding = await db.OrderItems.AsNoTracking()
            .Where(i => i.ClassId != null && classIds.Contains(i.ClassId.Value)
                && ((i.Order.Status == OrderStatus.Pending && i.Order.ExpiresAt > now)
                    // Quà tặng đã thanh toán nhưng người nhận chưa nhận: vẫn giữ chỗ
                    || (i.Order.Status == OrderStatus.Paid && i.Order.IsGift && i.Order.Gift != null && i.Order.Gift.Status != GiftStatus.Redeemed)))
            .GroupBy(i => i.ClassId!.Value).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);
        return classIds.ToDictionary(id => id,
            id => (enrolled.FirstOrDefault(x => x.Key == id)?.Count ?? 0) + (holding.FirstOrDefault(x => x.Key == id)?.Count ?? 0));
    }

    private bool IsRegistrationOpen(CourseClass c, int taken) =>
        c.Status is ClassStatus.Open or ClassStatus.Confirmed && c.RegistrationDeadline > clock.UtcNow && taken < c.Capacity;

    private ClassSummaryDto ToSummary(CourseClass c, int taken, int sessions) => new(c.Id, c.CourseId, c.Name, c.ScheduleNote, c.StartDate, c.EndDate,
        c.RegistrationDeadline, c.Capacity, c.MinStudents, taken, Math.Max(0, c.Capacity - taken), c.Platform, c.Location, c.Status, sessions,
        IsRegistrationOpen(c, taken), c.RunIfBelowMinimum);

    private async Task<List<ClassSummaryDto>> SummariesAsync(IQueryable<CourseClass> query, CancellationToken ct)
    {
        var classes = await query.AsNoTracking().OrderBy(c => c.StartDate)
            .Select(c => new { Class = c, Sessions = c.Sessions.Count }).ToListAsync(ct);
        var taken = await SeatsTakenAsync(classes.Select(c => c.Class.Id).ToList(), ct);
        return classes.Select(c => ToSummary(c.Class, taken[c.Class.Id], c.Sessions)).ToList();
    }

    public async Task<IReadOnlyList<ClassSummaryDto>> ListForCourseAsync(Guid courseId, CancellationToken ct = default)
    {
        var now = clock.UtcNow;
        // Lớp chưa kết thúc và chưa hủy
        return await SummariesAsync(db.CourseClasses.Where(c => c.CourseId == courseId && c.Status != ClassStatus.Cancelled
            && c.Status != ClassStatus.Completed && c.EndDate >= now), ct);
    }

    public async Task<IReadOnlyList<ClassSummaryDto>> ListUpcomingAsync(int take, CancellationToken ct = default)
    {
        var now = clock.UtcNow;
        var candidates = await SummariesAsync(db.CourseClasses.Where(c => (c.Status == ClassStatus.Open || c.Status == ClassStatus.Confirmed)
            && c.RegistrationDeadline > now && c.Course.Status == CourseStatus.Published && !c.Course.IsDeleted
            && c.Course.DeliveryMode != CourseDeliveryMode.SelfPaced), ct);
        return candidates.Where(c => c.IsRegistrationOpen).GroupBy(c => c.CourseId).Select(g => g.First())
            .OrderBy(c => c.StartDate).Take(take).ToList();
    }

    public async Task<Error?> ValidateSelectionAsync(IReadOnlyCollection<(Course Course, Guid? ClassId)> lines, CancellationToken ct = default)
    {
        var needed = lines.Where(l => l.Course.DeliveryMode != CourseDeliveryMode.SelfPaced).ToList();
        if (needed.Count == 0) return null;
        if (needed.FirstOrDefault(l => l.ClassId is null) is { Course: { } missing })
            return Error.Validation($"Hãy chọn lớp học cho khóa \"{missing.Title}\".");
        var ids = needed.Select(l => l.ClassId!.Value).ToList();
        var classes = await db.CourseClasses.AsNoTracking().Where(c => ids.Contains(c.Id)).ToDictionaryAsync(c => c.Id, ct);
        var taken = await SeatsTakenAsync(ids, ct);
        foreach (var (course, classId) in needed)
        {
            if (!classes.TryGetValue(classId!.Value, out var c) || c.CourseId != course.Id)
                return Error.Validation($"Lớp đã chọn không thuộc khóa \"{course.Title}\".");
            if (c.Status is ClassStatus.Cancelled or ClassStatus.Completed or ClassStatus.Ongoing || c.RegistrationDeadline <= clock.UtcNow)
                return Error.Conflict($"Lớp \"{c.Name}\" đã hết hạn đăng ký. Hãy chọn lớp khác.");
            if (taken[c.Id] >= c.Capacity)
                return Error.Conflict($"Lớp \"{c.Name}\" đã đủ {c.Capacity} học viên. Hãy chọn lớp khác.");
        }
        return null;
    }

    public async Task AfterEnrollAsync(Guid classId, CancellationToken ct = default)
    {
        var c = await db.CourseClasses.Include(x => x.Course).FirstOrDefaultAsync(x => x.Id == classId, ct);
        if (c is null || c.Status != ClassStatus.Open) return;
        var enrolled = await db.Enrollments.CountAsync(e => e.ClassId == classId && e.Status != EnrollmentStatus.Revoked, ct);
        if (enrolled < c.MinStudents) return;
        await ConfirmInternalAsync(c, $"Lớp đã đủ {c.MinStudents} học viên tối thiểu.", ct);
        await db.SaveChangesAsync(ct);
    }

    private async Task ConfirmInternalAsync(CourseClass c, string why, CancellationToken ct)
    {
        c.Status = ClassStatus.Confirmed;
        c.ConfirmedAt = clock.UtcNow;
        var students = await db.Enrollments.Where(e => e.ClassId == c.Id && e.Status != EnrollmentStatus.Revoked).Select(e => e.UserId).ToListAsync(ct);
        var when = c.StartDate.AddHours(7).ToString("dd/MM/yyyy");
        foreach (var uid in students)
            notifications.Add(uid, "Lớp học đã được xác nhận mở", $"{c.Course.Title} – {c.Name} khai giảng ngày {when}. {why}",
                NotificationType.Course, $"/hoc/{c.Course.Slug}/lich-hoc");
        notifications.Add(c.Course.InstructorId, "Lớp học được xác nhận mở", $"{c.Name} ({c.Course.Title}) đủ điều kiện mở lớp: {why}",
            NotificationType.Course, $"/giang-day/khoa-hoc/{c.CourseId}?tab=lop-hoc");
    }

    // =====================================================================
    // Học viên
    // =====================================================================
    private string SessionState(ClassSession s, DateTime now) =>
        now < s.StartsAt.AddMinutes(-O.JoinOpensMinutesBefore) ? "upcoming"
        : now <= s.StartsAt.AddMinutes(s.DurationMinutes + O.JoinClosesMinutesAfter) ? "live"
        : "ended";

    public async Task<Result<MyClassDto>> GetMyClassAsync(Guid userId, Guid courseId, CancellationToken ct = default)
    {
        var enrollment = await db.Enrollments.AsNoTracking().FirstOrDefaultAsync(e => e.UserId == userId && e.CourseId == courseId && e.Status != EnrollmentStatus.Revoked, ct);
        if (enrollment is null) return Error.Forbidden("Bạn chưa đăng ký khóa học này.");
        if (enrollment.ClassId is not { } classId) return Error.NotFound("Bạn chưa được xếp lớp. Hãy chọn một lớp còn chỗ.");

        var c = await db.CourseClasses.AsNoTracking().Include(x => x.Sessions).ThenInclude(s => s.Attendances).FirstAsync(x => x.Id == classId, ct);
        var now = clock.UtcNow;
        var taken = (await SeatsTakenAsync([classId], ct))[classId];
        var sessions = c.Sessions.OrderBy(s => s.StartsAt).Select(s =>
        {
            var state = SessionState(s, now);
            var attended = s.Attendances.Any(a => a.EnrollmentId == enrollment.Id);
            var showLink = c.Status != ClassStatus.Cancelled && c.Platform != MeetingPlatform.InPerson && state != "ended";
            return new LearnerSessionDto(s.Id, s.Title, s.Description, s.StartsAt, s.DurationMinutes, s.IsRequired, state,
                state == "live" && c.Status != ClassStatus.Cancelled, attended, s.RecordingUrl,
                showLink ? s.MeetingUrl : null, showLink ? s.MeetingId : null, showLink ? s.Passcode : null);
        }).ToList();
        var required = sessions.Count(s => s.IsRequired);
        var attendedRequired = sessions.Count(s => s.IsRequired && s.Attended);
        var canTransfer = c.Status is ClassStatus.Open or ClassStatus.Confirmed or ClassStatus.Cancelled && c.StartDate > now;
        var transferOptions = canTransfer
            ? (await ListForCourseAsync(courseId, ct)).Where(x => x.Id != classId && x.IsRegistrationOpen).ToList()
            : [];
        var order = enrollment.OrderId is { } oid
            ? await db.Orders.AsNoTracking().Where(o => o.Id == oid).Select(o => new { o.OrderCode, Paid = o.Items.Where(i => i.CourseId == courseId).Sum(i => i.FinalPrice), o.PaidAt }).FirstOrDefaultAsync(ct)
            : null;
        var slug = await db.Courses.Where(x => x.Id == courseId).Select(x => x.Slug).FirstAsync(ct);
        var link = $"/hoc/{slug}/lich-hoc";
        var notices = await db.Notifications.AsNoTracking().Where(n => n.UserId == userId && n.Link == link)
            .OrderByDescending(n => n.CreatedAt).Take(15).Select(n => new ClassNoticeDto(n.Title, n.Message, n.CreatedAt)).ToListAsync(ct);
        return new MyClassDto(ToSummary(c, taken, c.Sessions.Count), sessions, attendedRequired, required,
            ClassRules.RequiredAttendance(required, O.MinAttendancePercent), transferOptions, canTransfer,
            new ClassEnrollmentInfoDto(enrollment.EnrolledAt, enrollment.OrderId, order?.OrderCode, order?.Paid, order?.PaidAt, enrollment.OrderId is null ? "Admin cấp quyền" : "Đơn hàng"),
            notices, new ClassReminderSettingsDto(O.ReminderHoursBefore, O.SoonReminderMinutes, O.JoinOpensMinutesBefore, O.MinAttendancePercent));
    }

    public async Task<Result<JoinSessionDto>> JoinAsync(Guid userId, Guid sessionId, CancellationToken ct = default)
    {
        var s = await db.ClassSessions.Include(x => x.Class).FirstOrDefaultAsync(x => x.Id == sessionId, ct);
        if (s is null) return NotFoundSession;
        var enrollment = await db.Enrollments.FirstOrDefaultAsync(e => e.UserId == userId && e.ClassId == s.ClassId && e.Status != EnrollmentStatus.Revoked, ct);
        if (enrollment is null) return Error.Forbidden("Chỉ học viên của lớp mới vào được buổi học này.");
        if (s.Class.Status == ClassStatus.Cancelled) return Error.Conflict("Lớp học đã bị hủy.");
        var state = SessionState(s, clock.UtcNow);
        if (state == "upcoming")
            return Error.Conflict($"Phòng học mở {O.JoinOpensMinutesBefore} phút trước giờ học ({s.StartsAt.AddHours(7):HH:mm dd/MM/yyyy}).");
        if (state == "ended") return Error.Conflict(s.RecordingUrl is null ? "Buổi học đã kết thúc." : "Buổi học đã kết thúc. Bạn có thể xem bản ghi.");
        if (s.Class.Platform != MeetingPlatform.InPerson && string.IsNullOrWhiteSpace(s.MeetingUrl))
            return Error.Conflict("Giảng viên chưa cập nhật link phòng học. Vui lòng thử lại sau ít phút.");

        if (s.Class.Platform != MeetingPlatform.InPerson && !await db.SessionAttendances.AnyAsync(a => a.SessionId == s.Id && a.EnrollmentId == enrollment.Id, ct))
        {
            db.SessionAttendances.Add(new SessionAttendance { SessionId = s.Id, EnrollmentId = enrollment.Id, JoinedAt = clock.UtcNow });
            enrollment.LastAccessedAt = clock.UtcNow;
            await db.SaveChangesAsync(ct);
            await learning.RecalculateAsync(enrollment.Id, ct);
        }
        return new JoinSessionDto(s.Class.Platform, s.MeetingUrl, s.MeetingId, s.Passcode, s.Class.Location);
    }

    public async Task<Result> TransferAsync(Guid userId, Guid courseId, Guid targetClassId, CancellationToken ct = default)
    {
        var enrollment = await db.Enrollments.Include(e => e.Class).Include(e => e.Course)
            .FirstOrDefaultAsync(e => e.UserId == userId && e.CourseId == courseId && e.Status != EnrollmentStatus.Revoked, ct);
        if (enrollment is null) return Result.Failure(Error.Forbidden("Bạn chưa đăng ký khóa học này."));
        if (enrollment.ClassId == targetClassId) return Result.Failure(Error.Conflict("Bạn đang ở lớp này."));
        var now = clock.UtcNow;
        if (enrollment.Class is { } current && !(current.Status is ClassStatus.Open or ClassStatus.Confirmed or ClassStatus.Cancelled && current.StartDate > now))
            return Result.Failure(Error.Conflict("Lớp hiện tại đã khai giảng, không chuyển lớp được nữa. Liên hệ giảng viên nếu cần hỗ trợ."));
        var error = await ValidateSelectionAsync([(enrollment.Course, targetClassId)], ct);
        if (error is not null) return Result.Failure(error);

        var fromCancelled = enrollment.Class?.Status == ClassStatus.Cancelled;
        enrollment.ClassId = targetClassId;
        // Chuyển khỏi lớp bị hủy: yêu cầu hoàn tiền tự tạo trước đó không còn cần
        if (fromCancelled && enrollment.OrderId is { } orderId)
        {
            var pending = await db.RefundRequests.Where(r => r.OrderId == orderId && r.Status == RefundRequestStatus.Pending).ToListAsync(ct);
            foreach (var r in pending)
            {
                r.Status = RefundRequestStatus.Rejected;
                r.AdminNote = "Học viên đã chuyển sang lớp khác thay cho hoàn tiền.";
                r.ProcessedAt = now;
            }
        }
        await db.SaveChangesAsync(ct);
        await AfterEnrollAsync(targetClassId, ct);
        return Result.Success();
    }

    public async Task<Result<string>> CalendarAsync(Guid userId, Guid courseId, CancellationToken ct = default)
    {
        var enrollment = await db.Enrollments.AsNoTracking().FirstOrDefaultAsync(e => e.UserId == userId && e.CourseId == courseId && e.Status != EnrollmentStatus.Revoked, ct);
        if (enrollment?.ClassId is not { } classId) return Error.NotFound("Bạn chưa được xếp lớp.");
        var c = await db.CourseClasses.AsNoTracking().Include(x => x.Course).Include(x => x.Sessions).FirstAsync(x => x.Id == classId, ct);
        static string Esc(string? v) => (v ?? "").Replace("\\", "\\\\").Replace(";", "\\;").Replace(",", "\\,").Replace("\r", "").Replace("\n", "\\n");
        static string T(DateTime utc) => utc.ToUniversalTime().ToString("yyyyMMdd'T'HHmmss'Z'");
        var client = app.Value.ClientUrl.TrimEnd('/');
        var sb = new System.Text.StringBuilder();
        sb.Append("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//EduViet//Lich hoc//VI\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\n");
        sb.Append($"X-WR-CALNAME:{Esc(c.Course.Title)} - {Esc(c.Name)}\r\n");
        foreach (var s in c.Sessions.OrderBy(x => x.StartsAt))
        {
            var where = c.Platform == MeetingPlatform.InPerson ? c.Location : s.MeetingUrl ?? ClassRules.PlatformText(c.Platform);
            var desc = $"{c.Course.Title} - {c.Name}. Vào lớp và điểm danh tại {client}/hoc/{c.Course.Slug}/lich-hoc"
                + (s.MeetingId is null ? "" : $". Mã phòng: {s.MeetingId}") + (s.Passcode is null ? "" : $". Mật khẩu: {s.Passcode}");
            sb.Append("BEGIN:VEVENT\r\n")
              .Append($"UID:{s.Id}@eduviet\r\nDTSTAMP:{T(clock.UtcNow)}\r\nDTSTART:{T(s.StartsAt)}\r\nDTEND:{T(s.StartsAt.AddMinutes(s.DurationMinutes))}\r\n")
              .Append($"SUMMARY:{Esc(s.Title)} - {Esc(c.Course.Title)}\r\nLOCATION:{Esc(where)}\r\nDESCRIPTION:{Esc(desc)}\r\n")
              .Append(c.Status == ClassStatus.Cancelled ? "STATUS:CANCELLED\r\n" : "STATUS:CONFIRMED\r\n")
              .Append("BEGIN:VALARM\r\nTRIGGER:-PT30M\r\nACTION:DISPLAY\r\nDESCRIPTION:Sắp đến giờ học\r\nEND:VALARM\r\n")
              .Append("END:VEVENT\r\n");
        }
        sb.Append("END:VCALENDAR\r\n");
        return sb.ToString();
    }

    // =====================================================================
    // Giảng viên
    // =====================================================================
    private bool CanManage(Course c) => currentUser.IsInRole(Roles.Admin) || c.InstructorId == currentUser.UserId;

    private async Task<(CourseClass? Class, Error? Error)> ManagedClassAsync(Guid classId, CancellationToken ct)
    {
        var c = await db.CourseClasses.Include(x => x.Course).FirstOrDefaultAsync(x => x.Id == classId, ct);
        if (c is null || !CanManage(c.Course)) return (null, NotFoundClass);
        return (c, null);
    }

    private async Task<InstructorClassDto> ToInstructorDtoAsync(Guid classId, CancellationToken ct)
    {
        var c = await db.CourseClasses.AsNoTracking().Include(x => x.Sessions).ThenInclude(s => s.Attendances).FirstAsync(x => x.Id == classId, ct);
        var taken = (await SeatsTakenAsync([classId], ct))[classId];
        var requiredIds = c.Sessions.Where(s => s.IsRequired).Select(s => s.Id).ToHashSet();
        var students = await db.Enrollments.AsNoTracking().Where(e => e.ClassId == classId && e.Status != EnrollmentStatus.Revoked)
            .OrderBy(e => e.User.FullName)
            .Select(e => new { e.Id, e.UserId, e.User.FullName, Email = e.User.Email ?? "", e.User.AvatarUrl, e.EnrolledAt }).ToListAsync(ct);
        var attendance = c.Sessions.SelectMany(s => s.Attendances.Select(a => new { a.EnrollmentId, a.SessionId })).ToList();
        return new InstructorClassDto(ToSummary(c, taken, c.Sessions.Count), c.ConfirmedAt, c.CancelledAt, c.CancelReason,
            c.Sessions.OrderBy(s => s.StartsAt).Select(s => new InstructorSessionDto(s.Id, s.Title, s.Description, s.StartsAt, s.DurationMinutes,
                s.MeetingUrl, s.MeetingId, s.Passcode, s.RecordingUrl, s.IsRequired, s.Attendances.Count, s.ReminderSentAt != null)).ToList(),
            students.Select(st =>
            {
                var mine = attendance.Where(a => a.EnrollmentId == st.Id).Select(a => a.SessionId).ToList();
                return new ClassStudentDto(st.Id, st.UserId, st.FullName, st.Email, st.AvatarUrl, st.EnrolledAt, mine.Count(requiredIds.Contains), mine);
            }).ToList());
    }

    public async Task<Result<IReadOnlyList<InstructorClassDto>>> ListManagedAsync(Guid courseId, CancellationToken ct = default)
    {
        var course = await db.Courses.AsNoTracking().FirstOrDefaultAsync(c => c.Id == courseId && !c.IsDeleted, ct);
        if (course is null || !CanManage(course)) return Error.NotFound("Không tìm thấy khóa học.");
        var ids = await db.CourseClasses.Where(c => c.CourseId == courseId).OrderByDescending(c => c.StartDate).Select(c => c.Id).ToListAsync(ct);
        var list = new List<InstructorClassDto>();
        foreach (var id in ids) list.Add(await ToInstructorDtoAsync(id, ct));
        return list;
    }

    private static void Apply(CourseClass c, SaveClassRequest r)
    {
        c.Name = r.Name.Trim();
        c.ScheduleNote = string.IsNullOrWhiteSpace(r.ScheduleNote) ? null : r.ScheduleNote.Trim();
        c.StartDate = r.StartDate;
        c.EndDate = r.EndDate;
        c.RegistrationDeadline = r.RegistrationDeadline;
        c.Capacity = r.Capacity;
        c.MinStudents = r.MinStudents;
        c.RunIfBelowMinimum = r.RunIfBelowMinimum;
        c.Platform = r.Platform;
        c.Location = string.IsNullOrWhiteSpace(r.Location) ? null : r.Location.Trim();
    }

    public async Task<Result<InstructorClassDto>> CreateClassAsync(Guid courseId, SaveClassRequest r, CancellationToken ct = default)
    {
        var course = await db.Courses.FirstOrDefaultAsync(c => c.Id == courseId && !c.IsDeleted, ct);
        if (course is null || !CanManage(course)) return Error.NotFound("Không tìm thấy khóa học.");
        if (course.DeliveryMode == CourseDeliveryMode.SelfPaced)
            return Error.Conflict("Khóa tự học không cần lớp. Đổi hình thức khóa học sang Lớp trực tuyến, Kết hợp hoặc Học tại địa điểm trước.");
        if (r.RegistrationDeadline <= clock.UtcNow) return Error.Validation("Hạn đăng ký phải ở tương lai.");
        if (course.DeliveryMode == CourseDeliveryMode.InPerson && r.Platform != MeetingPlatform.InPerson)
            return Error.Validation("Khóa học tại địa điểm chỉ mở lớp học trực tiếp.");
        if (course.DeliveryMode != CourseDeliveryMode.InPerson && r.Platform == MeetingPlatform.InPerson)
            return Error.Validation("Khóa học trực tuyến cần chọn Zoom, Google Meet, Microsoft Teams hoặc nền tảng khác.");
        var c = new CourseClass { CourseId = courseId };
        Apply(c, r);
        db.CourseClasses.Add(c);
        await db.SaveChangesAsync(ct);
        return await ToInstructorDtoAsync(c.Id, ct);
    }

    public async Task<Result<InstructorClassDto>> UpdateClassAsync(Guid classId, SaveClassRequest r, CancellationToken ct = default)
    {
        var (c, error) = await ManagedClassAsync(classId, ct);
        if (error is not null) return error;
        if (c!.Status is ClassStatus.Cancelled or ClassStatus.Completed) return Error.Conflict("Lớp đã kết thúc hoặc đã hủy, không sửa được.");
        var enrolled = await db.Enrollments.CountAsync(e => e.ClassId == classId && e.Status != EnrollmentStatus.Revoked, ct);
        if (r.Capacity < enrolled) return Error.Validation($"Lớp đã có {enrolled} học viên, sĩ số tối đa không được nhỏ hơn.");
        var startChanged = c.StartDate != r.StartDate;
        Apply(c, r);
        if (startChanged && enrolled > 0)
        {
            var students = await db.Enrollments.Where(e => e.ClassId == classId && e.Status != EnrollmentStatus.Revoked).Select(e => e.UserId).ToListAsync(ct);
            foreach (var uid in students)
                notifications.Add(uid, "Lịch khai giảng thay đổi", $"{c.Name} ({c.Course.Title}) khai giảng ngày {c.StartDate.AddHours(7):dd/MM/yyyy}.",
                    NotificationType.Course, $"/hoc/{c.Course.Slug}/lich-hoc");
        }
        await db.SaveChangesAsync(ct);
        if (c.Status == ClassStatus.Open) await AfterEnrollAsync(c.Id, ct);
        return await ToInstructorDtoAsync(c.Id, ct);
    }

    public async Task<Result> ConfirmClassAsync(Guid classId, CancellationToken ct = default)
    {
        var (c, error) = await ManagedClassAsync(classId, ct);
        if (error is not null) return Result.Failure(error);
        if (c!.Status != ClassStatus.Open) return Result.Failure(Error.Conflict("Chỉ xác nhận được lớp đang tuyển sinh."));
        await ConfirmInternalAsync(c, "Giảng viên xác nhận mở lớp.", ct);
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result> CancelClassAsync(Guid classId, string reason, CancellationToken ct = default)
    {
        var (c, error) = await ManagedClassAsync(classId, ct);
        if (error is not null) return Result.Failure(error);
        if (c!.Status is ClassStatus.Cancelled or ClassStatus.Completed) return Result.Failure(Error.Conflict("Lớp đã kết thúc hoặc đã hủy."));
        await CancelInternalAsync(c, reason.Trim(), ct);
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    /// <summary>Hủy lớp: hủy đơn đang giữ chỗ, tạo yêu cầu hoàn tiền cho học viên đã trả tiền và thông báo (học viên có thể chuyển lớp thay vì hoàn tiền).</summary>
    private async Task CancelInternalAsync(CourseClass c, string reason, CancellationToken ct)
    {
        var now = clock.UtcNow;
        c.Status = ClassStatus.Cancelled;
        c.CancelledAt = now;
        c.CancelReason = reason;

        var holding = await db.Orders.Where(o => o.Status == OrderStatus.Pending && o.Items.Any(i => i.ClassId == c.Id)).ToListAsync(ct);
        foreach (var o in holding)
        {
            o.Status = OrderStatus.Cancelled;
            notifications.Add(o.UserId, "Đơn hàng đã hủy do lớp học bị hủy", $"Lớp {c.Name} ({c.Course.Title}) đã hủy: {reason}.", NotificationType.Order, $"/don-hang/{o.Id}");
        }

        var enrollments = await db.Enrollments.Where(e => e.ClassId == c.Id && e.Status != EnrollmentStatus.Revoked).ToListAsync(ct);
        foreach (var e in enrollments)
        {
            var refund = "";
            if (e.OrderId is { } orderId && await db.Orders.AnyAsync(o => o.Id == orderId && o.Status == OrderStatus.Paid && o.TotalAmount > 0, ct)
                && !await db.RefundRequests.AnyAsync(r => r.OrderId == orderId && r.Status == RefundRequestStatus.Pending, ct))
            {
                db.RefundRequests.Add(new RefundRequest { OrderId = orderId, UserId = e.UserId, Reason = $"Lớp {c.Name} bị hủy: {reason}", Status = RefundRequestStatus.Pending });
                refund = " EduViet đã tạo yêu cầu hoàn tiền cho bạn.";
            }
            notifications.Add(e.UserId, "Lớp học bị hủy", $"{c.Name} ({c.Course.Title}) đã hủy: {reason}.{refund} Bạn có thể chuyển sang lớp khác còn chỗ.",
                NotificationType.Course, $"/hoc/{c.Course.Slug}/lich-hoc");
        }
        if (enrollments.Count > 0)
            await notifications.AddToRoleAsync(Roles.Admin, "Lớp học bị hủy", $"{c.Name} ({c.Course.Title}) hủy, {enrollments.Count} học viên cần hoàn tiền hoặc chuyển lớp.",
                NotificationType.System, "/quan-tri/hoan-tien", ct);
        logger.LogInformation("Hủy lớp {ClassId}: {Reason}", c.Id, reason);
    }

    private static void Apply(ClassSession s, SaveSessionRequest r)
    {
        static string? N(string? v) => string.IsNullOrWhiteSpace(v) ? null : v.Trim();
        s.Title = r.Title.Trim();
        s.Description = N(r.Description);
        s.StartsAt = r.StartsAt;
        s.DurationMinutes = r.DurationMinutes;
        s.MeetingUrl = N(r.MeetingUrl);
        s.MeetingId = N(r.MeetingId);
        s.Passcode = N(r.Passcode);
        s.RecordingUrl = N(r.RecordingUrl);
        s.IsRequired = r.IsRequired;
    }

    private InstructorSessionDto ToDto(ClassSession s, int attended) => new(s.Id, s.Title, s.Description, s.StartsAt, s.DurationMinutes,
        s.MeetingUrl, s.MeetingId, s.Passcode, s.RecordingUrl, s.IsRequired, attended, s.ReminderSentAt != null);

    public async Task<Result<InstructorSessionDto>> AddSessionAsync(Guid classId, SaveSessionRequest r, CancellationToken ct = default)
    {
        var (c, error) = await ManagedClassAsync(classId, ct);
        if (error is not null) return error;
        if (c!.Status is ClassStatus.Cancelled) return Error.Conflict("Lớp đã hủy.");
        var s = new ClassSession { ClassId = classId };
        Apply(s, r);
        db.ClassSessions.Add(s);
        await db.SaveChangesAsync(ct);
        await RecalculateClassAsync(classId, ct);
        return ToDto(s, 0);
    }

    public async Task<Result<int>> GenerateSessionsAsync(Guid classId, GenerateSessionsRequest r, CancellationToken ct = default)
    {
        var (c, error) = await ManagedClassAsync(classId, ct);
        if (error is not null) return error;
        if (c!.Status is ClassStatus.Cancelled) return Error.Conflict("Lớp đã hủy.");
        // Lặp theo các thứ đã chọn (0 = Chủ nhật), giữ giờ bắt đầu của buổi đầu tiên theo giờ Việt Nam
        var firstLocal = r.FirstStartsAt.AddHours(7);
        var days = r.Weekdays.Distinct().ToHashSet();
        var existing = await db.ClassSessions.CountAsync(s => s.ClassId == classId, ct);
        var created = 0;
        for (var d = firstLocal.Date; created < r.Count && d <= firstLocal.Date.AddDays(400); d = d.AddDays(1))
        {
            if (!days.Contains((int)d.DayOfWeek)) continue;
            var startUtc = DateTime.SpecifyKind(d.Add(firstLocal.TimeOfDay).AddHours(-7), DateTimeKind.Utc);
            db.ClassSessions.Add(new ClassSession
            {
                ClassId = classId, Title = $"{r.TitlePrefix.Trim()} {existing + created + 1}", StartsAt = startUtc, DurationMinutes = r.DurationMinutes,
                MeetingUrl = string.IsNullOrWhiteSpace(r.MeetingUrl) ? null : r.MeetingUrl.Trim(),
                MeetingId = string.IsNullOrWhiteSpace(r.MeetingId) ? null : r.MeetingId.Trim(),
                Passcode = string.IsNullOrWhiteSpace(r.Passcode) ? null : r.Passcode.Trim(),
            });
            created++;
        }
        await db.SaveChangesAsync(ct);
        await RecalculateClassAsync(classId, ct);
        return created;
    }

    public async Task<Result<InstructorSessionDto>> UpdateSessionAsync(Guid sessionId, SaveSessionRequest r, CancellationToken ct = default)
    {
        var s = await db.ClassSessions.Include(x => x.Class).ThenInclude(c => c.Course).FirstOrDefaultAsync(x => x.Id == sessionId, ct);
        if (s is null || !CanManage(s.Class.Course)) return NotFoundSession;
        var timeChanged = s.StartsAt != r.StartsAt;
        var requiredChanged = s.IsRequired != r.IsRequired;
        Apply(s, r);
        if (timeChanged)
        {
            s.ReminderSentAt = null;
            s.SoonReminderSentAt = null;
            var students = await db.Enrollments.Where(e => e.ClassId == s.ClassId && e.Status != EnrollmentStatus.Revoked).Select(e => e.UserId).ToListAsync(ct);
            foreach (var uid in students)
                notifications.Add(uid, "Đổi giờ buổi học", $"\"{s.Title}\" ({s.Class.Course.Title}) chuyển sang {s.StartsAt.AddHours(7):HH:mm dd/MM/yyyy}.",
                    NotificationType.Course, $"/hoc/{s.Class.Course.Slug}/lich-hoc");
        }
        await db.SaveChangesAsync(ct);
        if (requiredChanged) await RecalculateClassAsync(s.ClassId, ct);
        return ToDto(s, await db.SessionAttendances.CountAsync(a => a.SessionId == s.Id, ct));
    }

    public async Task<Result> DeleteSessionAsync(Guid sessionId, CancellationToken ct = default)
    {
        var s = await db.ClassSessions.Include(x => x.Class).ThenInclude(c => c.Course).FirstOrDefaultAsync(x => x.Id == sessionId, ct);
        if (s is null || !CanManage(s.Class.Course)) return Result.Failure(NotFoundSession);
        if (await db.SessionAttendances.AnyAsync(a => a.SessionId == sessionId, ct))
            return Result.Failure(Error.Conflict("Buổi học đã có điểm danh, không xóa được. Bỏ đánh dấu \"bắt buộc\" nếu không muốn tính vào tiến độ."));
        var classId = s.ClassId;
        db.ClassSessions.Remove(s);
        await db.SaveChangesAsync(ct);
        await RecalculateClassAsync(classId, ct);
        return Result.Success();
    }

    public async Task<Result> SetAttendanceAsync(Guid sessionId, AttendanceRequest r, CancellationToken ct = default)
    {
        var s = await db.ClassSessions.Include(x => x.Class).ThenInclude(c => c.Course).FirstOrDefaultAsync(x => x.Id == sessionId, ct);
        if (s is null || !CanManage(s.Class.Course)) return Result.Failure(NotFoundSession);
        if (!await db.Enrollments.AnyAsync(e => e.Id == r.EnrollmentId && e.ClassId == s.ClassId, ct))
            return Result.Failure(Error.NotFound("Học viên không thuộc lớp này."));
        if (s.StartsAt > clock.UtcNow.AddMinutes(O.JoinOpensMinutesBefore)) return Result.Failure(Error.Conflict("Chưa đến giờ học, chưa điểm danh được."));
        var a = await db.SessionAttendances.FirstOrDefaultAsync(x => x.SessionId == sessionId && x.EnrollmentId == r.EnrollmentId, ct);
        if (r.Present && a is null)
            db.SessionAttendances.Add(new SessionAttendance { SessionId = sessionId, EnrollmentId = r.EnrollmentId, JoinedAt = clock.UtcNow, MarkedByInstructor = true });
        else if (!r.Present && a is not null) db.SessionAttendances.Remove(a);
        await db.SaveChangesAsync(ct);
        await learning.RecalculateAsync(r.EnrollmentId, ct);
        return Result.Success();
    }

    public async Task<Result<int>> AnnounceAsync(Guid classId, AnnounceClassRequest r, CancellationToken ct = default)
    {
        var (c, error) = await ManagedClassAsync(classId, ct);
        if (error is not null) return error;
        var students = await db.Enrollments.Where(e => e.ClassId == classId && e.Status != EnrollmentStatus.Revoked)
            .Select(e => new { e.UserId, e.User.Email, e.User.FullName }).ToListAsync(ct);
        var title = $"[{c!.Name}] {r.Title.Trim()}";
        var link = $"/hoc/{c.Course.Slug}/lich-hoc";
        foreach (var st in students) notifications.Add(st.UserId, title, r.Message.Trim(), NotificationType.Course, link);
        await db.SaveChangesAsync(ct);
        if (r.SendEmail)
        {
            var client = app.Value.ClientUrl.TrimEnd('/');
            foreach (var st in students.Where(x => x.Email != null))
            {
                try
                {
                    await email.SendAsync(st.Email!, $"{c.Course.Title}: {r.Title.Trim()}",
                        $"<p>Chào {Html.Encode(st.FullName)},</p><p>{Html.Encode(r.Message.Trim()).Replace("\n", "<br>")}</p><p><a href=\"{client}{link}\">Mở lịch học của lớp {Html.Encode(c.Name)}</a></p>", ct);
                }
                catch (Exception ex) { logger.LogWarning(ex, "Không gửi được email thông báo lớp cho {UserId}", st.UserId); }
            }
        }
        return students.Count;
    }

    private async Task RecalculateClassAsync(Guid classId, CancellationToken ct)
    {
        var ids = await db.Enrollments.Where(e => e.ClassId == classId && e.Status != EnrollmentStatus.Revoked).Select(e => e.Id).ToListAsync(ct);
        foreach (var id in ids) await learning.RecalculateAsync(id, ct);
    }

    // =====================================================================
    // Admin
    // =====================================================================
    public async Task<PagedResult<AdminClassDto>> ListAdminAsync(AdminClassQuery q, CancellationToken ct = default)
    {
        var query = db.CourseClasses.AsNoTracking().AsQueryable();
        var now = clock.UtcNow;
        if (q.Status is { } s) query = query.Where(c => c.Status == s);
        if (q.Mode is { } mode) query = query.Where(c => c.Course.DeliveryMode == mode);
        if (q.AtRisk)
        {
            var limit = now.AddDays(O.AtRiskDays);
            query = query.Where(c => c.Status == ClassStatus.Open && c.RegistrationDeadline <= limit
                && c.Enrollments.Count(e => e.Status != EnrollmentStatus.Revoked) < c.MinStudents);
        }
        if (!string.IsNullOrWhiteSpace(q.Keyword))
        {
            var kw = q.Keyword.Trim();
            query = query.Where(c => c.Name.Contains(kw) || c.Course.Title.Contains(kw) || c.Course.Instructor.FullName.Contains(kw)
                || (c.Course.Organization != null && c.Course.Organization.Name.Contains(kw)));
        }
        var page = await query
            .OrderBy(c => c.Status == ClassStatus.Open ? 0 : c.Status == ClassStatus.Confirmed ? 1 : c.Status == ClassStatus.Ongoing ? 2 : 3)
            .ThenBy(c => c.StartDate)
            .Select(c => new
            {
                c.Id, c.Name, c.CourseId, c.Course.Title, c.Course.Slug, Instructor = c.Course.Instructor.FullName,
                Org = c.Course.Organization != null ? c.Course.Organization.Name : null, c.Course.DeliveryMode, c.Platform, c.StartDate,
                c.RegistrationDeadline, c.Capacity, c.MinStudents, c.Status, Sessions = c.Sessions.Count,
                Next = c.Sessions.Where(x => x.StartsAt > now).OrderBy(x => x.StartsAt).Select(x => (DateTime?)x.StartsAt).FirstOrDefault(),
            }).ToPagedResultAsync(q.Page, q.PageSize, ct);
        var taken = await SeatsTakenAsync(page.Items.Select(x => x.Id).ToList(), ct);
        return new PagedResult<AdminClassDto>(page.Items.Select(c => new AdminClassDto(c.Id, c.Name, c.CourseId, c.Title, c.Slug, c.Instructor, c.Org,
            c.DeliveryMode, c.Platform, c.StartDate, c.RegistrationDeadline, c.Capacity, c.MinStudents, taken[c.Id], c.Status, c.Sessions, c.Next)).ToList(),
            page.Page, page.PageSize, page.TotalCount);
    }

    public async Task<AdminClassStatsDto> GetAdminStatsAsync(CancellationToken ct = default)
    {
        var now = clock.UtcNow;
        var limit = now.AddDays(O.AtRiskDays);
        var byStatus = await db.CourseClasses.AsNoTracking().GroupBy(c => c.Status).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);
        int N(ClassStatus st) => byStatus.FirstOrDefault(x => x.Key == st)?.Count ?? 0;
        var atRisk = await db.CourseClasses.CountAsync(c => c.Status == ClassStatus.Open && c.RegistrationDeadline <= limit
            && c.Enrollments.Count(e => e.Status != EnrollmentStatus.Revoked) < c.MinStudents, ct);
        var nextWeek = now.AddDays(7);
        var sessions = await db.ClassSessions.CountAsync(s => s.StartsAt >= now && s.StartsAt <= nextWeek && s.Class.Status != ClassStatus.Cancelled, ct);
        var students = await db.Enrollments.CountAsync(e => e.ClassId != null && e.Status != EnrollmentStatus.Revoked
            && (e.Class!.Status == ClassStatus.Open || e.Class.Status == ClassStatus.Confirmed || e.Class.Status == ClassStatus.Ongoing), ct);
        return new AdminClassStatsDto(N(ClassStatus.Open), N(ClassStatus.Confirmed), N(ClassStatus.Ongoing), N(ClassStatus.Completed), N(ClassStatus.Cancelled),
            atRisk, sessions, students, O.AtRiskDays, O.MinAttendancePercent);
    }

    // =====================================================================
    // Công việc nền
    // =====================================================================
    public async Task<string> ProcessLifecycleAsync(CancellationToken ct = default)
    {
        var now = clock.UtcNow;
        int confirmed = 0, cancelled = 0, started = 0, finished = 0, reminded = 0;

        // 1. Hết hạn đăng ký: đủ tối thiểu (hoặc chọn "vẫn mở lớp") → xác nhận; chưa đủ → hủy và tạo yêu cầu hoàn tiền
        var due = await db.CourseClasses.Include(c => c.Course).Where(c => c.Status == ClassStatus.Open && c.RegistrationDeadline <= now).ToListAsync(ct);
        foreach (var c in due)
        {
            var enrolled = await db.Enrollments.CountAsync(e => e.ClassId == c.Id && e.Status != EnrollmentStatus.Revoked, ct);
            if (enrolled >= c.MinStudents || (c.RunIfBelowMinimum && enrolled > 0))
            {
                await ConfirmInternalAsync(c, enrolled >= c.MinStudents ? "Lớp đủ số học viên tối thiểu." : "Lớp mở đúng lịch dù chưa đủ số tối thiểu.", ct);
                confirmed++;
            }
            else
            {
                await CancelInternalAsync(c, enrolled == 0 ? "Không có học viên đăng ký" : $"Không đủ {c.MinStudents} học viên tối thiểu (mới có {enrolled})", ct);
                cancelled++;
            }
        }
        await db.SaveChangesAsync(ct);

        // 2. Đến ngày khai giảng → đang học; qua ngày kết thúc → đã kết thúc (tính lại tiến độ để cấp chứng chỉ)
        var starting = await db.CourseClasses.Where(c => c.Status == ClassStatus.Confirmed && c.StartDate <= now).ToListAsync(ct);
        foreach (var c in starting) { c.Status = ClassStatus.Ongoing; started++; }
        var ending = await db.CourseClasses.Where(c => (c.Status == ClassStatus.Ongoing || c.Status == ClassStatus.Confirmed) && c.EndDate < now).ToListAsync(ct);
        foreach (var c in ending) { c.Status = ClassStatus.Completed; finished++; }
        await db.SaveChangesAsync(ct);
        foreach (var c in ending) await RecalculateClassAsync(c.Id, ct);

        // 3. Nhắc lịch học trước 24 giờ (thông báo + email)
        var soon = await db.ClassSessions.Include(s => s.Class).ThenInclude(c => c.Course)
            .Where(s => s.ReminderSentAt == null && s.StartsAt > now && s.StartsAt <= now.AddHours(O.ReminderHoursBefore)
                && (s.Class.Status == ClassStatus.Confirmed || s.Class.Status == ClassStatus.Ongoing || s.Class.Status == ClassStatus.Open))
            .ToListAsync(ct);
        var client = app.Value.ClientUrl.TrimEnd('/');
        foreach (var s in soon)
        {
            var students = await db.Enrollments.Where(e => e.ClassId == s.ClassId && e.Status != EnrollmentStatus.Revoked)
                .Select(e => new { e.UserId, e.User.Email, e.User.FullName, e.User.ReminderEmailsDisabled }).ToListAsync(ct);
            var when = s.StartsAt.AddHours(7).ToString("HH:mm dd/MM/yyyy");
            var where = s.Class.Platform == MeetingPlatform.InPerson ? $"tại {s.Class.Location}" : $"qua {ClassRules.PlatformText(s.Class.Platform)}";
            foreach (var st in students)
            {
                notifications.Add(st.UserId, "Sắp đến buổi học", $"\"{s.Title}\" ({s.Class.Course.Title}) lúc {when} {where}.", NotificationType.Course, $"/hoc/{s.Class.Course.Slug}/lich-hoc");
                if (st.Email is null || st.ReminderEmailsDisabled) continue;
                try
                {
                    await email.SendAsync(st.Email, $"Nhắc lịch học: {s.Title} lúc {when}",
                        $"<p>Chào {Html.Encode(st.FullName)},</p><p>Bạn có buổi học <b>{Html.Encode(s.Title)}</b> của khóa {Html.Encode(s.Class.Course.Title)} lúc <b>{when}</b> {Html.Encode(where)}.</p>" +
                        $"<p><a href=\"{client}/hoc/{s.Class.Course.Slug}/lich-hoc\">Mở lịch học</a> và bấm \"Vào lớp\" từ {O.JoinOpensMinutesBefore} phút trước giờ học.</p>", ct);
                }
                catch (Exception ex) { logger.LogWarning(ex, "Không gửi được email nhắc lịch học cho {UserId}", st.UserId); }
            }
            s.ReminderSentAt = now;
            reminded++;
        }
        await db.SaveChangesAsync(ct);

        // 4. Sắp đến giờ học (mặc định 60 phút trước): nhắc trong hệ thống kèm link vào lớp
        var imminent = await db.ClassSessions.Include(s => s.Class).ThenInclude(c => c.Course)
            .Where(s => s.SoonReminderSentAt == null && s.StartsAt > now && s.StartsAt <= now.AddMinutes(O.SoonReminderMinutes)
                && (s.Class.Status == ClassStatus.Confirmed || s.Class.Status == ClassStatus.Ongoing || s.Class.Status == ClassStatus.Open))
            .ToListAsync(ct);
        foreach (var s in imminent)
        {
            var students = await db.Enrollments.Where(e => e.ClassId == s.ClassId && e.Status != EnrollmentStatus.Revoked).Select(e => e.UserId).ToListAsync(ct);
            var minutes = Math.Max(1, (int)Math.Round((s.StartsAt - now).TotalMinutes));
            foreach (var uid in students)
                notifications.Add(uid, "Sắp đến giờ học", $"\"{s.Title}\" ({s.Class.Course.Title}) bắt đầu sau {minutes} phút, lúc {s.StartsAt.AddHours(7):HH:mm}. Bấm \"Vào lớp\" để điểm danh.",
                    NotificationType.Course, $"/hoc/{s.Class.Course.Slug}/lich-hoc");
            s.SoonReminderSentAt = now;
            s.ReminderSentAt ??= now;
            reminded++;
        }
        await db.SaveChangesAsync(ct);
        return $"Xác nhận {confirmed} lớp, hủy {cancelled} lớp, {started} lớp khai giảng, {finished} lớp kết thúc, nhắc {reminded} buổi học";
    }
}
