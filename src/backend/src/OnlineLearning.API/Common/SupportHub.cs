using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using OnlineLearning.Application.Features.Support;
using OnlineLearning.Domain.Constants;

namespace OnlineLearning.API.Common;

/// <summary>
/// Kênh realtime chat tư vấn (/hubs/support). Khách tham gia nhóm của phiên bằng mã bí mật; tư vấn viên (Admin) tham gia nhóm "agents".
/// Tin nhắn gửi qua REST (có kiểm tra dữ liệu); hub chỉ đẩy sự kiện và báo "đang nhập".
/// </summary>
public sealed class SupportHub(ISupportChatService chats) : Hub
{
    public const string Path = "/hubs/support";
    public const string Agents = "agents";
    public static string ChatGroup(Guid id) => $"chat:{id}";

    public async Task<bool> JoinChat(string key)
    {
        var id = await chats.ResolveKeyAsync(key, Context.ConnectionAborted);
        if (id is null) return false;
        await Groups.AddToGroupAsync(Context.ConnectionId, ChatGroup(id.Value));
        Context.Items["chatId"] = id.Value;
        return true;
    }

    public async Task VisitorTyping()
    {
        if (Context.Items.TryGetValue("chatId", out var v) && v is Guid id)
            await Clients.Group(Agents).SendAsync("typing", new { chatId = id, by = "visitor" });
    }

    [Authorize(Roles = Roles.Admin)]
    public Task JoinAgents() => Groups.AddToGroupAsync(Context.ConnectionId, Agents);

    [Authorize(Roles = Roles.Admin)]
    public Task AgentTyping(Guid chatId) => Clients.Group(ChatGroup(chatId)).SendAsync("typing", new { chatId, by = "agent" });
}

public sealed class SignalRSupportChatNotifier(IHubContext<SupportHub> hub) : ISupportChatNotifier
{
    public Task MessageAsync(SupportMessageDto message, CancellationToken ct = default) =>
        hub.Clients.Groups(SupportHub.ChatGroup(message.ChatId), SupportHub.Agents).SendAsync("message", message, ct);

    public async Task ChatUpdatedAsync(SupportChatSummaryDto chat, CancellationToken ct = default)
    {
        await hub.Clients.Group(SupportHub.Agents).SendAsync("chatUpdated", chat, ct);
        await hub.Clients.Group(SupportHub.ChatGroup(chat.Id)).SendAsync("status", new { chatId = chat.Id, status = chat.Status, agentName = chat.AssignedAgentName }, ct);
    }
}
