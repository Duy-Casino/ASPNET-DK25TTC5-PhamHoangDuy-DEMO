using OnlineLearning.Domain.Common;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Domain.Entities;

/// <summary>Phiên chat tư vấn trực tuyến giữa khách (đăng nhập hoặc chưa) và tư vấn viên (Admin).</summary>
public class SupportChat : BaseEntity
{
    /// <summary>Mã bí mật của phiên, lưu ở trình duyệt khách để xem lại và gửi tiếp tin nhắn.</summary>
    public string VisitorKey { get; set; } = string.Empty;
    public Guid? UserId { get; set; }
    public AppUser? User { get; set; }
    public string VisitorName { get; set; } = string.Empty;
    /// <summary>Email hoặc số điện thoại khách để lại (không bắt buộc).</summary>
    public string? VisitorContact { get; set; }
    /// <summary>Trang khách đang xem khi bắt đầu chat.</summary>
    public string? PageUrl { get; set; }
    public SupportChatStatus Status { get; set; } = SupportChatStatus.Open;
    public Guid? AssignedAgentId { get; set; }
    public AppUser? AssignedAgent { get; set; }
    public string? LastMessagePreview { get; set; }
    public DateTime LastMessageAt { get; set; }
    public int UnreadByAgent { get; set; }
    public int UnreadByVisitor { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ClosedAt { get; set; }

    public ICollection<SupportChatMessage> Messages { get; set; } = [];
}

public class SupportChatMessage : BaseEntity
{
    public Guid ChatId { get; set; }
    public SupportChat Chat { get; set; } = null!;
    public SupportSender Sender { get; set; }
    public Guid? AgentId { get; set; }
    public AppUser? Agent { get; set; }
    public string Body { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
