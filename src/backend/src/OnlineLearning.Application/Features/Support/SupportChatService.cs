using System.Security.Cryptography;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using OnlineLearning.Application.Common.Interfaces;
using OnlineLearning.Application.Common.Models;
using OnlineLearning.Domain.Entities;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Application.Features.Support;

/// <summary>Kênh liên hệ và chat tư vấn (mục "Support"; Admin chỉnh trong Cài đặt, có hiệu lực ngay).</summary>
public sealed class SupportOptions
{
    public const string SectionName = "Support";
    public string? Hotline { get; set; }
    /// <summary>Số điện thoại hoặc ID Zalo Official Account (mở https://zalo.me/...).</summary>
    public string? Zalo { get; set; }
    /// <summary>Tên người dùng hoặc ID Fanpage Facebook (mở https://m.me/...).</summary>
    public string? FacebookPage { get; set; }
    public bool LiveChatEnabled { get; set; } = true;
    public string? WorkingHours { get; set; }
    public string WelcomeMessage { get; set; } = "Cảm ơn bạn đã liên hệ EduViet! Tư vấn viên sẽ trả lời trong ít phút.";
}

public sealed record SupportMessageDto(Guid Id, Guid ChatId, SupportSender Sender, string? AgentName, string Body, DateTime CreatedAt);

public sealed record VisitorChatDto(Guid Id, string Key, SupportChatStatus Status, string VisitorName, string? AgentName,
    int UnreadByVisitor, IReadOnlyList<SupportMessageDto> Messages);

public sealed record SupportChatSummaryDto(Guid Id, string VisitorName, string? VisitorContact, Guid? UserId, string? UserEmail, SupportChatStatus Status,
    string? LastMessagePreview, DateTime LastMessageAt, int UnreadByAgent, string? AssignedAgentName, string? PageUrl, DateTime CreatedAt);

public sealed record AgentChatDto(SupportChatSummaryDto Chat, IReadOnlyList<SupportMessageDto> Messages);

public sealed record StartSupportChatRequest(string? Name, string? Contact, string Message, string? PageUrl);
public sealed record SupportMessageRequest(string Body);

public sealed class StartSupportChatRequestValidator : AbstractValidator<StartSupportChatRequest>
{
    public StartSupportChatRequestValidator()
    {
        RuleFor(x => x.Name).MaximumLength(100);
        RuleFor(x => x.Contact).MaximumLength(150);
        RuleFor(x => x.PageUrl).MaximumLength(300);
        RuleFor(x => x.Message).Must(m => m is not null && m.Trim().Length >= 2).WithMessage("Nhập nội dung cần tư vấn.").MaximumLength(1000);
    }
}

public sealed class SupportMessageRequestValidator : AbstractValidator<SupportMessageRequest>
{
    public SupportMessageRequestValidator() =>
        RuleFor(x => x.Body).Must(m => m is not null && m.Trim().Length >= 1).WithMessage("Nhập tin nhắn.").MaximumLength(1000);
}

/// <summary>Đẩy sự kiện realtime (triển khai bằng SignalR ở tầng API).</summary>
public interface ISupportChatNotifier
{
    /// <summary>Tin nhắn mới: gửi tới khách của phiên và các tư vấn viên.</summary>
    Task MessageAsync(SupportMessageDto message, CancellationToken ct = default);
    /// <summary>Phiên thay đổi (tin mới, đóng, mở lại, nhận xử lý): cập nhật danh sách của tư vấn viên và trạng thái phía khách.</summary>
    Task ChatUpdatedAsync(SupportChatSummaryDto chat, CancellationToken ct = default);
}

