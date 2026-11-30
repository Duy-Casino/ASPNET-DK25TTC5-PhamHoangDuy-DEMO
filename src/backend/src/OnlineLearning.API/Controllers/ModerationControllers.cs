using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using OnlineLearning.API.Common;
using OnlineLearning.Application.Common.Models;
using OnlineLearning.Application.Features.Moderation;
using OnlineLearning.Application.Features.Profiles;
using OnlineLearning.Domain.Constants;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.API.Controllers;

/// <summary>Người dùng báo cáo vi phạm (hỏi đáp, tin nhắn, hồ sơ công khai).</summary>
[Route("api/reports")]
[Authorize]
[EnableRateLimiting(RateLimitPolicies.Chat)]
public sealed class ReportsController(IModerationService moderation) : ApiControllerBase
{
    [HttpPost]
    public async Task<IActionResult> Create(CreateReportRequest request, CancellationToken ct) =>
        FromResult(await moderation.ReportAsync(User.GetUserId(), request, ct));
}

/// <summary>Admin xử lý báo cáo vi phạm.</summary>
[Route("api/admin/content-reports")]
[Authorize(Roles = Roles.Admin)]
public sealed class AdminReportsController(IModerationService moderation) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<ContentReportDto>>> List([FromQuery] ReportStatus? status, [FromQuery] ReportTarget? type, [FromQuery] PagedQuery query, CancellationToken ct) =>
        Ok(await moderation.ListAsync(status, type, query, ct));

    [HttpPost("{id:guid}/resolve")]
    public async Task<IActionResult> Resolve(Guid id, ResolveReportRequest request, CancellationToken ct) =>
        FromResult(await moderation.ResolveAsync(id, User.GetUserId(), request, ct));
}

/// <summary>Admin xem và ẩn hồ sơ năng lực của người dùng.</summary>
[Route("api/admin/users/{userId:guid}")]
[Authorize(Roles = Roles.Admin)]
public sealed class AdminUserProfilesController(ILearnerProfileService profiles) : ApiControllerBase
{
    [HttpGet("portfolio")]
    public async Task<IActionResult> Portfolio(Guid userId, CancellationToken ct) => FromResult(await profiles.GetForAdminAsync(userId, ct));

    [HttpPut("profile-visibility")]
    public async Task<IActionResult> SetVisibility(Guid userId, SetProfileHiddenRequest request, CancellationToken ct) =>
        FromResult(await profiles.SetHiddenByAdminAsync(userId, request, ct));
}

/// <summary>Trang nội dung Admin sửa được (Giới thiệu, Chính sách).</summary>
[Route("api/pages")]
public sealed class SitePagesController(ISitePageService pages) : ApiControllerBase
{
    [HttpGet("{slug}")]
    public async Task<IActionResult> Get(string slug, CancellationToken ct) => FromResult(await pages.GetAsync(slug, ct));
}

[Route("api/admin/pages")]
[Authorize(Roles = Roles.Admin)]
public sealed class AdminSitePagesController(ISitePageService pages) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<SitePageDto>>> List(CancellationToken ct) => Ok(await pages.ListAsync(ct));

    [HttpPut("{slug}")]
    public async Task<IActionResult> Save(string slug, SaveSitePageRequest request, CancellationToken ct) =>
        FromResult(await pages.SaveAsync(slug, User.GetUserId(), request, ct));

    [HttpDelete("{slug}")]
    public async Task<IActionResult> Reset(string slug, CancellationToken ct) => FromResult(await pages.ResetAsync(slug, ct));
}
