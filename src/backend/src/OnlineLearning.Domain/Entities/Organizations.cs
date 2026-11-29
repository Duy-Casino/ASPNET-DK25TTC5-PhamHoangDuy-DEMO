using OnlineLearning.Domain.Common;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Domain.Entities;

/// <summary>
/// Đơn vị liên kết (trung tâm đào tạo, trường, doanh nghiệp) bán khóa học trên EduViet.
/// Khóa học gắn với đơn vị thì doanh thu ghi vào sổ của đơn vị; đơn vị tự chia cho giảng viên của mình.
/// </summary>
public class Organization : AuditableEntity
{
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public OrganizationType Type { get; set; } = OrganizationType.TrainingCenter;
    public OrganizationStatus Status { get; set; } = OrganizationStatus.Pending;

    public string? ShortDescription { get; set; }
    public string? Description { get; set; }
    public string? LogoUrl { get; set; }
    public string? CoverUrl { get; set; }
    public string? Website { get; set; }
    public string ContactEmail { get; set; } = string.Empty;
    public string? ContactPhone { get; set; }
    public string? Address { get; set; }
    /// <summary>Mã số thuế hoặc số quyết định thành lập.</summary>
    public string? TaxCode { get; set; }

    /// <summary>Tỷ lệ % đơn vị được hưởng; null = dùng mặc định Revenue:OrganizationSharePercent.</summary>
    public decimal? RevenueSharePercent { get; set; }

    public Guid OwnerId { get; set; }
    public AppUser Owner { get; set; } = null!;

    public string? AdminNote { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public DateTime? ProcessedAt { get; set; }
    public Guid? ProcessedById { get; set; }

    public ICollection<OrganizationMember> Members { get; set; } = [];
    public ICollection<Course> Courses { get; set; } = [];
}

public class OrganizationMember : AuditableEntity
{
    public Guid OrganizationId { get; set; }
    public Organization Organization { get; set; } = null!;

    public Guid UserId { get; set; }
    public AppUser User { get; set; } = null!;

    public OrganizationRole Role { get; set; } = OrganizationRole.Instructor;
    /// <summary>Chức danh trong đơn vị, ví dụ "Trưởng bộ môn Tin học".</summary>
    public string? Title { get; set; }
}

/// <summary>Lời mời tham gia đơn vị gửi theo email; người có email đó (đã xác nhận) chấp nhận hoặc từ chối.</summary>
public class OrganizationInvitation : AuditableEntity
{
    public Guid OrganizationId { get; set; }
    public Organization Organization { get; set; } = null!;

    public string Email { get; set; } = string.Empty;
    public OrganizationRole Role { get; set; } = OrganizationRole.Instructor;
    public string? Message { get; set; }
    public Guid InvitedById { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime? AcceptedAt { get; set; }
    public DateTime? DeclinedAt { get; set; }
    public DateTime? RevokedAt { get; set; }
}
