using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using OnlineLearning.API.Common;
using OnlineLearning.Application.Common.Interfaces;
using OnlineLearning.Application.Features.Support;
using OnlineLearning.Domain.Constants;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.API.Controllers;

/// <summary>Chat tư vấn phía khách: không cần đăng nhập, xác định phiên bằng mã bí mật trong header X-Support-Key.</summary>
[Route("api/support-chat")]
[EnableRateLimiting(RateLimitPolicies.Chat)]
public sealed class SupportChatController(ISupportChatService chats, ICurrentUser currentUser) : ApiControllerBase
{
    private string Key => Request.Headers["X-Support-Key"].ToString();

    [HttpPost]
    public async Task<IActionResult> Start(StartSupportChatRequest request, CancellationToken ct) =>
        FromResult(await chats.StartAsync(request, currentUser.UserId, ct));

    [HttpGet]
    public async Task<IActionResult> Current(CancellationToken ct) => FromResult(await chats.GetForVisitorAsync(Key, ct));

    [HttpPost("messages")]
    public async Task<IActionResult> Send(SupportMessageRequest request, CancellationToken ct) => FromResult(await chats.VisitorSendAsync(Key, request.Body, ct));

    [HttpPost("read")]
    public async Task<IActionResult> Read(CancellationToken ct) => FromResult(await chats.VisitorReadAsync(Key, ct));

    [HttpPost("close")]
    public async Task<IActionResult> Close(CancellationToken ct) => FromResult(await chats.VisitorCloseAsync(Key, ct));
}

/// <summary>Số việc Admin cần xử lý (huy hiệu trong menu quản trị, cập nhật realtime qua tín hiệu "pendingChanged").</summary>
[Route("api/admin/pending-counts")]
[Authorize(Roles = Roles.Admin)]
public sealed class AdminPendingController(OnlineLearning.Application.Features.Admin.IAdminPendingService pending) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<OnlineLearning.Application.Features.Admin.AdminPendingCountsDto>> Get(CancellationToken ct) => Ok(await pending.GetAsync(ct));
}

/// <summary>Chat tư vấn phía tư vấn viên (Admin).</summary>
[Route("api/admin/support-chats")]
[Authorize(Roles = Roles.Admin)]
public sealed class AdminSupportChatsController(ISupportChatService chats) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<SupportChatSummaryDto>>> List([FromQuery] SupportChatStatus? status, [FromQuery] string? keyword, CancellationToken ct) =>
        Ok(await chats.ListAsync(status, keyword, ct));

    [HttpGet("unread-count")]
    public async Task<ActionResult<object>> Unread(CancellationToken ct) => Ok(new { count = await chats.UnreadCountAsync(ct) });

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct) => FromResult(await chats.GetAsync(id, ct));

    [HttpPost("{id:guid}/messages")]
    public async Task<IActionResult> Send(Guid id, SupportMessageRequest request, CancellationToken ct) =>
        FromResult(await chats.AgentSendAsync(id, User.GetUserId(), request.Body, ct));

    [HttpPost("{id:guid}/close")]
    public async Task<IActionResult> Close(Guid id, CancellationToken ct) => FromResult(await chats.SetStatusAsync(id, User.GetUserId(), true, ct));

    [HttpPost("{id:guid}/reopen")]
    public async Task<IActionResult> Reopen(Guid id, CancellationToken ct) => FromResult(await chats.SetStatusAsync(id, User.GetUserId(), false, ct));
}
