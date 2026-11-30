using System.Text.RegularExpressions;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using OnlineLearning.Application.Common.Helpers;
using OnlineLearning.Application.Common.Interfaces;
using OnlineLearning.Application.Common.Models;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Application.Features.Profiles;

// ---------- DTO ----------
public sealed record PortfolioStatsDto(int CompletedCourses, int InProgressCourses, int Certificates, int LearningMinutes, int QuizzesPassed,
    decimal? AverageQuizScore, int AttendedSessions, int Points);

/// <summary>Thành tích tự tính từ quá trình học (không cần Admin cấp). Progress/Target để hiện thanh tiến độ khi chưa đạt.</summary>
public sealed record AchievementDto(string Key, string Title, string Description, string Icon, bool Earned, int Progress, int Target, DateTime? EarnedAt);

public sealed record PortfolioCourseDto(Guid CourseId, string Title, string Slug, string? ThumbnailUrl, string CategoryName, string InstructorName,
    string? OrganizationName, CourseLevel Level, decimal ProgressPercent, DateTime EnrolledAt, DateTime? CompletedAt, string? CertificateCode,
    IReadOnlyList<string> Outcomes);

public sealed record SkillAreaDto(string Name, string Slug, int Courses, int Certificates);

public sealed record TimelineItemDto(string Kind, string Title, string? Link, DateTime At);

public sealed record PortfolioDto(Guid UserId, string FullName, string? AvatarUrl, string? Headline, string? Bio, string? Location,
    IReadOnlyList<string> Skills, string? LearningGoals, string? WebsiteUrl, string? LinkedInUrl, string? GitHubUrl, string? FacebookUrl,
    DateTime MemberSince, string? Slug, bool IsPublic, bool IsOwner, PortfolioStatsDto Stats, IReadOnlyList<AchievementDto> Achievements,
    IReadOnlyList<PortfolioCourseDto> CompletedCourses, IReadOnlyList<PortfolioCourseDto> InProgressCourses, IReadOnlyList<SkillAreaDto> SkillAreas,
    IReadOnlyList<TimelineItemDto> Timeline, bool HiddenByAdmin = false, string? HiddenReason = null);

public sealed record ProfileSettingsDto(string? Slug, string SuggestedSlug, bool IsPublic, string? Location, IReadOnlyList<string> Skills,
    string? LearningGoals, string? WebsiteUrl, string? LinkedInUrl, string? GitHubUrl, string? FacebookUrl, bool HiddenByAdmin = false, string? HiddenReason = null);

public sealed record SetProfileHiddenRequest(bool Hidden, string? Reason);

public sealed record SaveProfileSettingsRequest(string? Slug, bool IsPublic, string? Location, IReadOnlyList<string>? Skills, string? LearningGoals,
    string? WebsiteUrl, string? LinkedInUrl, string? GitHubUrl, string? FacebookUrl);

public sealed partial class SaveProfileSettingsRequestValidator : AbstractValidator<SaveProfileSettingsRequest>
{
    [GeneratedRegex("^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$")]
    internal static partial Regex SlugPattern();

    public SaveProfileSettingsRequestValidator()
    {
        RuleFor(x => x.Slug).Must(s => string.IsNullOrWhiteSpace(s) || SlugPattern().IsMatch(s.Trim()))
            .WithMessage("Đường dẫn hồ sơ chỉ gồm chữ thường không dấu, số và dấu gạch ngang, từ 3 đến 60 ký tự.");
        RuleFor(x => x.Slug).NotEmpty().When(x => x.IsPublic).WithMessage("Đặt đường dẫn hồ sơ để chia sẻ hồ sơ công khai.");
        RuleFor(x => x.Location).MaximumLength(100);
        RuleFor(x => x.LearningGoals).MaximumLength(500);
        RuleFor(x => x.Skills).Must(s => s is null || s.Count <= 20).WithMessage("Tối đa 20 kỹ năng.")
            .Must(s => s is null || s.All(k => k.Trim().Length is >= 1 and <= 40)).WithMessage("Mỗi kỹ năng từ 1 đến 40 ký tự.");
        foreach (var (sel, name) in new (Func<SaveProfileSettingsRequest, string?>, string)[]
                 { (x => x.WebsiteUrl, "Website"), (x => x.LinkedInUrl, "LinkedIn"), (x => x.GitHubUrl, "GitHub"), (x => x.FacebookUrl, "Facebook") })
            RuleFor(x => sel(x)).Must(BeHttps).WithMessage($"Liên kết {name} phải bắt đầu bằng https://").MaximumLength(300).OverridePropertyName(name + "Url");
    }

