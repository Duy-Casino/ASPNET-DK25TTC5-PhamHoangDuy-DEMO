using FluentValidation;
using OnlineLearning.Application.Common.Models;
using OnlineLearning.Application.Features.Courses;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Application.Features.Organizations;

// ---------- Công khai ----------
public sealed record OrganizationCardDto(Guid Id, string Name, string Slug, OrganizationType Type, string? ShortDescription, string? LogoUrl,
    string? Address, int CourseCount, int StudentCount, int InstructorCount, decimal AverageRating);

public sealed record OrganizationInstructorDto(Guid Id, string FullName, string? AvatarUrl, string? Headline, string? Title, OrganizationRole Role, int CourseCount);

public sealed record OrganizationDetailDto(Guid Id, string Name, string Slug, OrganizationType Type, string? ShortDescription, string? Description,
    string? LogoUrl, string? CoverUrl, string? Website, string ContactEmail, string? ContactPhone, string? Address,
    int CourseCount, int StudentCount, decimal AverageRating, int ReviewCount, DateTime? ApprovedAt,
    IReadOnlyList<OrganizationInstructorDto> Instructors, IReadOnlyList<CourseSummaryDto> Courses);

public sealed class OrganizationQuery : PagedQuery
{
    public string? Keyword { get; set; }
    public OrganizationType? Type { get; set; }
}

// ---------- Người dùng / thành viên ----------
public sealed record SaveOrganizationRequest(string Name, OrganizationType Type, string? ShortDescription, string? Description,
    string? LogoUrl, string? CoverUrl, string? Website, string ContactEmail, string? ContactPhone, string? Address, string? TaxCode);

public sealed record MyOrganizationDto(Guid Id, string Name, string Slug, string? LogoUrl, OrganizationType Type, OrganizationStatus Status,
    OrganizationRole Role, string? AdminNote, DateTime CreatedAt);

public sealed record OrganizationInvitationDto(Guid Id, Guid OrganizationId, string OrganizationName, string OrganizationSlug, string? LogoUrl,
    string Email, OrganizationRole Role, string? Message, string InvitedByName, DateTime CreatedAt, DateTime ExpiresAt);

public sealed record OrganizationMemberDto(Guid UserId, string FullName, string Email, string? AvatarUrl, OrganizationRole Role, string? Title,
    DateTime JoinedAt, int CourseCount);

public sealed record PendingInvitationDto(Guid Id, string Email, OrganizationRole Role, DateTime CreatedAt, DateTime ExpiresAt);

public sealed record OrganizationMembersDto(IReadOnlyList<OrganizationMemberDto> Members, IReadOnlyList<PendingInvitationDto> Invitations);

public sealed record InviteMemberRequest(string Email, OrganizationRole Role, string? Message);
public sealed record UpdateMemberRequest(OrganizationRole Role, string? Title);

public sealed record OrganizationManageDto(Guid Id, string Name, string Slug, OrganizationType Type, OrganizationStatus Status,
    string? ShortDescription, string? Description, string? LogoUrl, string? CoverUrl, string? Website, string ContactEmail,
    string? ContactPhone, string? Address, string? TaxCode, decimal SharePercent, string? AdminNote, DateTime CreatedAt, DateTime? ApprovedAt,
    OrganizationRole MyRole);

public sealed record OrganizationMonthDto(string Month, decimal GrossSales, decimal Earned, int Enrollments);

public sealed record OrganizationCourseDto(Guid Id, string Title, string Slug, string? ThumbnailUrl, CourseStatus Status,
    Guid InstructorId, string InstructorName, int EnrollmentCount, decimal AverageRating, int ReviewCount, decimal Price,
    decimal GrossSales, decimal Earned, DateTime? PublishedAt);

public sealed record OrganizationDashboardDto(OrganizationManageDto Organization, int CourseCount, int PublishedCount, int PendingReviewCount,
    int StudentCount, int MemberCount, decimal GrossSales, decimal Earned, decimal WithdrawableAmount, decimal AverageRating,
    IReadOnlyList<OrganizationMonthDto> Monthly, IReadOnlyList<OrganizationCourseDto> TopCourses);

