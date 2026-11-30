using FluentValidation;
using Microsoft.EntityFrameworkCore;
using OnlineLearning.Application.Common.Helpers;
using OnlineLearning.Application.Common.Interfaces;
using OnlineLearning.Application.Common.Models;
using OnlineLearning.Application.Features.Notifications;
using OnlineLearning.Domain.Constants;
using OnlineLearning.Domain.Entities;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Application.Features.Moderation;

// =====================================================================
// Báo cáo vi phạm
// =====================================================================
public static class ReportReasons
{
    public static readonly IReadOnlyDictionary<string, string> Labels = new Dictionary<string, string>
    {
        ["Spam"] = "Spam, quảng cáo", ["Offensive"] = "Xúc phạm, quấy rối", ["Scam"] = "Lừa đảo",
        ["Privacy"] = "Lộ thông tin cá nhân", ["Other"] = "Lý do khác",
    };
}

public sealed record CreateReportRequest(ReportTarget TargetType, Guid TargetId, string Reason, string? Details);
public sealed record ResolveReportRequest(bool RemoveContent, string? Note);

public sealed record ContentReportDto(Guid Id, ReportTarget TargetType, Guid TargetId, string Reason, string? Details, string Snapshot, string? Link,
    ReportStatus Status, string? AdminNote, Guid ReporterId, string ReporterName, Guid? TargetUserId, string? TargetUserName, string? TargetUserEmail,
    int ReportsOnTarget, DateTime CreatedAt, DateTime? ResolvedAt);

public sealed class CreateReportRequestValidator : AbstractValidator<CreateReportRequest>
{
    public CreateReportRequestValidator()
    {
        RuleFor(x => x.TargetType).IsInEnum();
        RuleFor(x => x.Reason).Must(r => r is not null && ReportReasons.Labels.ContainsKey(r)).WithMessage("Chọn lý do báo cáo.");
        RuleFor(x => x.Details).MaximumLength(500);
        RuleFor(x => x.Details).Must(d => !string.IsNullOrWhiteSpace(d)).When(x => x.Reason == "Other").WithMessage("Mô tả vi phạm khi chọn \"Lý do khác\".");
    }
}

public interface IModerationService
{
    Task<Result> ReportAsync(Guid reporterId, CreateReportRequest request, CancellationToken ct = default);
    Task<PagedResult<ContentReportDto>> ListAsync(ReportStatus? status, ReportTarget? type, PagedQuery query, CancellationToken ct = default);
    Task<Result> ResolveAsync(Guid id, Guid adminId, ResolveReportRequest request, CancellationToken ct = default);
}

public sealed class ModerationService(IAppDbContext db, IDateTimeProvider clock, INotificationService notifications) : IModerationService
{
    private static string Cut(string s, int n = 1000) => s.Length <= n ? s : s[..(n - 1)] + "…";
    private static readonly Error NotFound = Error.NotFound("Không tìm thấy nội dung được báo cáo.");

    private async Task<(Guid AuthorId, string Snapshot, string? Link)?> ResolveTargetAsync(ReportTarget type, Guid id, Guid reporterId, CancellationToken ct)
    {
        switch (type)
        {
            case ReportTarget.LessonQuestion:
                var q = await db.LessonQuestions.AsNoTracking().Where(x => x.Id == id)
                    .Select(x => new { x.UserId, x.Content, x.LessonId, Slug = db.Courses.Where(c => c.Id == x.CourseId).Select(c => c.Slug).FirstOrDefault() }).FirstOrDefaultAsync(ct);
                return q is null ? null : (q.UserId, q.Content, $"/hoc/{q.Slug}/bai/{q.LessonId}");
            case ReportTarget.LessonAnswer:
                var a = await db.LessonAnswers.AsNoTracking().Where(x => x.Id == id)
                    .Select(x => new { x.UserId, x.Content, x.Question.LessonId, Slug = db.Courses.Where(c => c.Id == x.Question.CourseId).Select(c => c.Slug).FirstOrDefault() }).FirstOrDefaultAsync(ct);
                return a is null ? null : (a.UserId, a.Content, $"/hoc/{a.Slug}/bai/{a.LessonId}");
            case ReportTarget.Message:
                // Chỉ người trong cuộc trò chuyện mới báo cáo được tin nhắn
                var m = await db.Messages.AsNoTracking().Where(x => x.Id == id
                        && (x.Conversation.StudentId == reporterId || x.Conversation.InstructorId == reporterId))
                    .Select(x => new { x.SenderId, x.Body }).FirstOrDefaultAsync(ct);
                return m is null ? null : (m.SenderId, m.Body, null);
            case ReportTarget.Profile:
                var u = await db.Users.AsNoTracking().Where(x => x.Id == id && x.IsProfilePublic && !x.ProfileHiddenByAdmin)
                    .Select(x => new { x.Id, x.FullName, x.Headline, x.Bio, x.ProfileSlug }).FirstOrDefaultAsync(ct);
                return u is null ? null : (u.Id, $"{u.FullName}\n{u.Headline}\n{u.Bio}".Trim(), $"/ho-so/{u.ProfileSlug}");
            default:
                return null;
        }
    }

