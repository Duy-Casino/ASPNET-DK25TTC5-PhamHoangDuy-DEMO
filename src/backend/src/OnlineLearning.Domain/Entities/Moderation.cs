using OnlineLearning.Domain.Common;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Domain.Entities;

/// <summary>Báo cáo vi phạm của người dùng về hỏi đáp, tin nhắn hoặc hồ sơ công khai; Admin xử lý (gỡ nội dung hoặc bỏ qua).</summary>
public class ContentReport : BaseEntity
{
    public Guid ReporterId { get; set; }
    public AppUser Reporter { get; set; } = null!;
    public ReportTarget TargetType { get; set; }
    public Guid TargetId { get; set; }
    /// <summary>Người tạo ra nội dung bị báo cáo.</summary>
    public Guid? TargetUserId { get; set; }
    /// <summary>Spam, Offensive, Scam, Privacy, Other.</summary>
    public string Reason { get; set; } = string.Empty;
    public string? Details { get; set; }
    /// <summary>Bản sao nội dung lúc báo cáo (giữ lại cả khi nội dung bị sửa, xóa).</summary>
    public string Snapshot { get; set; } = string.Empty;
    /// <summary>Đường dẫn tới nơi có nội dung.</summary>
    public string? Link { get; set; }
    public ReportStatus Status { get; set; } = ReportStatus.Open;
    public string? AdminNote { get; set; }
    public Guid? ResolvedById { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
}

/// <summary>Trang nội dung Admin sửa được (Giới thiệu, Chính sách). Trống thì hiện nội dung mặc định có sẵn.</summary>
public class SitePage : BaseEntity
{
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    /// <summary>HTML đã lọc an toàn.</summary>
    public string ContentHtml { get; set; } = string.Empty;
    public DateTime UpdatedAt { get; set; }
    public Guid? UpdatedById { get; set; }
}