    private static bool BeHttps(string? v) => string.IsNullOrWhiteSpace(v)
        || (Uri.TryCreate(v.Trim(), UriKind.Absolute, out var u) && u.Scheme == Uri.UriSchemeHttps);
}

public interface ILearnerProfileService
{
    Task<Result<PortfolioDto>> GetMineAsync(Guid userId, CancellationToken ct = default);
    /// <summary>Hồ sơ công khai theo đường dẫn; hồ sơ riêng tư chỉ chủ hồ sơ xem được.</summary>
    Task<Result<PortfolioDto>> GetBySlugAsync(string slug, Guid? viewerId, CancellationToken ct = default);
    Task<Result<ProfileSettingsDto>> GetSettingsAsync(Guid userId, CancellationToken ct = default);
    Task<Result<ProfileSettingsDto>> SaveSettingsAsync(Guid userId, SaveProfileSettingsRequest request, CancellationToken ct = default);
    Task<bool> IsSlugAvailableAsync(string slug, Guid userId, CancellationToken ct = default);
    /// <summary>Admin xem hồ sơ năng lực của bất kỳ người dùng (kể cả riêng tư, khóa đang học).</summary>
    Task<Result<PortfolioDto>> GetForAdminAsync(Guid userId, CancellationToken ct = default);
    Task<Result> SetHiddenByAdminAsync(Guid userId, SetProfileHiddenRequest request, CancellationToken ct = default);
}

public sealed class LearnerProfileService(IAppDbContext db, Notifications.INotificationService notifications) : ILearnerProfileService
{
    private static readonly Error NotFound = Error.NotFound("Hồ sơ không tồn tại hoặc đang ở chế độ riêng tư.");

    private static List<string> SplitSkills(string? s) =>
        string.IsNullOrWhiteSpace(s) ? [] : s.Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();

    private static string Suggest(string fullName, Guid id)
    {
        var baseSlug = SlugHelper.Slugify(fullName);
        if (baseSlug.Length < 3) baseSlug = "hoc-vien";
        if (baseSlug.Length > 50) baseSlug = baseSlug[..50].Trim('-');
        return $"{baseSlug}-{id.ToString("N")[..4]}";
    }

    public async Task<Result<PortfolioDto>> GetMineAsync(Guid userId, CancellationToken ct = default) =>
        await BuildAsync(userId, isOwner: true, ct) is { } p ? p : NotFound;

    public async Task<Result<PortfolioDto>> GetBySlugAsync(string slug, Guid? viewerId, CancellationToken ct = default)
    {
        var key = slug.Trim().ToLowerInvariant();
        var user = await db.Users.AsNoTracking().Where(u => u.ProfileSlug == key && u.IsActive)
            .Select(u => new { u.Id, u.IsProfilePublic, u.ProfileHiddenByAdmin }).FirstOrDefaultAsync(ct);
        if (user is null) return NotFound;
        var owner = viewerId == user.Id;
        if ((!user.IsProfilePublic || user.ProfileHiddenByAdmin) && !owner) return NotFound;
        return await BuildAsync(user.Id, owner, ct) is { } p ? p : NotFound;
    }

    private async Task<PortfolioDto?> BuildAsync(Guid userId, bool isOwner, CancellationToken ct, bool includePrivate = false)
    {
        var u = await db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == userId, ct);
        if (u is null) return null;