public interface ISupportChatService
{
    Task<Result<VisitorChatDto>> StartAsync(StartSupportChatRequest request, Guid? userId, CancellationToken ct = default);
    Task<Result<VisitorChatDto>> GetForVisitorAsync(string key, CancellationToken ct = default);
    Task<Result<SupportMessageDto>> VisitorSendAsync(string key, string body, CancellationToken ct = default);
    Task<Result> VisitorReadAsync(string key, CancellationToken ct = default);
    Task<Result> VisitorCloseAsync(string key, CancellationToken ct = default);
    /// <summary>Id phiên ứng với mã bí mật (để tham gia kênh realtime); null nếu không hợp lệ.</summary>
    Task<Guid?> ResolveKeyAsync(string key, CancellationToken ct = default);

    Task<IReadOnlyList<SupportChatSummaryDto>> ListAsync(SupportChatStatus? status, string? keyword, CancellationToken ct = default);
    Task<Result<AgentChatDto>> GetAsync(Guid id, CancellationToken ct = default);
    Task<Result<SupportMessageDto>> AgentSendAsync(Guid id, Guid agentId, string body, CancellationToken ct = default);
    Task<Result> SetStatusAsync(Guid id, Guid agentId, bool close, CancellationToken ct = default);
    Task<int> UnreadCountAsync(CancellationToken ct = default);
}