    public async Task<Result> ReportAsync(Guid reporterId, CreateReportRequest r, CancellationToken ct = default)
    {
        var target = await ResolveTargetAsync(r.TargetType, r.TargetId, reporterId, ct);
        if (target is null) return Result.Failure(NotFound);
        if (target.Value.AuthorId == reporterId) return Result.Failure(Error.Validation("Bạn không thể báo cáo nội dung của chính mình."));
        if (await db.ContentReports.AnyAsync(x => x.ReporterId == reporterId && x.TargetType == r.TargetType && x.TargetId == r.TargetId
                && x.Status == ReportStatus.Open, ct))
            return Result.Failure(Error.Conflict("Bạn đã báo cáo nội dung này, Admin đang xem xét."));

        db.ContentReports.Add(new ContentReport
        {
            ReporterId = reporterId, TargetType = r.TargetType, TargetId = r.TargetId, TargetUserId = target.Value.AuthorId, Reason = r.Reason,
            Details = string.IsNullOrWhiteSpace(r.Details) ? null : r.Details.Trim(), Snapshot = Cut(target.Value.Snapshot), Link = target.Value.Link,
            CreatedAt = clock.UtcNow,
        });
        await notifications.AddToRoleAsync(Roles.Admin, "Báo cáo vi phạm mới",
            $"{ReportReasons.Labels[r.Reason]}: {Cut(target.Value.Snapshot.Replace('\n', ' '), 100)}", NotificationType.System, "/quan-tri/bao-cao-vi-pham", ct);
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<PagedResult<ContentReportDto>> ListAsync(ReportStatus? status, ReportTarget? type, PagedQuery query, CancellationToken ct = default)
    {
        var q = db.ContentReports.AsNoTracking();
        if (status is { } s) q = q.Where(x => x.Status == s);
        if (type is { } t) q = q.Where(x => x.TargetType == t);
        var page = await q.OrderByDescending(x => x.CreatedAt)
            .Select(x => new
            {
                R = x, ReporterName = x.Reporter.FullName,
                Author = db.Users.Where(u => u.Id == x.TargetUserId).Select(u => new { u.FullName, u.Email }).FirstOrDefault(),
                Count = db.ContentReports.Count(o => o.TargetType == x.TargetType && o.TargetId == x.TargetId),
            })
            .ToPagedResultAsync(query.Page, query.PageSize, ct);
        var items = page.Items.Select(x => new ContentReportDto(x.R.Id, x.R.TargetType, x.R.TargetId, x.R.Reason, x.R.Details, x.R.Snapshot, x.R.Link,
            x.R.Status, x.R.AdminNote, x.R.ReporterId, x.ReporterName, x.R.TargetUserId, x.Author?.FullName, x.Author?.Email, x.Count,
            x.R.CreatedAt, x.R.ResolvedAt)).ToList();
        return new PagedResult<ContentReportDto>(items, page.Page, page.PageSize, page.TotalCount);
    }

    public async Task<Result> ResolveAsync(Guid id, Guid adminId, ResolveReportRequest r, CancellationToken ct = default)
    {
        var report = await db.ContentReports.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (report is null) return Result.Failure(Error.NotFound("Không tìm thấy báo cáo."));
        if (report.Status != ReportStatus.Open) return Result.Failure(Error.Conflict("Báo cáo này đã được xử lý."));
        var note = string.IsNullOrWhiteSpace(r.Note) ? null : Cut(r.Note.Trim(), 500);

        if (r.RemoveContent)
        {
            switch (report.TargetType)
            {
                case ReportTarget.LessonQuestion:
                    var q = await db.LessonQuestions.Include(x => x.Answers).FirstOrDefaultAsync(x => x.Id == report.TargetId, ct);
                    if (q is not null) { db.LessonAnswers.RemoveRange(q.Answers); db.LessonQuestions.Remove(q); }
                    break;
                case ReportTarget.LessonAnswer:
                    var a = await db.LessonAnswers.FirstOrDefaultAsync(x => x.Id == report.TargetId, ct);
                    if (a is not null) db.LessonAnswers.Remove(a);
                    break;
                case ReportTarget.Message:
                    var m = await db.Messages.FirstOrDefaultAsync(x => x.Id == report.TargetId, ct);
                    if (m is not null) m.IsHiddenByAdmin = true;
                    break;
                case ReportTarget.Profile:
                    var u = await db.Users.FirstOrDefaultAsync(x => x.Id == report.TargetId, ct);
                    if (u is not null) { u.ProfileHiddenByAdmin = true; u.ProfileHiddenReason = note ?? ReportReasons.Labels[report.Reason]; }
                    break;
            }
            if (report.TargetUserId is { } author)
                notifications.Add(author, "Nội dung của bạn đã bị gỡ",
                    $"Nội dung vi phạm quy định cộng đồng ({ReportReasons.Labels[report.Reason].ToLowerInvariant()}) đã được Admin gỡ.{(note is null ? "" : $" Ghi chú: {note}")}",
                    NotificationType.System, report.TargetType == ReportTarget.Profile ? "/tai-khoan?tab=nang-luc" : null);
        }

        // Xử lý mọi báo cáo đang mở cùng nội dung, báo cho từng người báo cáo
        var related = await db.ContentReports.Where(x => x.TargetType == report.TargetType && x.TargetId == report.TargetId && x.Status == ReportStatus.Open).ToListAsync(ct);
        foreach (var x in related)
        {
            x.Status = r.RemoveContent ? ReportStatus.Resolved : ReportStatus.Dismissed;
            x.AdminNote = note;
            x.ResolvedById = adminId;
            x.ResolvedAt = clock.UtcNow;
            notifications.Add(x.ReporterId, "Báo cáo của bạn đã được xử lý",
                r.RemoveContent ? "Cảm ơn bạn! Nội dung vi phạm đã được gỡ." : "Cảm ơn bạn! Admin đã xem xét và chưa thấy nội dung vi phạm quy định.",
                NotificationType.System);
        }
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }
}

// =====================================================================
// Trang nội dung (Giới thiệu, Chính sách)
// =====================================================================
public static class SitePages
{
    public static readonly IReadOnlyDictionary<string, string> Editable = new Dictionary<string, string>
    {
        ["gioi-thieu"] = "Giới thiệu", ["dieu-khoan"] = "Điều khoản sử dụng", ["hoan-tien"] = "Chính sách hoàn tiền", ["bao-mat"] = "Chính sách bảo mật",
    };
}

public sealed record SitePageDto(string Slug, string Title, string? ContentHtml, bool IsCustomized, DateTime? UpdatedAt);
public sealed record SaveSitePageRequest(string Title, string ContentHtml);

public sealed class SaveSitePageRequestValidator : AbstractValidator<SaveSitePageRequest>
{
    public SaveSitePageRequestValidator()
    {
        RuleFor(x => x.Title).Must(t => t is not null && t.Trim().Length >= 2).WithMessage("Nhập tiêu đề trang.").MaximumLength(200);
        RuleFor(x => x.ContentHtml).Must(c => c is not null && c.Trim().Length >= 20).WithMessage("Nội dung quá ngắn (ít nhất 20 ký tự).").MaximumLength(100_000);
    }
}

public interface ISitePageService
{
    Task<IReadOnlyList<SitePageDto>> ListAsync(CancellationToken ct = default);
    Task<Result<SitePageDto>> GetAsync(string slug, CancellationToken ct = default);
    Task<Result<SitePageDto>> SaveAsync(string slug, Guid adminId, SaveSitePageRequest request, CancellationToken ct = default);
    Task<Result> ResetAsync(string slug, CancellationToken ct = default);
}

public sealed class SitePageService(IAppDbContext db, IDateTimeProvider clock) : ISitePageService
{
    private static Error Unknown => Error.NotFound("Trang không tồn tại.");