        var enrollments = await db.Enrollments.AsNoTracking()
            .Where(e => e.UserId == userId && e.Status != EnrollmentStatus.Revoked)
            .Select(e => new
            {
                e.Id, e.CourseId, e.Status, e.ProgressPercent, e.EnrolledAt, e.CompletedAt,
                e.Course.Title, e.Course.Slug, e.Course.ThumbnailUrl, e.Course.Level, e.Course.Outcomes,
                CategoryName = e.Course.Category.Name, CategorySlug = e.Course.Category.Slug,
                InstructorName = e.Course.Instructor.FullName,
                OrganizationName = e.Course.Organization != null ? e.Course.Organization.Name : null,
                CertificateCode = e.Certificate != null && !e.Certificate.IsRevoked ? e.Certificate.CertificateCode : null,
                CertificateAt = e.Certificate != null && !e.Certificate.IsRevoked ? (DateTime?)e.Certificate.IssuedAt : null,
            })
            .ToListAsync(ct);
        var ids = enrollments.Select(e => e.Id).ToList();

        var lessonSeconds = await db.LessonProgress.AsNoTracking().Where(p => ids.Contains(p.EnrollmentId) && p.IsCompleted)
            .SumAsync(p => (int?)p.Lesson.DurationSeconds, ct) ?? 0;
        var firstLessonAt = await db.LessonProgress.AsNoTracking().Where(p => ids.Contains(p.EnrollmentId) && p.IsCompleted)
            .MinAsync(p => p.CompletedAt, ct);
        var attendance = await db.SessionAttendances.AsNoTracking().Where(a => ids.Contains(a.EnrollmentId))
            .Select(a => new { a.Session.DurationMinutes, a.JoinedAt }).ToListAsync(ct);
        var attempts = await db.QuizAttempts.AsNoTracking().Where(a => a.UserId == userId && a.SubmittedAt != null)
            .Select(a => new { a.QuizId, a.IsPassed, a.ScorePercent, a.SubmittedAt }).ToListAsync(ct);
        var points = await db.UserPoints.AsNoTracking().Where(p => p.UserId == userId).Select(p => (int?)p.Balance).FirstOrDefaultAsync(ct) ?? 0;
        var reviewCount = await db.Reviews.AsNoTracking().CountAsync(r => r.UserId == userId, ct);

        var courses = enrollments.Select(e => new PortfolioCourseDto(e.CourseId, e.Title, e.Slug, e.ThumbnailUrl, e.CategoryName, e.InstructorName,
            e.OrganizationName, e.Level, e.ProgressPercent, e.EnrolledAt, e.CompletedAt, e.CertificateCode,
            ContentSanitizer.FromJsonList(e.Outcomes).Take(3).ToList())).ToList();
        var completed = courses.Where(c => c.CompletedAt != null || c.CertificateCode != null)
            .OrderByDescending(c => c.CompletedAt ?? c.EnrolledAt).ToList();
        var inProgress = courses.Where(c => c.CompletedAt == null && c.CertificateCode == null)
            .OrderByDescending(c => c.ProgressPercent).ThenByDescending(c => c.EnrolledAt).ToList();

        var passedQuizzes = attempts.Where(a => a.IsPassed).Select(a => a.QuizId).Distinct().Count();
        // Điểm trung bình: lấy lần làm tốt nhất của mỗi bài kiểm tra
        var best = attempts.GroupBy(a => a.QuizId).Select(g => g.Max(a => a.ScorePercent)).ToList();
        decimal? avgScore = best.Count == 0 ? null : Math.Round(best.Average(), 1);
        var minutes = lessonSeconds / 60 + attendance.Sum(a => a.DurationMinutes);
        var certCount = enrollments.Count(e => e.CertificateCode != null);
        var stats = new PortfolioStatsDto(completed.Count, inProgress.Count, certCount, minutes, passedQuizzes, avgScore, attendance.Count, points);

        var certDates = enrollments.Where(e => e.CertificateAt != null).Select(e => e.CertificateAt!.Value).OrderBy(d => d).ToList();
        var completedDates = completed.Select(c => c.CompletedAt ?? c.EnrolledAt).OrderBy(d => d).ToList();
        var categories = completed.Select(c => c.CategoryName).Distinct().Count();
        DateTime? Nth(List<DateTime> dates, int n) => dates.Count >= n ? dates[n - 1] : null;
        AchievementDto A(string key, string title, string desc, string icon, int progress, int target, DateTime? at = null) =>
            new(key, title, desc, icon, progress >= target, Math.Min(progress, target), target, progress >= target ? at : null);

