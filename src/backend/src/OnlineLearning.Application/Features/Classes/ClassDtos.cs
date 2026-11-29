using FluentValidation;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Application.Features.Classes;

/// <summary>Quy tắc lớp học (mục "Classes" trong appsettings; Admin chỉnh trong Cài đặt, có hiệu lực ngay).</summary>
public sealed class ClassOptions
{
    public const string SectionName = "Classes";
    /// <summary>Tỷ lệ buổi học bắt buộc tối thiểu phải tham dự để hoàn thành khóa học theo lớp.</summary>
    public int MinAttendancePercent { get; set; } = 80;
    /// <summary>Phòng học mở trước giờ bắt đầu (phút) và còn vào được sau giờ kết thúc (phút).</summary>
    public int JoinOpensMinutesBefore { get; set; } = 15;
    public int JoinClosesMinutesAfter { get; set; } = 15;
    /// <summary>Nhắc lịch học trước buổi học bao nhiêu giờ.</summary>
    public int ReminderHoursBefore { get; set; } = 24;
    /// <summary>Nhắc "sắp đến giờ học" trước buổi học bao nhiêu phút.</summary>
    public int SoonReminderMinutes { get; set; } = 60;
    /// <summary>Lớp còn bấy nhiêu ngày đến hạn đăng ký mà chưa đủ tối thiểu thì Admin được cảnh báo.</summary>
    public int AtRiskDays { get; set; } = 3;
}

public static class ClassRules
{

    public static string PlatformText(MeetingPlatform p) => p switch
    {
        MeetingPlatform.Zoom => "Zoom",
        MeetingPlatform.GoogleMeet => "Google Meet",
        MeetingPlatform.MicrosoftTeams => "Microsoft Teams",
        MeetingPlatform.InPerson => "Học trực tiếp",
        _ => "Nền tảng trực tuyến khác",
    };

    public static int RequiredAttendance(int requiredSessions, int minAttendancePercent) =>
        requiredSessions == 0 ? 0 : (int)Math.Ceiling(requiredSessions * Math.Clamp(minAttendancePercent, 0, 100) / 100m);
}

// ---------- Công khai / học viên ----------
public sealed record ClassSummaryDto(Guid Id, Guid CourseId, string Name, string? ScheduleNote, DateTime StartDate, DateTime EndDate,
    DateTime RegistrationDeadline, int Capacity, int MinStudents, int SeatsTaken, int SeatsLeft, MeetingPlatform Platform, string? Location,
    ClassStatus Status, int SessionCount, bool IsRegistrationOpen, bool RunIfBelowMinimum);

/// <summary>Buổi học theo góc nhìn học viên: link phòng học chỉ có khi đang trong khung giờ vào lớp.</summary>
/// <summary>Buổi học theo góc nhìn học viên đã đăng ký: có link phòng học, mã phòng, mật khẩu (trừ lớp đã hủy); điểm danh khi bấm "Vào lớp" trong giờ học.</summary>
public sealed record LearnerSessionDto(Guid Id, string Title, string? Description, DateTime StartsAt, int DurationMinutes, bool IsRequired,
    string State, bool CanJoin, bool Attended, string? RecordingUrl, string? MeetingUrl = null, string? MeetingId = null, string? Passcode = null);

public sealed record ClassNoticeDto(string Title, string Message, DateTime CreatedAt);

/// <summary>Thông tin đăng ký của học viên: ngày ghi danh, đơn hàng, số tiền đã thanh toán.</summary>
public sealed record ClassEnrollmentInfoDto(DateTime EnrolledAt, Guid? OrderId, string? OrderCode, decimal? PaidAmount, DateTime? PaidAt, string Source);

public sealed record ClassReminderSettingsDto(int ReminderHoursBefore, int SoonReminderMinutes, int JoinOpensMinutesBefore, int MinAttendancePercent);

public sealed record AnnounceClassRequest(string Title, string Message, bool SendEmail);

