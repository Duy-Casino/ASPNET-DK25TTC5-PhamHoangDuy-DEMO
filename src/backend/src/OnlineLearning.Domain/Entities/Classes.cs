using OnlineLearning.Domain.Common;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Domain.Entities;

/// <summary>
/// Một lớp (đợt khai giảng) của khóa học không phải tự học: có sĩ số tối đa, số học viên tối thiểu để mở lớp,
/// hạn đăng ký, lịch học và nền tảng (Zoom, Google Meet, Microsoft Teams hoặc học tại địa điểm).
/// </summary>
public class CourseClass : AuditableEntity
{
    public Guid CourseId { get; set; }
    public Course Course { get; set; } = null!;

    /// <summary>Tên lớp, ví dụ "K01 – Tối thứ 2, 4, 6".</summary>
    public string Name { get; set; } = string.Empty;
    /// <summary>Mô tả lịch học hiển thị cho học viên, ví dụ "19:30–21:00 thứ 2, 4, 6".</summary>
    public string? ScheduleNote { get; set; }

    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    /// <summary>Hết hạn này thì không nhận đăng ký; nếu chưa đủ tối thiểu thì xử lý theo <see cref="RunIfBelowMinimum"/>.</summary>
    public DateTime RegistrationDeadline { get; set; }

    public int Capacity { get; set; }
    public int MinStudents { get; set; } = 1;
    /// <summary>true: đến hạn mà chưa đủ tối thiểu vẫn mở lớp đúng lịch. false: hủy lớp và tạo yêu cầu hoàn tiền.</summary>
    public bool RunIfBelowMinimum { get; set; } = true;

    public MeetingPlatform Platform { get; set; } = MeetingPlatform.Zoom;
    /// <summary>Địa điểm học (lớp trực tiếp).</summary>
    public string? Location { get; set; }

    public ClassStatus Status { get; set; } = ClassStatus.Open;
    public DateTime? ConfirmedAt { get; set; }
    public DateTime? CancelledAt { get; set; }
    public string? CancelReason { get; set; }

    public ICollection<ClassSession> Sessions { get; set; } = [];
    public ICollection<Enrollment> Enrollments { get; set; } = [];
}

/// <summary>Một buổi học của lớp, có link phòng học (chỉ học viên của lớp xem được) và bản ghi sau buổi học.</summary>
public class ClassSession : AuditableEntity
{
    public Guid ClassId { get; set; }
    public CourseClass Class { get; set; } = null!;

    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime StartsAt { get; set; }
    public int DurationMinutes { get; set; } = 90;

    public string? MeetingUrl { get; set; }
    public string? MeetingId { get; set; }
    public string? Passcode { get; set; }
    public string? RecordingUrl { get; set; }
    /// <summary>Buổi bắt buộc được tính vào tiến độ và điều kiện hoàn thành.</summary>
    public bool IsRequired { get; set; } = true;
    public DateTime? ReminderSentAt { get; set; }
    /// <summary>Đã nhắc "sắp đến giờ học" (mặc định 60 phút trước).</summary>
    public DateTime? SoonReminderSentAt { get; set; }

    public ICollection<SessionAttendance> Attendances { get; set; } = [];
}

/// <summary>Điểm danh: tự ghi khi học viên bấm "Vào lớp", hoặc giảng viên điểm danh thủ công.</summary>
public class SessionAttendance : BaseEntity
{
    public Guid SessionId { get; set; }
    public ClassSession Session { get; set; } = null!;

    public Guid EnrollmentId { get; set; }
    public Enrollment Enrollment { get; set; } = null!;

    public DateTime JoinedAt { get; set; }
    /// <summary>true khi giảng viên điểm danh thủ công.</summary>
    public bool MarkedByInstructor { get; set; }
}