        var achievements = new List<AchievementDto>
        {
            A("first-lesson", "Bước đầu tiên", "Hoàn thành bài học đầu tiên", "footprints", firstLessonAt is null ? 0 : 1, 1, firstLessonAt),
            A("first-course", "Về đích", "Hoàn thành khóa học đầu tiên", "flag", completed.Count, 1, Nth(completedDates, 1)),
            A("three-courses", "Người học bền bỉ", "Hoàn thành 3 khóa học", "medal", completed.Count, 3, Nth(completedDates, 3)),
            A("five-courses", "Chuyên gia học tập", "Hoàn thành 5 khóa học", "trophy", completed.Count, 5, Nth(completedDates, 5)),
            A("first-certificate", "Chứng chỉ đầu tiên", "Nhận chứng chỉ có mã xác minh đầu tiên", "award", certCount, 1, Nth(certDates, 1)),
            A("three-certificates", "Bộ sưu tập chứng chỉ", "Nhận 3 chứng chỉ", "badge-check", certCount, 3, Nth(certDates, 3)),
            A("perfect-score", "Điểm tuyệt đối", "Đạt 100% một bài kiểm tra", "star",
                attempts.Any(a => a.ScorePercent >= 100) ? 1 : 0, 1, attempts.Where(a => a.ScorePercent >= 100).Min(a => a.SubmittedAt)),
            A("quiz-master", "Vượt mọi thử thách", "Đạt 5 bài kiểm tra", "target", passedQuizzes, 5),
            A("ten-hours", "10 giờ học", "Tích lũy 10 giờ học (video và buổi học trực tuyến)", "clock", minutes / 60, 10),
            A("attendance", "Chuyên cần", "Tham dự 10 buổi học theo lịch", "calendar-check", attendance.Count, 10,
                attendance.Count >= 10 ? attendance.OrderBy(a => a.JoinedAt).ElementAt(9).JoinedAt : null),
            A("multi-field", "Đa lĩnh vực", "Hoàn thành khóa học ở 2 lĩnh vực khác nhau", "compass", categories, 2),
            A("reviewer", "Người góp ý", "Viết đánh giá cho khóa học đã học", "message-square", reviewCount, 1),
        };

        var areas = completed.GroupBy(c => (c.CategoryName, enrollments.First(e => e.CourseId == c.CourseId).CategorySlug))
            .Select(g => new SkillAreaDto(g.Key.CategoryName, g.Key.CategorySlug, g.Count(), g.Count(c => c.CertificateCode != null)))
            .OrderByDescending(a => a.Courses).ToList();

        var timeline = new List<TimelineItemDto>();
        foreach (var e in enrollments)
        {
            timeline.Add(new("Started", $"Bắt đầu học {e.Title}", $"/khoa-hoc/{e.Slug}", e.EnrolledAt));
            if (e.CompletedAt is { } done) timeline.Add(new("Completed", $"Hoàn thành {e.Title}", $"/khoa-hoc/{e.Slug}", done));
            if (e.CertificateAt is { } at) timeline.Add(new("Certificate", $"Nhận chứng chỉ {e.Title}", $"/xac-minh/{e.CertificateCode}", at));
        }
        foreach (var a in achievements.Where(a => a.Earned && a.EarnedAt is not null))
            timeline.Add(new("Achievement", $"Đạt thành tích \"{a.Title}\"", null, a.EarnedAt!.Value));

