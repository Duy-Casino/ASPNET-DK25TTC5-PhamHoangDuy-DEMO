using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OnlineLearning.API.Common;
using OnlineLearning.Application.Common.Models;
using OnlineLearning.Application.Features.Organizations;
using OnlineLearning.Application.Features.Revenue;
using OnlineLearning.Domain.Constants;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.API.Controllers;

/// <summary>Trang công khai của đơn vị liên kết (trung tâm, trường, doanh nghiệp).</summary>
[Route("api/organizations")]
public sealed class OrganizationsController(IOrganizationService service) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<OrganizationCardDto>>> List([FromQuery] OrganizationQuery query, CancellationToken ct) =>
        Ok(await service.ListPublicAsync(query, ct));

    [HttpGet("{slug}")]
    public async Task<IActionResult> Get(string slug, CancellationToken ct) => FromResult(await service.GetPublicAsync(slug, ct));
}

/// <summary>Người dùng đăng ký đơn vị, xem đơn vị mình tham gia, nhận/từ chối lời mời.</summary>
[Route("api/organizations/me")]
[Authorize]
public sealed class MyOrganizationsController(IOrganizationService service) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<MyOrganizationDto>>> Mine(CancellationToken ct) => Ok(await service.MineAsync(User.GetUserId(), ct));

    [HttpPost]
    public async Task<IActionResult> Apply(SaveOrganizationRequest request, CancellationToken ct) =>
        FromResult(await service.ApplyAsync(User.GetUserId(), request, ct));

    [HttpGet("invitations")]
    public async Task<ActionResult<IReadOnlyList<OrganizationInvitationDto>>> Invitations(CancellationToken ct) =>
        Ok(await service.MyInvitationsAsync(User.GetUserId(), ct));

    [HttpPost("invitations/{id:guid}/accept")]
    public async Task<IActionResult> Accept(Guid id, CancellationToken ct) => FromResult(await service.AcceptInvitationAsync(User.GetUserId(), id, ct));

    [HttpPost("invitations/{id:guid}/decline")]
    public async Task<IActionResult> Decline(Guid id, CancellationToken ct) => FromResult(await service.DeclineInvitationAsync(User.GetUserId(), id, ct));

    [HttpPost("{organizationId:guid}/leave")]
    public async Task<IActionResult> Leave(Guid organizationId, CancellationToken ct) => FromResult(await service.LeaveAsync(User.GetUserId(), organizationId, ct));
}

/// <summary>Khu vực quản lý đơn vị: dành cho Chủ đơn vị và Quản lý (kiểm tra vai trò trong đơn vị ở tầng dịch vụ).</summary>
[Route("api/organizations/{organizationId:guid}/manage")]
[Authorize]
public sealed class OrganizationManageController(IOrganizationService service, IRevenueService revenue) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Dashboard(Guid organizationId, CancellationToken ct) =>
        FromResult(await service.GetDashboardAsync(organizationId, User.GetUserId(), ct));

    [HttpPut("profile")]
    public async Task<IActionResult> UpdateProfile(Guid organizationId, SaveOrganizationRequest request, CancellationToken ct) =>
        FromResult(await service.UpdateProfileAsync(organizationId, User.GetUserId(), request, ct));

    [HttpGet("members")]
    public async Task<IActionResult> Members(Guid organizationId, CancellationToken ct) =>
        FromResult(await service.ListMembersAsync(organizationId, User.GetUserId(), ct));

    [HttpPost("invitations")]
    public async Task<IActionResult> Invite(Guid organizationId, InviteMemberRequest request, CancellationToken ct) =>
        FromResult(await service.InviteAsync(organizationId, User.GetUserId(), request, ct));

    [HttpDelete("invitations/{invitationId:guid}")]
    public async Task<IActionResult> Revoke(Guid organizationId, Guid invitationId, CancellationToken ct) =>
        FromResult(await service.RevokeInvitationAsync(organizationId, User.GetUserId(), invitationId, ct));

    [HttpPut("members/{userId:guid}")]
    public async Task<IActionResult> UpdateMember(Guid organizationId, Guid userId, UpdateMemberRequest request, CancellationToken ct) =>
        FromResult(await service.UpdateMemberAsync(organizationId, User.GetUserId(), userId, request, ct));

    /// <summary>Xóa thành viên; trả về số khóa học của họ được chuyển về khóa tự bán.</summary>
    [HttpDelete("members/{userId:guid}")]
    public async Task<IActionResult> RemoveMember(Guid organizationId, Guid userId, CancellationToken ct)
    {
        var result = await service.RemoveMemberAsync(organizationId, User.GetUserId(), userId, ct);
        return result.IsFailure ? Problem(result.Error!) : Ok(new { detachedCourses = result.Value });
    }

    [HttpGet("courses")]
    public async Task<IActionResult> Courses(Guid organizationId, CancellationToken ct) =>
        FromResult(await service.ListCoursesAsync(organizationId, User.GetUserId(), ct));

    [HttpPost("courses/{courseId:guid}/detach")]
    public async Task<IActionResult> DetachCourse(Guid organizationId, Guid courseId, CancellationToken ct) =>
        FromResult(await service.DetachCourseAsync(organizationId, User.GetUserId(), courseId, ct));

    // ----- Doanh thu và rút tiền của đơn vị -----
    private async Task<IActionResult?> DenyUnlessManagerAsync(Guid organizationId, CancellationToken ct) =>
        await service.RoleOfAsync(organizationId, User.GetUserId(), ct) switch
        {
            OrganizationRole.Owner or OrganizationRole.Manager => null,
            null => Problem(Error.NotFound("Không tìm thấy đơn vị.")),
            _ => Problem(Error.Forbidden("Chỉ Chủ đơn vị hoặc Quản lý được xem doanh thu của đơn vị.")),
        };

    [HttpGet("earnings/summary")]
    public async Task<IActionResult> Summary(Guid organizationId, CancellationToken ct) =>
        await DenyUnlessManagerAsync(organizationId, ct) ?? Ok(await revenue.GetOrganizationSummaryAsync(organizationId, ct));

    [HttpGet("earnings")]
    public async Task<IActionResult> Earnings(Guid organizationId, [FromQuery] EarningQuery query, CancellationToken ct) =>
        await DenyUnlessManagerAsync(organizationId, ct) ?? Ok(await revenue.ListOrganizationEarningsAsync(organizationId, query, ct));

    [HttpGet("payouts")]
    public async Task<IActionResult> Payouts(Guid organizationId, [FromQuery] PagedQuery query, CancellationToken ct) =>
        await DenyUnlessManagerAsync(organizationId, ct) ?? Ok(await revenue.ListOrganizationPayoutsAsync(organizationId, query, ct));

    /// <summary>Chỉ Chủ đơn vị gửi yêu cầu rút tiền về tài khoản của đơn vị.</summary>
    [HttpPost("payouts")]
    public async Task<IActionResult> RequestPayout(Guid organizationId, RequestPayoutRequest request, CancellationToken ct)
    {
        var role = await service.RoleOfAsync(organizationId, User.GetUserId(), ct);
        if (role is null) return Problem(Error.NotFound("Không tìm thấy đơn vị."));
        if (role != OrganizationRole.Owner) return Problem(Error.Forbidden("Chỉ Chủ đơn vị được yêu cầu rút tiền."));
        return FromResult(await revenue.RequestOrganizationPayoutAsync(organizationId, User.GetUserId(), request, ct));
    }

    [HttpPost("payouts/{payoutId:guid}/cancel")]
    public async Task<IActionResult> CancelPayout(Guid organizationId, Guid payoutId, CancellationToken ct)
    {
        var role = await service.RoleOfAsync(organizationId, User.GetUserId(), ct);
        if (role != OrganizationRole.Owner) return Problem(role is null ? Error.NotFound("Không tìm thấy đơn vị.") : Error.Forbidden("Chỉ Chủ đơn vị được hủy yêu cầu rút tiền."));
        return FromResult(await revenue.CancelOrganizationPayoutAsync(organizationId, payoutId, ct));
    }
}