/// <summary>Giảng viên đưa khóa học của mình vào đơn vị (hoặc null để về khóa tự bán).</summary>
public sealed record SetCourseOrganizationRequest(Guid? OrganizationId);

// ---------- Admin ----------
public sealed record AdminOrganizationDto(Guid Id, string Name, string Slug, OrganizationType Type, OrganizationStatus Status,
    Guid OwnerId, string OwnerName, string OwnerEmail, string ContactEmail, string? ContactPhone, string? TaxCode, string? Address,
    string? Website, string? ShortDescription, int MemberCount, int CourseCount, decimal GrossSales, decimal SharePercent,
    decimal? CustomSharePercent, string? AdminNote, DateTime CreatedAt, DateTime? ApprovedAt);

public sealed class AdminOrganizationQuery : PagedQuery
{
    public OrganizationStatus? Status { get; set; }
    public OrganizationType? Type { get; set; }
    public string? Keyword { get; set; }
}

/// <summary>Toàn bộ hồ sơ để Admin xác minh: thông tin, thành viên, khóa học, số dư.</summary>
public sealed record AdminOrganizationDetailDto(AdminOrganizationDto Summary, string? Description, string? LogoUrl, string? CoverUrl,
    DateTime? ProcessedAt, string? ProcessedByName, decimal Earned, decimal WithdrawableAmount, decimal PaidOutAmount,
    IReadOnlyList<OrganizationMemberDto> Members, IReadOnlyList<PendingInvitationDto> Invitations, IReadOnlyList<OrganizationCourseDto> Courses);

/// <summary>Admin sửa hồ sơ đơn vị (kể cả đường dẫn trang đơn vị).</summary>
public sealed record AdminUpdateOrganizationRequest(SaveOrganizationRequest Profile, string Slug);
/// <summary>Chuyển quyền Chủ đơn vị cho tài khoản có email này; chủ cũ trở thành Quản lý.</summary>
public sealed record TransferOwnerRequest(string Email, string Reason);

public sealed record ApproveOrganizationRequest(decimal? RevenueSharePercent, string? AdminNote);
public sealed record OrganizationNoteRequest(string AdminNote);
public sealed record SetOrganizationShareRequest(decimal? RevenueSharePercent);

// ---------- Validators ----------
public sealed class SaveOrganizationRequestValidator : AbstractValidator<SaveOrganizationRequest>
{
    public SaveOrganizationRequestValidator()
    {
        RuleFor(x => x.Name).Must(n => n is not null && n.Trim().Length >= 3).WithMessage("Tên đơn vị ít nhất 3 ký tự.").MaximumLength(200);
        RuleFor(x => x.Type).IsInEnum();
        RuleFor(x => x.ShortDescription).MaximumLength(300);
        RuleFor(x => x.Description).MaximumLength(4000);
        RuleFor(x => x.ContactEmail).NotEmpty().WithMessage("Nhập email liên hệ.").EmailAddress().WithMessage("Email liên hệ không hợp lệ.").MaximumLength(256);
        RuleFor(x => x.ContactPhone).Matches(@"^[0-9+ .()-]{8,20}$").When(x => !string.IsNullOrWhiteSpace(x.ContactPhone)).WithMessage("Số điện thoại không hợp lệ.");
        RuleFor(x => x.Address).MaximumLength(300);
        RuleFor(x => x.TaxCode).Matches(@"^[0-9A-Za-z/-]{5,30}$").When(x => !string.IsNullOrWhiteSpace(x.TaxCode)).WithMessage("Mã số thuế/số quyết định không hợp lệ.");
        RuleFor(x => x.Website).Must(BeHttpUrl).WithMessage("Website phải bắt đầu bằng http:// hoặc https://").MaximumLength(300);
        RuleFor(x => x.LogoUrl).Must(BeHttpUrlOrPath).WithMessage("Đường dẫn logo không hợp lệ.").MaximumLength(500);
        RuleFor(x => x.CoverUrl).Must(BeHttpUrlOrPath).WithMessage("Đường dẫn ảnh bìa không hợp lệ.").MaximumLength(500);
    }