        return new PortfolioDto(u.Id, u.FullName, u.AvatarUrl, u.Headline, u.Bio, u.Location, SplitSkills(u.Skills), u.LearningGoals,
            u.WebsiteUrl, u.LinkedInUrl, u.GitHubUrl, u.FacebookUrl, u.CreatedAt, u.ProfileSlug, u.IsProfilePublic, isOwner, stats, achievements,
            completed, isOwner || includePrivate ? inProgress : [], areas, timeline.OrderByDescending(t => t.At).Take(20).ToList(),
            u.ProfileHiddenByAdmin, isOwner || includePrivate ? u.ProfileHiddenReason : null);
    }

    public async Task<Result<ProfileSettingsDto>> GetSettingsAsync(Guid userId, CancellationToken ct = default)
    {
        var u = await db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == userId, ct);
        if (u is null) return Error.NotFound("Không tìm thấy người dùng.");
        return new ProfileSettingsDto(u.ProfileSlug, u.ProfileSlug ?? Suggest(u.FullName, u.Id), u.IsProfilePublic, u.Location, SplitSkills(u.Skills),
            u.LearningGoals, u.WebsiteUrl, u.LinkedInUrl, u.GitHubUrl, u.FacebookUrl, u.ProfileHiddenByAdmin, u.ProfileHiddenReason);
    }

    public async Task<Result<PortfolioDto>> GetForAdminAsync(Guid userId, CancellationToken ct = default) =>
        await BuildAsync(userId, isOwner: false, ct, includePrivate: true) is { } p ? p : Error.NotFound("Không tìm thấy người dùng.");

    public async Task<Result> SetHiddenByAdminAsync(Guid userId, SetProfileHiddenRequest r, CancellationToken ct = default)
    {
        var u = await db.Users.FirstOrDefaultAsync(x => x.Id == userId, ct);
        if (u is null) return Result.Failure(Error.NotFound("Không tìm thấy người dùng."));
        if (r.Hidden && string.IsNullOrWhiteSpace(r.Reason)) return Result.Failure(Error.Validation("Ghi lý do ẩn hồ sơ để người dùng biết cần sửa gì."));
        u.ProfileHiddenByAdmin = r.Hidden;
        u.ProfileHiddenReason = r.Hidden ? r.Reason!.Trim()[..Math.Min(r.Reason.Trim().Length, 300)] : null;
        notifications.Add(u.Id, r.Hidden ? "Hồ sơ năng lực của bạn đã bị ẩn" : "Hồ sơ năng lực đã được hiện lại",
            r.Hidden ? $"Admin tạm ẩn hồ sơ năng lực công khai: {u.ProfileHiddenReason}. Hãy chỉnh sửa và liên hệ hỗ trợ để được xem xét lại."
                     : "Hồ sơ năng lực của bạn đã được hiện lại theo chế độ công khai bạn đã chọn.",
            NotificationType.System, "/tai-khoan?tab=nang-luc");
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<bool> IsSlugAvailableAsync(string slug, Guid userId, CancellationToken ct = default)
    {
        var key = slug.Trim().ToLowerInvariant();
        return SaveProfileSettingsRequestValidator.SlugPattern().IsMatch(key)
            && !await db.Users.AnyAsync(u => u.ProfileSlug == key && u.Id != userId, ct);
    }

    public async Task<Result<ProfileSettingsDto>> SaveSettingsAsync(Guid userId, SaveProfileSettingsRequest r, CancellationToken ct = default)
    {
        var u = await db.Users.FirstOrDefaultAsync(x => x.Id == userId, ct);
        if (u is null) return Error.NotFound("Không tìm thấy người dùng.");
        var slug = string.IsNullOrWhiteSpace(r.Slug) ? null : r.Slug.Trim().ToLowerInvariant();
        if (slug is not null && await db.Users.AnyAsync(x => x.ProfileSlug == slug && x.Id != userId, ct))
            return Error.Conflict("Đường dẫn hồ sơ này đã có người dùng. Hãy chọn đường dẫn khác.");

        static string? Clean(string? v) => string.IsNullOrWhiteSpace(v) ? null : v.Trim();
        u.ProfileSlug = slug;
        u.IsProfilePublic = r.IsPublic && slug is not null;
        u.Location = Clean(r.Location);
        u.LearningGoals = Clean(r.LearningGoals);
        var skills = (r.Skills ?? []).Select(s => s.Trim().Replace(";", ",")).Where(s => s.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase).Take(20).ToList();
        u.Skills = skills.Count == 0 ? null : string.Join(';', skills);
        u.WebsiteUrl = Clean(r.WebsiteUrl);
        u.LinkedInUrl = Clean(r.LinkedInUrl);
        u.GitHubUrl = Clean(r.GitHubUrl);
        u.FacebookUrl = Clean(r.FacebookUrl);
        await db.SaveChangesAsync(ct);
        return await GetSettingsAsync(userId, ct);
    }
}