public sealed class SupportChatService(IAppDbContext db, IDateTimeProvider clock, IOptionsSnapshot<SupportOptions> options, ISupportChatNotifier notifier,
    Notifications.INotificationService notifications)
    : ISupportChatService
{
    private static readonly Error ChatNotFound = Error.NotFound("Không tìm thấy cuộc trò chuyện.");

    private static string Preview(string body) => body.Length <= 120 ? body : body[..117] + "...";

    private IQueryable<SupportChat> WithPeople => db.SupportChats.Include(c => c.User).Include(c => c.AssignedAgent);

    private static SupportChatSummaryDto Summary(SupportChat c) => new(c.Id, c.VisitorName, c.VisitorContact, c.UserId, c.User?.Email, c.Status,
        c.LastMessagePreview, c.LastMessageAt, c.UnreadByAgent, c.AssignedAgent?.FullName, c.PageUrl, c.CreatedAt);

    private async Task<List<SupportMessageDto>> MessagesAsync(Guid chatId, CancellationToken ct) =>
        await db.SupportChatMessages.AsNoTracking().Where(m => m.ChatId == chatId).OrderBy(m => m.CreatedAt)
            .Select(m => new SupportMessageDto(m.Id, m.ChatId, m.Sender, m.Agent != null ? m.Agent.FullName : null, m.Body, m.CreatedAt))
            .ToListAsync(ct);

    private async Task<VisitorChatDto> VisitorViewAsync(SupportChat c, CancellationToken ct) =>
        new(c.Id, c.VisitorKey, c.Status, c.VisitorName, c.AssignedAgent?.FullName, c.UnreadByVisitor, await MessagesAsync(c.Id, ct));

    private SupportChatMessage Add(SupportChat chat, SupportSender sender, string body, Guid? agentId = null)
    {
        var now = clock.UtcNow;
        var m = new SupportChatMessage { ChatId = chat.Id, Sender = sender, Body = body.Trim(), AgentId = agentId, CreatedAt = now };
        db.SupportChatMessages.Add(m);
        if (sender != SupportSender.System)
        {
            chat.LastMessageAt = now;
            chat.LastMessagePreview = Preview(m.Body);
        }
        if (sender == SupportSender.Visitor) chat.UnreadByAgent++;
        if (sender == SupportSender.Agent) chat.UnreadByVisitor++;
        return m;
    }

    private async Task PushAsync(SupportChat chat, SupportChatMessage? message, string? agentName, CancellationToken ct)
    {
        if (message is not null)
            await notifier.MessageAsync(new SupportMessageDto(message.Id, chat.Id, message.Sender, agentName, message.Body, message.CreatedAt), ct);
        await notifier.ChatUpdatedAsync(Summary(chat), ct);
    }

    public async Task<Result<VisitorChatDto>> StartAsync(StartSupportChatRequest request, Guid? userId, CancellationToken ct = default)
    {
        var o = options.Value;
        if (!o.LiveChatEnabled) return Error.Conflict("Chat tư vấn đang tạm tắt. Vui lòng gọi hotline hoặc nhắn qua Zalo, Fanpage.");

        AppUser? user = userId is { } uid ? await db.Users.FirstOrDefaultAsync(u => u.Id == uid, ct) : null;
        var name = user?.FullName ?? request.Name?.Trim();
        if (string.IsNullOrWhiteSpace(name) || name.Length < 2) return Error.Validation("Nhập tên để tư vấn viên tiện xưng hô.");

        // Người đã đăng nhập: tiếp tục phiên đang mở thay vì tạo phiên mới
        var chat = user is null ? null : await WithPeople.FirstOrDefaultAsync(c => c.UserId == user.Id && c.Status == SupportChatStatus.Open, ct);
        var isNew = chat is null;
        if (chat is null)
        {
            chat = new SupportChat
            {
                Id = Guid.NewGuid(),
                VisitorKey = Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant(),
                UserId = user?.Id,
                VisitorName = name,
                VisitorContact = string.IsNullOrWhiteSpace(request.Contact) ? user?.Email : request.Contact.Trim(),
                PageUrl = request.PageUrl?.Trim(),
                CreatedAt = clock.UtcNow,
                LastMessageAt = clock.UtcNow,
            };
            db.SupportChats.Add(chat);
        }
        var msg = Add(chat, SupportSender.Visitor, request.Message);
        if (isNew)
        {
            Add(chat, SupportSender.System, o.WelcomeMessage + (string.IsNullOrWhiteSpace(o.WorkingHours) ? "" : $" Giờ làm việc: {o.WorkingHours}."));
            await notifications.AddToRoleAsync(Domain.Constants.Roles.Admin, "Khách mới chat tư vấn", $"{name}: {Preview(request.Message.Trim())}",
                NotificationType.Message, "/quan-tri/chat-tu-van", ct);
        }
        await db.SaveChangesAsync(ct);
        await PushAsync(chat, msg, null, ct);
        return await VisitorViewAsync(chat, ct);
    }

    private Task<SupportChat?> ByKeyAsync(string key, CancellationToken ct) =>
        string.IsNullOrWhiteSpace(key) || key.Length > 64 ? Task.FromResult<SupportChat?>(null) : WithPeople.FirstOrDefaultAsync(c => c.VisitorKey == key, ct);

    public async Task<Result<VisitorChatDto>> GetForVisitorAsync(string key, CancellationToken ct = default) =>
        await ByKeyAsync(key, ct) is { } chat ? await VisitorViewAsync(chat, ct) : ChatNotFound;

    public async Task<Guid?> ResolveKeyAsync(string key, CancellationToken ct = default) => (await ByKeyAsync(key, ct))?.Id;

    public async Task<Result<SupportMessageDto>> VisitorSendAsync(string key, string body, CancellationToken ct = default)
    {
        var chat = await ByKeyAsync(key, ct);
        if (chat is null) return ChatNotFound;
        if (!options.Value.LiveChatEnabled) return Error.Conflict("Chat tư vấn đang tạm tắt. Vui lòng gọi hotline hoặc nhắn qua Zalo, Fanpage.");
        if (chat.Status == SupportChatStatus.Closed)
        {
            chat.Status = SupportChatStatus.Open;
            chat.ClosedAt = null;
        }
        var msg = Add(chat, SupportSender.Visitor, body);
        await db.SaveChangesAsync(ct);
        await PushAsync(chat, msg, null, ct);
        return new SupportMessageDto(msg.Id, chat.Id, msg.Sender, null, msg.Body, msg.CreatedAt);
    }

    public async Task<Result> VisitorReadAsync(string key, CancellationToken ct = default)
    {
        var chat = await ByKeyAsync(key, ct);
        if (chat is null) return Result.Failure(ChatNotFound);
        if (chat.UnreadByVisitor == 0) return Result.Success();
        chat.UnreadByVisitor = 0;
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result> VisitorCloseAsync(string key, CancellationToken ct = default)
    {
        var chat = await ByKeyAsync(key, ct);
        if (chat is null) return Result.Failure(ChatNotFound);
        if (chat.Status == SupportChatStatus.Closed) return Result.Success();
        chat.Status = SupportChatStatus.Closed;
        chat.ClosedAt = clock.UtcNow;
        var msg = Add(chat, SupportSender.System, "Khách đã kết thúc cuộc trò chuyện.");
        await db.SaveChangesAsync(ct);
        await PushAsync(chat, msg, null, ct);
        return Result.Success();
    }

    public async Task<IReadOnlyList<SupportChatSummaryDto>> ListAsync(SupportChatStatus? status, string? keyword, CancellationToken ct = default)
    {
        var q = WithPeople.AsNoTracking();
        if (status is { } s) q = q.Where(c => c.Status == s);
        if (!string.IsNullOrWhiteSpace(keyword))
        {
            var kw = keyword.Trim();
            q = q.Where(c => c.VisitorName.Contains(kw) || (c.VisitorContact != null && c.VisitorContact.Contains(kw))
                || (c.LastMessagePreview != null && c.LastMessagePreview.Contains(kw)));
        }
        var list = await q.OrderByDescending(c => c.UnreadByAgent > 0).ThenByDescending(c => c.LastMessageAt).Take(100).ToListAsync(ct);
        return list.Select(Summary).ToList();
    }

    public async Task<Result<AgentChatDto>> GetAsync(Guid id, CancellationToken ct = default)
    {
        var chat = await WithPeople.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (chat is null) return ChatNotFound;
        if (chat.UnreadByAgent > 0)
        {
            chat.UnreadByAgent = 0;
            await db.SaveChangesAsync(ct);
            await notifier.ChatUpdatedAsync(Summary(chat), ct);
        }
        return new AgentChatDto(Summary(chat), await MessagesAsync(id, ct));
    }

    public async Task<Result<SupportMessageDto>> AgentSendAsync(Guid id, Guid agentId, string body, CancellationToken ct = default)
    {
        var chat = await WithPeople.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (chat is null) return ChatNotFound;
        var agent = await db.Users.FirstAsync(u => u.Id == agentId, ct);
        if (chat.AssignedAgentId is null) { chat.AssignedAgentId = agentId; chat.AssignedAgent = agent; }
        if (chat.Status == SupportChatStatus.Closed) { chat.Status = SupportChatStatus.Open; chat.ClosedAt = null; }
        chat.UnreadByAgent = 0;
        var msg = Add(chat, SupportSender.Agent, body, agentId);
        await db.SaveChangesAsync(ct);
        await PushAsync(chat, msg, agent.FullName, ct);
        return new SupportMessageDto(msg.Id, chat.Id, msg.Sender, agent.FullName, msg.Body, msg.CreatedAt);
    }

    public async Task<Result> SetStatusAsync(Guid id, Guid agentId, bool close, CancellationToken ct = default)
    {
        var chat = await WithPeople.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (chat is null) return Result.Failure(ChatNotFound);
        var target = close ? SupportChatStatus.Closed : SupportChatStatus.Open;
        if (chat.Status == target) return Result.Success();
        chat.Status = target;
        chat.ClosedAt = close ? clock.UtcNow : null;
        chat.AssignedAgentId ??= agentId;
        var msg = Add(chat, SupportSender.System, close ? "Tư vấn viên đã kết thúc cuộc trò chuyện. Bạn vẫn có thể nhắn tiếp nếu cần hỗ trợ thêm." : "Cuộc trò chuyện đã được mở lại.");
        await db.SaveChangesAsync(ct);
        chat = await WithPeople.FirstAsync(c => c.Id == id, ct);
        await PushAsync(chat, msg, null, ct);
        return Result.Success();
    }

    public Task<int> UnreadCountAsync(CancellationToken ct = default) =>
        db.SupportChats.CountAsync(c => c.Status == SupportChatStatus.Open && c.UnreadByAgent > 0, ct);
}