    private static bool BeHttpUrl(string? v) => string.IsNullOrWhiteSpace(v)
        || (Uri.TryCreate(v.Trim(), UriKind.Absolute, out var u) && (u.Scheme == Uri.UriSchemeHttps || u.Scheme == Uri.UriSchemeHttp));
    private static bool BeHttpUrlOrPath(string? v) => string.IsNullOrWhiteSpace(v)
        || (v.StartsWith("/uploads/", StringComparison.Ordinal) && !v.Contains("..", StringComparison.Ordinal))
        || (v.StartsWith("/logos/demo/", StringComparison.Ordinal) && !v.Contains("..", StringComparison.Ordinal)) || BeHttpUrl(v);
}

public sealed class AdminUpdateOrganizationRequestValidator : AbstractValidator<AdminUpdateOrganizationRequest>
{
    public AdminUpdateOrganizationRequestValidator()
    {
        RuleFor(x => x.Profile).NotNull().SetValidator(new SaveOrganizationRequestValidator());
        RuleFor(x => x.Slug).NotEmpty().Matches("^[a-z0-9]+(-[a-z0-9]+)*$").WithMessage("Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang.")
            .Length(3, 220).WithMessage("Đường dẫn dài 3–220 ký tự.");
    }
}

public sealed class TransferOwnerRequestValidator : AbstractValidator<TransferOwnerRequest>
{
    public TransferOwnerRequestValidator()
    {
        RuleFor(x => x.Email).NotEmpty().EmailAddress().WithMessage("Email không hợp lệ.");
        RuleFor(x => x.Reason).Must(r => r is not null && r.Trim().Length >= 5).WithMessage("Bắt buộc ghi lý do (ít nhất 5 ký tự).").MaximumLength(500);
    }
}

public sealed class InviteMemberRequestValidator : AbstractValidator<InviteMemberRequest>
{
    public InviteMemberRequestValidator()
    {
        RuleFor(x => x.Email).NotEmpty().WithMessage("Nhập email người được mời.").EmailAddress().WithMessage("Email không hợp lệ.").MaximumLength(256);
        RuleFor(x => x.Role).IsInEnum().NotEqual(OrganizationRole.Owner).WithMessage("Chỉ mời vai trò Quản lý hoặc Giảng viên.");
        RuleFor(x => x.Message).MaximumLength(500);
    }
}

public sealed class UpdateMemberRequestValidator : AbstractValidator<UpdateMemberRequest>
{
    public UpdateMemberRequestValidator()
    {
        RuleFor(x => x.Role).IsInEnum().NotEqual(OrganizationRole.Owner).WithMessage("Không đổi được thành Chủ đơn vị.");
        RuleFor(x => x.Title).MaximumLength(150);
    }
}

public sealed class ApproveOrganizationRequestValidator : AbstractValidator<ApproveOrganizationRequest>
{
    public ApproveOrganizationRequestValidator()
    {
        RuleFor(x => x.RevenueSharePercent).InclusiveBetween(0, 100).When(x => x.RevenueSharePercent.HasValue).WithMessage("Tỷ lệ từ 0 đến 100%.");
        RuleFor(x => x.AdminNote).MaximumLength(500);
    }
}

public sealed class OrganizationNoteRequestValidator : AbstractValidator<OrganizationNoteRequest>
{
    public OrganizationNoteRequestValidator() =>
        RuleFor(x => x.AdminNote).Must(n => n is not null && n.Trim().Length >= 5).WithMessage("Bắt buộc ghi lý do (ít nhất 5 ký tự).").MaximumLength(500);
}

public sealed class SetOrganizationShareRequestValidator : AbstractValidator<SetOrganizationShareRequest>
{
    public SetOrganizationShareRequestValidator() =>
        RuleFor(x => x.RevenueSharePercent).InclusiveBetween(0, 100).When(x => x.RevenueSharePercent.HasValue).WithMessage("Tỷ lệ từ 0 đến 100%.");
}