    public async Task<IReadOnlyList<SitePageDto>> ListAsync(CancellationToken ct = default)
    {
        var saved = await db.SitePages.AsNoTracking().ToDictionaryAsync(p => p.Slug, ct);
        return SitePages.Editable.Select(kv => saved.TryGetValue(kv.Key, out var p)
            ? new SitePageDto(p.Slug, p.Title, p.ContentHtml, true, p.UpdatedAt)
            : new SitePageDto(kv.Key, kv.Value, null, false, null)).ToList();
    }

    public async Task<Result<SitePageDto>> GetAsync(string slug, CancellationToken ct = default)
    {
        if (!SitePages.Editable.TryGetValue(slug, out var title)) return Unknown;
        var p = await db.SitePages.AsNoTracking().FirstOrDefaultAsync(x => x.Slug == slug, ct);
        return p is null ? new SitePageDto(slug, title, null, false, null) : new SitePageDto(p.Slug, p.Title, p.ContentHtml, true, p.UpdatedAt);
    }

    public async Task<Result<SitePageDto>> SaveAsync(string slug, Guid adminId, SaveSitePageRequest r, CancellationToken ct = default)
    {
        if (!SitePages.Editable.ContainsKey(slug)) return Unknown;
        var p = await db.SitePages.FirstOrDefaultAsync(x => x.Slug == slug, ct);
        if (p is null) { p = new SitePage { Slug = slug }; db.SitePages.Add(p); }
        p.Title = r.Title.Trim();
        p.ContentHtml = ContentSanitizer.SanitizeHtml(r.ContentHtml) ?? "";
        p.UpdatedAt = clock.UtcNow;
        p.UpdatedById = adminId;
        await db.SaveChangesAsync(ct);
        return new SitePageDto(p.Slug, p.Title, p.ContentHtml, true, p.UpdatedAt);
    }

    public async Task<Result> ResetAsync(string slug, CancellationToken ct = default)
    {
        if (!SitePages.Editable.ContainsKey(slug)) return Result.Failure(Unknown);
        await db.SitePages.Where(x => x.Slug == slug).ExecuteDeleteAsync(ct);
        return Result.Success();
    }
}
