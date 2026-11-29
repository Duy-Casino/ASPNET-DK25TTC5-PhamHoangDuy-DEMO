using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using OnlineLearning.Application.Common.Interfaces;
using OnlineLearning.Domain.Constants;

namespace OnlineLearning.API.Common;

/// <summary>
/// Kênh realtime thông báo (/hubs/notifications). Mỗi người dùng đã đăng nhập vào nhóm riêng của mình; Admin thêm nhóm "admins"
/// để nhận tín hiệu cập nhật số việc cần xử lý.
/// </summary>
[Authorize]
public sealed class NotificationHub : Hub
{
    public const string Path = "/hubs/notifications";
    public const string Admins = "admins";
    public static string UserGroup(Guid id) => $"user:{id}";

    public override async Task OnConnectedAsync()
    {
        if (Guid.TryParse(Context.User?.FindFirst("sub")?.Value, out var id))
            await Groups.AddToGroupAsync(Context.ConnectionId, UserGroup(id));
        if (Context.User?.IsInRole(Roles.Admin) == true)
            await Groups.AddToGroupAsync(Context.ConnectionId, Admins);
        await base.OnConnectedAsync();
    }
}

public sealed class SignalRNotificationPublisher(IHubContext<NotificationHub> hub) : INotificationPublisher
{
    public async Task PublishAsync(IReadOnlyList<PublishedNotification> items, CancellationToken ct = default)
    {
        await Task.WhenAll(items.Select(n => hub.Clients.Group(NotificationHub.UserGroup(n.UserId)).SendAsync("notification",
            new { n.Id, n.Title, n.Message, n.Type, n.Link, IsRead = false, n.CreatedAt }, ct)));
        // Admin cập nhật lại số việc cần xử lý (khóa chờ duyệt, hoàn tiền, chat tư vấn...)
        await hub.Clients.Group(NotificationHub.Admins).SendAsync("pendingChanged", ct);
    }
}