/// <summary>Giảng viên đưa khóa học của mình vào đơn vị đang tham gia.</summary>
[Route("api/instructor/courses")]
[Authorize(Roles = Roles.Instructor)]
public sealed class InstructorCourseOrganizationController(IOrganizationService service) : ApiControllerBase
{
    [HttpPut("{courseId:guid}/organization")]
    public async Task<IActionResult> Set(Guid courseId, SetCourseOrganizationRequest request, CancellationToken ct) =>
        FromResult(await service.SetCourseOrganizationAsync(User.GetUserId(), courseId, request.OrganizationId, ct));
}

/// <summary>Admin duyệt, từ chối, tạm ngừng đơn vị và đặt tỷ lệ chia doanh thu riêng.</summary>
[Route("api/admin/organizations")]
[Authorize(Roles = Roles.Admin)]
public sealed class AdminOrganizationsController(IOrganizationService service) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<AdminOrganizationDto>>> List([FromQuery] AdminOrganizationQuery query, CancellationToken ct) =>
        Ok(await service.ListAdminAsync(query, ct));

    [HttpPost("{id:guid}/approve")]
    public async Task<IActionResult> Approve(Guid id, ApproveOrganizationRequest request, CancellationToken ct) =>
        FromResult(await service.ApproveAsync(User.GetUserId(), id, request, ct));

    [HttpPost("{id:guid}/reject")]
    public async Task<IActionResult> Reject(Guid id, OrganizationNoteRequest request, CancellationToken ct) =>
        FromResult(await service.RejectAsync(User.GetUserId(), id, request.AdminNote, ct));

    [HttpPost("{id:guid}/suspend")]
    public async Task<IActionResult> Suspend(Guid id, OrganizationNoteRequest request, CancellationToken ct) =>
        FromResult(await service.SuspendAsync(User.GetUserId(), id, request.AdminNote, ct));

    [HttpPost("{id:guid}/reactivate")]
    public async Task<IActionResult> Reactivate(Guid id, CancellationToken ct) => FromResult(await service.ReactivateAsync(User.GetUserId(), id, ct));

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Detail(Guid id, CancellationToken ct) => FromResult(await service.GetAdminDetailAsync(id, ct));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, AdminUpdateOrganizationRequest request, CancellationToken ct) =>
        FromResult(await service.AdminUpdateAsync(User.GetUserId(), id, request, ct));

    [HttpPost("{id:guid}/owner")]
    public async Task<IActionResult> TransferOwner(Guid id, TransferOwnerRequest request, CancellationToken ct) =>
        FromResult(await service.TransferOwnerAsync(User.GetUserId(), id, request, ct));

    [HttpPut("{id:guid}/share")]
    public async Task<IActionResult> SetShare(Guid id, SetOrganizationShareRequest request, CancellationToken ct) =>
        FromResult(await service.SetShareAsync(User.GetUserId(), id, request.RevenueSharePercent, ct));
}
