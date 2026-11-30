using Microsoft.EntityFrameworkCore;
using OnlineLearning.Application.Common.Interfaces;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Application.Features.Admin;

/// <summary>Số việc Admin cần xử lý, hiện thành huy hiệu trong menu quản trị.</summary>
public sealed record AdminPendingCountsDto(int CoursesPendingReview, int InstructorApplications, int Organizations, int RefundRequests,
    int PayoutRequests, int SupportRequests, int SupportChats, int Reports = 0)
{
    public int Total => CoursesPendingReview + InstructorApplications + Organizations + RefundRequests + PayoutRequests + SupportRequests + SupportChats + Reports;
}

public interface IAdminPendingService
{
    Task<AdminPendingCountsDto> GetAsync(CancellationToken ct = default);
}

public sealed class AdminPendingService(IAppDbContext db) : IAdminPendingService
{
    public async Task<AdminPendingCountsDto> GetAsync(CancellationToken ct = default) => new(
        await db.Courses.CountAsync(c => c.Status == CourseStatus.Pending && !c.IsDeleted, ct),
        await db.InstructorApplications.CountAsync(a => a.Status == InstructorApplicationStatus.Pending, ct),
        await db.Organizations.CountAsync(o => o.Status == OrganizationStatus.Pending, ct),
        await db.RefundRequests.CountAsync(r => r.Status == RefundRequestStatus.Pending, ct),
        await db.InstructorPayouts.CountAsync(p => p.Status == PayoutStatus.Requested, ct),
        await db.LearningSupportRequests.CountAsync(r => r.Status == SupportRequestStatus.Open, ct),
        await db.SupportChats.CountAsync(c => c.Status == SupportChatStatus.Open && c.UnreadByAgent > 0, ct),
        await db.ContentReports.CountAsync(r => r.Status == ReportStatus.Open, ct));
}