public sealed record MyClassDto(ClassSummaryDto Class, IReadOnlyList<LearnerSessionDto> Sessions, int AttendedRequired, int RequiredSessions,
    int RequiredToComplete, IReadOnlyList<ClassSummaryDto> TransferOptions, bool CanTransfer,
    ClassEnrollmentInfoDto? Enrollment = null, IReadOnlyList<ClassNoticeDto>? Notices = null, ClassReminderSettingsDto? Reminders = null);

public sealed record JoinSessionDto(MeetingPlatform Platform, string? MeetingUrl, string? MeetingId, string? Passcode, string? Location);

public sealed record TransferClassRequest(Guid ClassId);

// ---------- Giảng viên ----------
public sealed record SaveClassRequest(string Name, string? ScheduleNote, DateTime StartDate, DateTime EndDate, DateTime RegistrationDeadline,
    int Capacity, int MinStudents, bool RunIfBelowMinimum, MeetingPlatform Platform, string? Location);

public sealed record SaveSessionRequest(string Title, string? Description, DateTime StartsAt, int DurationMinutes, string? MeetingUrl,
    string? MeetingId, string? Passcode, string? RecordingUrl, bool IsRequired = true);

/// <summary>Tạo nhanh nhiều buổi lặp lại (ví dụ 12 buổi, mỗi buổi cách nhau 2–3 ngày).</summary>
public sealed record GenerateSessionsRequest(DateTime FirstStartsAt, int Count, IReadOnlyList<int> Weekdays, int DurationMinutes,
    string TitlePrefix, string? MeetingUrl, string? MeetingId, string? Passcode);

public sealed record InstructorSessionDto(Guid Id, string Title, string? Description, DateTime StartsAt, int DurationMinutes, string? MeetingUrl,
    string? MeetingId, string? Passcode, string? RecordingUrl, bool IsRequired, int AttendedCount, bool ReminderSent);

public sealed record ClassStudentDto(Guid EnrollmentId, Guid UserId, string FullName, string Email, string? AvatarUrl, DateTime EnrolledAt,
    int AttendedRequired, IReadOnlyList<Guid> AttendedSessionIds);

public sealed record InstructorClassDto(ClassSummaryDto Summary, DateTime? ConfirmedAt, DateTime? CancelledAt, string? CancelReason,
    IReadOnlyList<InstructorSessionDto> Sessions, IReadOnlyList<ClassStudentDto> Students);

public sealed record AttendanceRequest(Guid EnrollmentId, bool Present);
public sealed record CancelClassRequest(string Reason);

// ---------- Admin ----------
public sealed record AdminClassDto(Guid Id, string Name, Guid CourseId, string CourseTitle, string CourseSlug, string InstructorName, string? OrganizationName,
    CourseDeliveryMode DeliveryMode, MeetingPlatform Platform, DateTime StartDate, DateTime RegistrationDeadline, int Capacity, int MinStudents,
    int SeatsTaken, ClassStatus Status, int SessionCount, DateTime? NextSessionAt);

// ---------- Validators ----------
public sealed class SaveClassRequestValidator : AbstractValidator<SaveClassRequest>
{
    public SaveClassRequestValidator()
    {
        RuleFor(x => x.Name).Must(n => n is not null && n.Trim().Length >= 2).WithMessage("Nhập tên lớp.").MaximumLength(150);
        RuleFor(x => x.ScheduleNote).MaximumLength(300);
        RuleFor(x => x.Capacity).InclusiveBetween(1, 1000).WithMessage("Sĩ số tối đa từ 1 đến 1.000.");
        RuleFor(x => x.MinStudents).GreaterThanOrEqualTo(1).WithMessage("Số học viên tối thiểu ít nhất là 1.")
            .LessThanOrEqualTo(x => x.Capacity).WithMessage("Số tối thiểu không được lớn hơn sĩ số tối đa.");
        RuleFor(x => x.EndDate).GreaterThanOrEqualTo(x => x.StartDate).WithMessage("Ngày kết thúc phải sau ngày khai giảng.");
        RuleFor(x => x.RegistrationDeadline).LessThanOrEqualTo(x => x.StartDate).WithMessage("Hạn đăng ký phải trước hoặc bằng ngày khai giảng.");
        RuleFor(x => x.Platform).IsInEnum();
        RuleFor(x => x.Location).NotEmpty().When(x => x.Platform == MeetingPlatform.InPerson).WithMessage("Lớp học trực tiếp cần địa điểm.").MaximumLength(300);
    }
}

public sealed class SaveSessionRequestValidator : AbstractValidator<SaveSessionRequest>
{
    public SaveSessionRequestValidator()
    {
        RuleFor(x => x.Title).Must(n => n is not null && n.Trim().Length >= 2).WithMessage("Nhập tên buổi học.").MaximumLength(200);
        RuleFor(x => x.Description).MaximumLength(1000);
        RuleFor(x => x.DurationMinutes).InclusiveBetween(15, 600).WithMessage("Thời lượng từ 15 đến 600 phút.");
        RuleFor(x => x.MeetingUrl).Must(BeHttps).WithMessage("Link phòng học phải bắt đầu bằng https://").MaximumLength(500);
        RuleFor(x => x.RecordingUrl).Must(BeHttps).WithMessage("Link bản ghi phải bắt đầu bằng https://").MaximumLength(500);
        RuleFor(x => x.MeetingId).MaximumLength(100);
        RuleFor(x => x.Passcode).MaximumLength(50);
    }

    internal static bool BeHttps(string? v) => string.IsNullOrWhiteSpace(v)
        || (Uri.TryCreate(v.Trim(), UriKind.Absolute, out var u) && u.Scheme == Uri.UriSchemeHttps);
}

public sealed class GenerateSessionsRequestValidator : AbstractValidator<GenerateSessionsRequest>
{
    public GenerateSessionsRequestValidator()
    {
        RuleFor(x => x.Count).InclusiveBetween(1, 60).WithMessage("Tạo từ 1 đến 60 buổi mỗi lần.");
        RuleFor(x => x.Weekdays).NotEmpty().WithMessage("Chọn ít nhất một ngày học trong tuần.")
            .Must(w => w.All(d => d is >= 0 and <= 6)).WithMessage("Ngày trong tuần không hợp lệ.");
        RuleFor(x => x.DurationMinutes).InclusiveBetween(15, 600).WithMessage("Thời lượng từ 15 đến 600 phút.");
        RuleFor(x => x.TitlePrefix).Must(n => n is not null && n.Trim().Length >= 2).WithMessage("Nhập tên buổi.").MaximumLength(150);
        RuleFor(x => x.MeetingUrl).Must(SaveSessionRequestValidator.BeHttps).WithMessage("Link phòng học phải bắt đầu bằng https://").MaximumLength(500);
    }
}

public sealed class CancelClassRequestValidator : AbstractValidator<CancelClassRequest>
{
    public CancelClassRequestValidator() =>
        RuleFor(x => x.Reason).Must(r => r is not null && r.Trim().Length >= 5).WithMessage("Ghi lý do hủy lớp (ít nhất 5 ký tự).").MaximumLength(500);
}

public sealed class AnnounceClassRequestValidator : AbstractValidator<AnnounceClassRequest>
{
    public AnnounceClassRequestValidator()
    {
        RuleFor(x => x.Title).Must(t => t is not null && t.Trim().Length >= 3).WithMessage("Nhập tiêu đề thông báo.").MaximumLength(150);
        RuleFor(x => x.Message).Must(t => t is not null && t.Trim().Length >= 5).WithMessage("Nhập nội dung thông báo (ít nhất 5 ký tự).").MaximumLength(1000);
    }
}
