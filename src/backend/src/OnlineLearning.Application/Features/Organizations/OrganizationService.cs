using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using OnlineLearning.Application.Common.Helpers;
using OnlineLearning.Application.Common.Interfaces;
using OnlineLearning.Application.Common.Models;
using OnlineLearning.Application.Features.Courses;
using OnlineLearning.Application.Features.Notifications;
using OnlineLearning.Application.Features.Revenue;
using OnlineLearning.Domain.Constants;
using OnlineLearning.Domain.Entities;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Application.Features.Organizations;

public interface IOrganizationService
{
    // Công khai
    Task<PagedResult<OrganizationCardDto>> ListPublicAsync(OrganizationQuery query, CancellationToken ct = default);
    Task<Result<OrganizationDetailDto>> GetPublicAsync(string slug, CancellationToken ct = default);

    // Người dùng
    Task<Result<MyOrganizationDto>> ApplyAsync(Guid userId, SaveOrganizationRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<MyOrganizationDto>> MineAsync(Guid userId, CancellationToken ct = default);
    Task<IReadOnlyList<OrganizationInvitationDto>> MyInvitationsAsync(Guid userId, CancellationToken ct = default);
    Task<Result<MyOrganizationDto>> AcceptInvitationAsync(Guid userId, Guid invitationId, CancellationToken ct = default);
    Task<Result> DeclineInvitationAsync(Guid userId, Guid invitationId, CancellationToken ct = default);
    Task<Result> LeaveAsync(Guid userId, Guid organizationId, CancellationToken ct = default);

    // Quản lý đơn vị (Chủ đơn vị/Quản lý)
    /// <summary>Vai trò của người dùng trong đơn vị; null nếu không phải thành viên.</summary>
    Task<OrganizationRole?> RoleOfAsync(Guid organizationId, Guid userId, CancellationToken ct = default);
    Task<Result<OrganizationDashboardDto>> GetDashboardAsync(Guid organizationId, Guid userId, CancellationToken ct = default);
    Task<Result<OrganizationManageDto>> UpdateProfileAsync(Guid organizationId, Guid userId, SaveOrganizationRequest request, CancellationToken ct = default);
    Task<Result<OrganizationMembersDto>> ListMembersAsync(Guid organizationId, Guid userId, CancellationToken ct = default);
    Task<Result<PendingInvitationDto>> InviteAsync(Guid organizationId, Guid userId, InviteMemberRequest request, CancellationToken ct = default);
    Task<Result> RevokeInvitationAsync(Guid organizationId, Guid userId, Guid invitationId, CancellationToken ct = default);
    Task<Result> UpdateMemberAsync(Guid organizationId, Guid userId, Guid memberUserId, UpdateMemberRequest request, CancellationToken ct = default);
    Task<Result<int>> RemoveMemberAsync(Guid organizationId, Guid userId, Guid memberUserId, CancellationToken ct = default);
    Task<Result<IReadOnlyList<OrganizationCourseDto>>> ListCoursesAsync(Guid organizationId, Guid userId, CancellationToken ct = default);
    /// <summary>Chủ đơn vị/Quản lý gỡ một khóa học khỏi đơn vị (khóa trở về giảng viên tự bán).</summary>
    Task<Result> DetachCourseAsync(Guid organizationId, Guid userId, Guid courseId, CancellationToken ct = default);

    // Giảng viên gắn khóa học của mình vào đơn vị
    Task<Result> SetCourseOrganizationAsync(Guid instructorId, Guid courseId, Guid? organizationId, CancellationToken ct = default);

    // Admin
    Task<PagedResult<AdminOrganizationDto>> ListAdminAsync(AdminOrganizationQuery query, CancellationToken ct = default);
    Task<Result> ApproveAsync(Guid adminId, Guid organizationId, ApproveOrganizationRequest request, CancellationToken ct = default);
    Task<Result> RejectAsync(Guid adminId, Guid organizationId, string note, CancellationToken ct = default);
    Task<Result> SuspendAsync(Guid adminId, Guid organizationId, string note, CancellationToken ct = default);
    Task<Result> ReactivateAsync(Guid adminId, Guid organizationId, CancellationToken ct = default);
    Task<Result> SetShareAsync(Guid adminId, Guid organizationId, decimal? sharePercent, CancellationToken ct = default);
    Task<Result<AdminOrganizationDetailDto>> GetAdminDetailAsync(Guid organizationId, CancellationToken ct = default);
    Task<Result> AdminUpdateAsync(Guid adminId, Guid organizationId, AdminUpdateOrganizationRequest request, CancellationToken ct = default);
    Task<Result> TransferOwnerAsync(Guid adminId, Guid organizationId, TransferOwnerRequest request, CancellationToken ct = default);
}

public sealed class OrganizationService(
    IAppDbContext db,
    UserManager<AppUser> userManager,
    IDateTimeProvider clock,
    INotificationService notifications,
    IRevenueService revenue,
    IOptionsSnapshot<RevenueOptions> revenueOptions,
    ILogger<OrganizationService> logger) : IOrganizationService
{
    private const int InvitationDays = 14;
    private static readonly Error NotFoundOrg = Error.NotFound("Không tìm thấy đơn vị.");
    private static readonly Error NotManager = Error.Forbidden("Chỉ Chủ đơn vị hoặc Quản lý được thực hiện thao tác này.");

    public static string TypeText(OrganizationType t) => t switch
    {
        OrganizationType.TrainingCenter => "Trung tâm đào tạo",
        OrganizationType.School => "Trường phổ thông",
        OrganizationType.University => "Trường cao đẳng, đại học",
        OrganizationType.Enterprise => "Doanh nghiệp",
        _ => "Đơn vị khác",
    };

    private decimal ShareOf(decimal? custom) => custom ?? revenueOptions.Value.OrganizationSharePercent;

    private static string? Clean(string? v) => string.IsNullOrWhiteSpace(v) ? null : v.Trim();

    private async Task<string> UniqueSlugAsync(string name, Guid? excludeId, CancellationToken ct)
    {
        var baseSlug = SlugHelper.Slugify(name);
        if (string.IsNullOrEmpty(baseSlug)) baseSlug = "don-vi";
        var slug = baseSlug;
        var i = 2;
        while (await db.Organizations.AnyAsync(o => o.Slug == slug && o.Id != excludeId, ct)) slug = $"{baseSlug}-{i++}";
        return slug;
    }

    private static void Apply(Organization o, SaveOrganizationRequest r)
    {
        o.Name = r.Name.Trim();
        o.Type = r.Type;
        o.ShortDescription = Clean(r.ShortDescription);
        o.Description = ContentSanitizer.SanitizeHtml(Clean(r.Description));
        o.LogoUrl = Clean(r.LogoUrl);
        o.CoverUrl = Clean(r.CoverUrl);
        o.Website = Clean(r.Website);
        o.ContactEmail = r.ContactEmail.Trim();
        o.ContactPhone = Clean(r.ContactPhone);
        o.Address = Clean(r.Address);
        o.TaxCode = Clean(r.TaxCode)?.ToUpperInvariant();
    }

    // =====================================================================
    // Công khai
    // =====================================================================
    private IQueryable<Course> PublishedOf(Guid orgId) =>
        db.Courses.AsNoTracking().Where(c => c.OrganizationId == orgId && c.Status == CourseStatus.Published && !c.IsDeleted);

    public async Task<PagedResult<OrganizationCardDto>> ListPublicAsync(OrganizationQuery q, CancellationToken ct = default)
    {
        var query = db.Organizations.AsNoTracking().Where(o => o.Status == OrganizationStatus.Active);
        if (q.Type is { } t) query = query.Where(o => o.Type == t);
        if (!string.IsNullOrWhiteSpace(q.Keyword))
        {
            var kw = q.Keyword.Trim();
            query = query.Where(o => o.Name.Contains(kw) || (o.ShortDescription != null && o.ShortDescription.Contains(kw)) || (o.Address != null && o.Address.Contains(kw)));
        }
        return await query
            .Select(o => new
            {
                o.Id, o.Name, o.Slug, o.Type, o.ShortDescription, o.LogoUrl, o.Address,
                Courses = o.Courses.Count(c => c.Status == CourseStatus.Published && !c.IsDeleted),
                Students = o.Courses.Where(c => c.Status == CourseStatus.Published && !c.IsDeleted).Sum(c => c.EnrollmentCount),
                Instructors = o.Members.Count(m => m.Role != OrganizationRole.Manager),
                Rating = o.Courses.Where(c => c.Status == CourseStatus.Published && !c.IsDeleted && c.ReviewCount > 0).Average(c => (decimal?)c.AverageRating),
            })
            .OrderByDescending(o => o.Students).ThenBy(o => o.Name)
            .Select(o => new OrganizationCardDto(o.Id, o.Name, o.Slug, o.Type, o.ShortDescription, o.LogoUrl, o.Address,
                o.Courses, o.Students, o.Instructors, o.Rating ?? 0))
            .ToPagedResultAsync(q.Page, q.PageSize, ct);
    }

    public async Task<Result<OrganizationDetailDto>> GetPublicAsync(string slug, CancellationToken ct = default)
    {
        var o = await db.Organizations.AsNoTracking().FirstOrDefaultAsync(x => x.Slug == slug && x.Status == OrganizationStatus.Active, ct);
        if (o is null) return NotFoundOrg;

        var courses = await PublishedOf(o.Id).OrderByDescending(c => c.EnrollmentCount).Select(CatalogService.ToSummary).ToListAsync(ct);
        var members = await db.OrganizationMembers.AsNoTracking().Where(m => m.OrganizationId == o.Id)
            .Select(m => new
            {
                m.UserId, m.User.FullName, m.User.AvatarUrl, m.User.Headline, m.Title, m.Role,
                Courses = db.Courses.Count(c => c.OrganizationId == o.Id && c.InstructorId == m.UserId && c.Status == CourseStatus.Published && !c.IsDeleted),
            }).ToListAsync(ct);
        // Trang công khai chỉ giới thiệu người có khóa học, hoặc vai trò giảng viên
        var instructors = members.Where(m => m.Courses > 0 || m.Role == OrganizationRole.Instructor)
            .OrderByDescending(m => m.Courses).ThenBy(m => m.FullName)
            .Select(m => new OrganizationInstructorDto(m.UserId, m.FullName, m.AvatarUrl, m.Headline, m.Title, m.Role, m.Courses)).ToList();
        var rated = courses.Where(c => c.ReviewCount > 0).ToList();
        var reviews = rated.Sum(c => c.ReviewCount);
        var avg = reviews == 0 ? 0 : Math.Round(rated.Sum(c => c.AverageRating * c.ReviewCount) / reviews, 1);

        return new OrganizationDetailDto(o.Id, o.Name, o.Slug, o.Type, o.ShortDescription, o.Description, o.LogoUrl, o.CoverUrl, o.Website,
            o.ContactEmail, o.ContactPhone, o.Address, courses.Count, courses.Sum(c => c.EnrollmentCount), avg, reviews, o.ApprovedAt,
            instructors, courses);
    }

    // =====================================================================
    // Người dùng
    // =====================================================================
    public async Task<Result<MyOrganizationDto>> ApplyAsync(Guid userId, SaveOrganizationRequest r, CancellationToken ct = default)
    {
        if (await db.Organizations.AnyAsync(o => o.OwnerId == userId && (o.Status == OrganizationStatus.Pending || o.Status == OrganizationStatus.Active || o.Status == OrganizationStatus.Suspended), ct))
            return Error.Conflict("Bạn đã có một đơn vị đang hoạt động hoặc đang chờ duyệt.");
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return Error.NotFound("Không tìm thấy tài khoản.");

        var org = new Organization { OwnerId = userId, Status = OrganizationStatus.Pending };
        Apply(org, r);
        org.Slug = await UniqueSlugAsync(org.Name, null, ct);
        db.Organizations.Add(org);
        db.OrganizationMembers.Add(new OrganizationMember { Organization = org, UserId = userId, Role = OrganizationRole.Owner, Title = "Người đại diện" });
        await notifications.AddToRoleAsync(Roles.Admin, "Đơn vị mới đăng ký liên kết",
            $"{user.FullName} đăng ký {TypeText(org.Type).ToLowerInvariant()} \"{org.Name}\".", NotificationType.System, "/quan-tri/don-vi", ct);
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Người dùng {UserId} đăng ký đơn vị {OrgId}", userId, org.Id);
        return new MyOrganizationDto(org.Id, org.Name, org.Slug, org.LogoUrl, org.Type, org.Status, OrganizationRole.Owner, null, org.CreatedAt);
    }

    public async Task<IReadOnlyList<MyOrganizationDto>> MineAsync(Guid userId, CancellationToken ct = default) =>
        await db.OrganizationMembers.AsNoTracking().Where(m => m.UserId == userId)
            .OrderBy(m => m.Organization.Status == OrganizationStatus.Active ? 0 : 1).ThenBy(m => m.Organization.Name)
            .Select(m => new MyOrganizationDto(m.OrganizationId, m.Organization.Name, m.Organization.Slug, m.Organization.LogoUrl,
                m.Organization.Type, m.Organization.Status, m.Role, m.Role == OrganizationRole.Owner ? m.Organization.AdminNote : null, m.Organization.CreatedAt))
            .ToListAsync(ct);

    private async Task<(string? Email, bool Confirmed)> EmailOfAsync(Guid userId, CancellationToken ct)
    {
        var u = await db.Users.AsNoTracking().Where(x => x.Id == userId).Select(x => new { x.Email, x.EmailConfirmed }).FirstOrDefaultAsync(ct);
        return (u?.Email, u?.EmailConfirmed ?? false);
    }

    private IQueryable<OrganizationInvitation> OpenInvitations(DateTime now) =>
        db.OrganizationInvitations.Where(i => i.AcceptedAt == null && i.DeclinedAt == null && i.RevokedAt == null && i.ExpiresAt > now);

    public async Task<IReadOnlyList<OrganizationInvitationDto>> MyInvitationsAsync(Guid userId, CancellationToken ct = default)
    {
        var (email, _) = await EmailOfAsync(userId, ct);
        if (email is null) return [];
        var now = clock.UtcNow;
        var rows = await OpenInvitations(now).AsNoTracking()
            .Where(i => i.Email == email && i.Organization.Status == OrganizationStatus.Active)
            .OrderByDescending(i => i.CreatedAt)
            .Select(i => new { i, i.Organization.Name, i.Organization.Slug, i.Organization.LogoUrl })
            .ToListAsync(ct);
        var inviterIds = rows.Select(r => r.i.InvitedById).Distinct().ToList();
        var inviters = await db.Users.AsNoTracking().Where(u => inviterIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.FullName, ct);
        return rows.Select(r => new OrganizationInvitationDto(r.i.Id, r.i.OrganizationId, r.Name, r.Slug, r.LogoUrl, r.i.Email, r.i.Role, r.i.Message,
            inviters.GetValueOrDefault(r.i.InvitedById, "Đơn vị"), r.i.CreatedAt, r.i.ExpiresAt)).ToList();
    }

    public async Task<Result<MyOrganizationDto>> AcceptInvitationAsync(Guid userId, Guid invitationId, CancellationToken ct = default)
    {
        var (email, confirmed) = await EmailOfAsync(userId, ct);
        var now = clock.UtcNow;
        var inv = await OpenInvitations(now).Include(i => i.Organization).FirstOrDefaultAsync(i => i.Id == invitationId && i.Email == email, ct);
        if (inv is null) return Error.NotFound("Lời mời không tồn tại, đã hết hạn hoặc đã được xử lý.");
        if (!confirmed) return Error.Forbidden("Hãy xác nhận email của bạn trước khi tham gia đơn vị (kiểm tra hộp thư hoặc gửi lại email xác nhận trong trang Tài khoản).");
        if (inv.Organization.Status != OrganizationStatus.Active) return Error.Conflict("Đơn vị hiện không hoạt động.");

        var member = await db.OrganizationMembers.FirstOrDefaultAsync(m => m.OrganizationId == inv.OrganizationId && m.UserId == userId, ct);
        if (member is null)
        {
            member = new OrganizationMember { OrganizationId = inv.OrganizationId, UserId = userId, Role = inv.Role };
            db.OrganizationMembers.Add(member);
        }
        else if (member.Role != OrganizationRole.Owner) member.Role = inv.Role;
        inv.AcceptedAt = now;

        // Giảng viên của đơn vị cần vai trò Instructor để soạn khóa học
        if (inv.Role == OrganizationRole.Instructor && await userManager.FindByIdAsync(userId.ToString()) is { } user && !await userManager.IsInRoleAsync(user, Roles.Instructor))
        {
            await userManager.AddToRoleAsync(user, Roles.Instructor);
            await userManager.UpdateSecurityStampAsync(user);
        }
        var name = await db.Users.Where(u => u.Id == userId).Select(u => u.FullName).FirstAsync(ct);
        notifications.Add(inv.InvitedById, "Lời mời đã được chấp nhận", $"{name} đã tham gia {inv.Organization.Name}.", NotificationType.System,
            $"/quan-ly-don-vi/{inv.OrganizationId}/thanh-vien");
        await db.SaveChangesAsync(ct);
        return new MyOrganizationDto(inv.OrganizationId, inv.Organization.Name, inv.Organization.Slug, inv.Organization.LogoUrl,
            inv.Organization.Type, inv.Organization.Status, member.Role, null, inv.Organization.CreatedAt);
    }

    public async Task<Result> DeclineInvitationAsync(Guid userId, Guid invitationId, CancellationToken ct = default)
    {
        var (email, _) = await EmailOfAsync(userId, ct);
        var inv = await OpenInvitations(clock.UtcNow).FirstOrDefaultAsync(i => i.Id == invitationId && i.Email == email, ct);
        if (inv is null) return Result.Failure(Error.NotFound("Lời mời không tồn tại hoặc đã được xử lý."));
        inv.DeclinedAt = clock.UtcNow;
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result> LeaveAsync(Guid userId, Guid organizationId, CancellationToken ct = default)
    {
        var m = await db.OrganizationMembers.FirstOrDefaultAsync(x => x.OrganizationId == organizationId && x.UserId == userId, ct);
        if (m is null) return Result.Failure(NotFoundOrg);
        if (m.Role == OrganizationRole.Owner) return Result.Failure(Error.Conflict("Chủ đơn vị không thể rời đơn vị."));
        await DetachMemberCoursesAsync(organizationId, userId, ct);
        db.OrganizationMembers.Remove(m);
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    /// <summary>Khi thành viên rời đơn vị, khóa học của họ trở về khóa tự bán (doanh thu từ nay về giảng viên).</summary>
    private async Task<int> DetachMemberCoursesAsync(Guid organizationId, Guid userId, CancellationToken ct)
    {
        var courses = await db.Courses.Where(c => c.OrganizationId == organizationId && c.InstructorId == userId).ToListAsync(ct);
        foreach (var c in courses) c.OrganizationId = null;
        return courses.Count;
    }

    // =====================================================================
    // Quản lý đơn vị
    // =====================================================================
    public async Task<OrganizationRole?> RoleOfAsync(Guid organizationId, Guid userId, CancellationToken ct = default) =>
        await db.OrganizationMembers.AsNoTracking().Where(m => m.OrganizationId == organizationId && m.UserId == userId)
            .Select(m => (OrganizationRole?)m.Role).FirstOrDefaultAsync(ct);

    /// <summary>Đơn vị và vai trò của người đang thao tác; lỗi nếu không phải Chủ đơn vị/Quản lý (hoặc đơn vị chưa hoạt động khi cần).</summary>
    private async Task<(Organization? Org, OrganizationRole Role, Error? Error)> ManagedAsync(Guid organizationId, Guid userId, bool requireActive, CancellationToken ct)
    {
        var org = await db.Organizations.FirstOrDefaultAsync(o => o.Id == organizationId, ct);
        var role = org is null ? null : await RoleOfAsync(organizationId, userId, ct);
        if (org is null || role is null) return (null, default, NotFoundOrg);
        if (role == OrganizationRole.Instructor) return (null, default, NotManager);
        if (requireActive && org.Status != OrganizationStatus.Active)
            return (null, default, Error.Conflict(org.Status == OrganizationStatus.Pending ? "Đơn vị đang chờ Admin duyệt." : "Đơn vị đang tạm ngừng hoạt động."));
        return (org, role.Value, null);
    }

    private OrganizationManageDto ToManage(Organization o, OrganizationRole role) => new(o.Id, o.Name, o.Slug, o.Type, o.Status, o.ShortDescription,
        o.Description, o.LogoUrl, o.CoverUrl, o.Website, o.ContactEmail, o.ContactPhone, o.Address, o.TaxCode, ShareOf(o.RevenueSharePercent),
        o.AdminNote, o.CreatedAt, o.ApprovedAt, role);

    public async Task<Result<OrganizationDashboardDto>> GetDashboardAsync(Guid organizationId, Guid userId, CancellationToken ct = default)
    {
        var (org, role, error) = await ManagedAsync(organizationId, userId, requireActive: false, ct);
        if (error is not null) return error;

        var courses = await LoadCoursesAsync(organizationId, ct);
        var published = courses.Where(c => c.Status == CourseStatus.Published).ToList();
        var students = await db.Enrollments.AsNoTracking().Where(e => e.Course.OrganizationId == organizationId && e.Status != EnrollmentStatus.Revoked)
            .Select(e => e.UserId).Distinct().CountAsync(ct);
        var summary = await revenue.GetOrganizationSummaryAsync(organizationId, ct);

        // 6 tháng gần nhất (giờ Việt Nam)
        var now = clock.UtcNow.AddHours(7);
        var start = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc).AddMonths(-5);
        var startUtc = start.AddHours(-7);
        var ledger = await db.InstructorEarnings.AsNoTracking().Where(e => e.OrganizationId == organizationId && e.CreatedAt >= startUtc)
            .Select(e => new { e.CreatedAt, e.GrossAmount, e.Amount }).ToListAsync(ct);
        var enrolls = await db.Enrollments.AsNoTracking().Where(e => e.Course.OrganizationId == organizationId && e.EnrolledAt >= startUtc)
            .Select(e => e.EnrolledAt).ToListAsync(ct);
        var monthly = Enumerable.Range(0, 6).Select(i =>
        {
            var m = start.AddMonths(i);
            bool In(DateTime utc) { var l = utc.AddHours(7); return l.Year == m.Year && l.Month == m.Month; }
            return new OrganizationMonthDto(m.ToString("MM/yyyy"), ledger.Where(x => In(x.CreatedAt)).Sum(x => x.GrossAmount),
                ledger.Where(x => In(x.CreatedAt)).Sum(x => x.Amount), enrolls.Count(In));
        }).ToList();

        var rated = published.Where(c => c.ReviewCount > 0).ToList();
        var reviews = rated.Sum(c => c.ReviewCount);
        var members = await db.OrganizationMembers.CountAsync(m => m.OrganizationId == organizationId, ct);
        return new OrganizationDashboardDto(ToManage(org!, role), courses.Count, published.Count, courses.Count(c => c.Status == CourseStatus.Pending),
            students, members, courses.Sum(c => c.GrossSales), courses.Sum(c => c.Earned), summary.WithdrawableAmount,
            reviews == 0 ? 0 : Math.Round(rated.Sum(c => c.AverageRating * c.ReviewCount) / reviews, 1),
            monthly, courses.OrderByDescending(c => c.GrossSales).ThenByDescending(c => c.EnrollmentCount).Take(5).ToList());
    }

    public async Task<Result<OrganizationManageDto>> UpdateProfileAsync(Guid organizationId, Guid userId, SaveOrganizationRequest r, CancellationToken ct = default)
    {
        var (org, role, error) = await ManagedAsync(organizationId, userId, requireActive: false, ct);
        if (error is not null) return error;
        if (org!.Status is OrganizationStatus.Suspended) return Error.Conflict("Đơn vị đang tạm ngừng hoạt động.");
        var oldName = org.Name;
        Apply(org, r);
        // Đổi tên khi chưa được duyệt thì đổi luôn đường dẫn; đã hoạt động thì giữ đường dẫn cũ để không hỏng liên kết đã chia sẻ
        if (org.Status != OrganizationStatus.Active && org.Name != oldName) org.Slug = await UniqueSlugAsync(org.Name, org.Id, ct);
        if (org.Status == OrganizationStatus.Rejected && role == OrganizationRole.Owner)
        {
            // Bổ sung hồ sơ sau khi bị từ chối → gửi duyệt lại
            org.Status = OrganizationStatus.Pending;
            await notifications.AddToRoleAsync(Roles.Admin, "Đơn vị gửi lại hồ sơ", $"\"{org.Name}\" đã bổ sung hồ sơ và gửi duyệt lại.",
                NotificationType.System, "/quan-tri/don-vi", ct);
        }
        await db.SaveChangesAsync(ct);
        return ToManage(org, role);
    }

    public async Task<Result<OrganizationMembersDto>> ListMembersAsync(Guid organizationId, Guid userId, CancellationToken ct = default)
    {
        var (_, _, error) = await ManagedAsync(organizationId, userId, requireActive: false, ct);
        if (error is not null) return error;
        var members = await db.OrganizationMembers.AsNoTracking().Where(m => m.OrganizationId == organizationId)
            .OrderBy(m => m.Role).ThenBy(m => m.User.FullName)
            .Select(m => new OrganizationMemberDto(m.UserId, m.User.FullName, m.User.Email ?? "", m.User.AvatarUrl, m.Role, m.Title, m.CreatedAt,
                db.Courses.Count(c => c.OrganizationId == organizationId && c.InstructorId == m.UserId && !c.IsDeleted)))
            .ToListAsync(ct);
        var invites = await OpenInvitations(clock.UtcNow).AsNoTracking().Where(i => i.OrganizationId == organizationId)
            .OrderByDescending(i => i.CreatedAt)
            .Select(i => new PendingInvitationDto(i.Id, i.Email, i.Role, i.CreatedAt, i.ExpiresAt)).ToListAsync(ct);
        return new OrganizationMembersDto(members, invites);
    }

    public async Task<Result<PendingInvitationDto>> InviteAsync(Guid organizationId, Guid userId, InviteMemberRequest r, CancellationToken ct = default)
    {
        var (org, role, error) = await ManagedAsync(organizationId, userId, requireActive: true, ct);
        if (error is not null) return error;
        if (r.Role == OrganizationRole.Manager && role != OrganizationRole.Owner) return Error.Forbidden("Chỉ Chủ đơn vị được mời Quản lý.");

        var email = r.Email.Trim();
        var invitee = await db.Users.AsNoTracking().Where(u => u.Email == email).Select(u => new { u.Id }).FirstOrDefaultAsync(ct);
        if (invitee is not null && await db.OrganizationMembers.AnyAsync(m => m.OrganizationId == organizationId && m.UserId == invitee.Id, ct))
            return Error.Conflict("Người này đã là thành viên của đơn vị.");
        var now = clock.UtcNow;
        if (await OpenInvitations(now).AnyAsync(i => i.OrganizationId == organizationId && i.Email == email, ct))
            return Error.Conflict("Đã có lời mời đang chờ cho email này.");

        var inv = new OrganizationInvitation
        {
            OrganizationId = organizationId, Email = email, Role = r.Role, Message = Clean(r.Message),
            InvitedById = userId, ExpiresAt = now.AddDays(InvitationDays),
        };
        db.OrganizationInvitations.Add(inv);
        if (invitee is not null)
            notifications.Add(invitee.Id, $"Lời mời tham gia {org!.Name}",
                $"Bạn được mời làm {(r.Role == OrganizationRole.Manager ? "Quản lý" : "Giảng viên")} của {org.Name}.", NotificationType.System, "/loi-moi-don-vi");
        await db.SaveChangesAsync(ct);
        return new PendingInvitationDto(inv.Id, inv.Email, inv.Role, inv.CreatedAt, inv.ExpiresAt);
    }

    public async Task<Result> RevokeInvitationAsync(Guid organizationId, Guid userId, Guid invitationId, CancellationToken ct = default)
    {
        var (_, _, error) = await ManagedAsync(organizationId, userId, requireActive: false, ct);
        if (error is not null) return Result.Failure(error);
        var inv = await OpenInvitations(clock.UtcNow).FirstOrDefaultAsync(i => i.Id == invitationId && i.OrganizationId == organizationId, ct);
        if (inv is null) return Result.Failure(Error.NotFound("Không tìm thấy lời mời đang chờ."));
        inv.RevokedAt = clock.UtcNow;
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result> UpdateMemberAsync(Guid organizationId, Guid userId, Guid memberUserId, UpdateMemberRequest r, CancellationToken ct = default)
    {
        var (_, role, error) = await ManagedAsync(organizationId, userId, requireActive: false, ct);
        if (error is not null) return Result.Failure(error);
        var m = await db.OrganizationMembers.FirstOrDefaultAsync(x => x.OrganizationId == organizationId && x.UserId == memberUserId, ct);
        if (m is null) return Result.Failure(Error.NotFound("Không tìm thấy thành viên."));
        if (m.Role == OrganizationRole.Owner && r.Role != OrganizationRole.Owner) return Result.Failure(Error.Conflict("Không đổi được vai trò của Chủ đơn vị."));
        if (role != OrganizationRole.Owner && (m.Role == OrganizationRole.Manager || r.Role == OrganizationRole.Manager))
            return Result.Failure(Error.Forbidden("Chỉ Chủ đơn vị được thay đổi vai trò Quản lý."));
        if (m.Role != OrganizationRole.Owner) m.Role = r.Role;
        m.Title = Clean(r.Title);
        if (m.Role == OrganizationRole.Instructor && await userManager.FindByIdAsync(memberUserId.ToString()) is { } user && !await userManager.IsInRoleAsync(user, Roles.Instructor))
        {
            await userManager.AddToRoleAsync(user, Roles.Instructor);
            await userManager.UpdateSecurityStampAsync(user);
        }
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result<int>> RemoveMemberAsync(Guid organizationId, Guid userId, Guid memberUserId, CancellationToken ct = default)
    {
        var (org, role, error) = await ManagedAsync(organizationId, userId, requireActive: false, ct);
        if (error is not null) return error;
        var m = await db.OrganizationMembers.FirstOrDefaultAsync(x => x.OrganizationId == organizationId && x.UserId == memberUserId, ct);
        if (m is null) return Error.NotFound("Không tìm thấy thành viên.");
        if (m.Role == OrganizationRole.Owner) return Error.Conflict("Không thể xóa Chủ đơn vị.");
        if (m.Role == OrganizationRole.Manager && role != OrganizationRole.Owner) return Error.Forbidden("Chỉ Chủ đơn vị được xóa Quản lý.");
        var detached = await DetachMemberCoursesAsync(organizationId, memberUserId, ct);
        db.OrganizationMembers.Remove(m);
        notifications.Add(memberUserId, $"Bạn không còn là thành viên của {org!.Name}",
            detached > 0 ? $"{detached} khóa học của bạn trở về khóa tự bán; doanh thu từ nay ghi vào tài khoản của bạn." : "Liên hệ đơn vị nếu đây là nhầm lẫn.",
            NotificationType.System, "/giang-day/khoa-hoc");
        await db.SaveChangesAsync(ct);
        return detached;
    }

    private async Task<List<OrganizationCourseDto>> LoadCoursesAsync(Guid organizationId, CancellationToken ct)
    {
        var courses = await db.Courses.AsNoTracking().Where(c => c.OrganizationId == organizationId && !c.IsDeleted)
            .Select(c => new { c.Id, c.Title, c.Slug, c.ThumbnailUrl, c.Status, c.InstructorId, Instructor = c.Instructor.FullName, c.EnrollmentCount,
                c.AverageRating, c.ReviewCount, c.Price, c.PublishedAt }).ToListAsync(ct);
        var ids = courses.Select(c => c.Id).ToList();
        var sales = await db.InstructorEarnings.AsNoTracking().Where(e => e.OrganizationId == organizationId && ids.Contains(e.CourseId))
            .GroupBy(e => e.CourseId).Select(g => new { g.Key, Gross = g.Sum(x => x.GrossAmount), Earned = g.Sum(x => x.Amount) })
            .ToDictionaryAsync(x => x.Key, ct);
        return courses.Select(c => new OrganizationCourseDto(c.Id, c.Title, c.Slug, c.ThumbnailUrl, c.Status, c.InstructorId, c.Instructor,
            c.EnrollmentCount, c.AverageRating, c.ReviewCount, c.Price, sales.GetValueOrDefault(c.Id)?.Gross ?? 0, sales.GetValueOrDefault(c.Id)?.Earned ?? 0, c.PublishedAt))
            .OrderBy(c => c.Status == CourseStatus.Published ? 0 : 1).ThenByDescending(c => c.EnrollmentCount).ToList();
    }

    public async Task<Result<IReadOnlyList<OrganizationCourseDto>>> ListCoursesAsync(Guid organizationId, Guid userId, CancellationToken ct = default)
    {
        var (_, _, error) = await ManagedAsync(organizationId, userId, requireActive: false, ct);
        if (error is not null) return error;
        return await LoadCoursesAsync(organizationId, ct);
    }

    public async Task<Result> DetachCourseAsync(Guid organizationId, Guid userId, Guid courseId, CancellationToken ct = default)
    {
        var (org, _, error) = await ManagedAsync(organizationId, userId, requireActive: false, ct);
        if (error is not null) return Result.Failure(error);
        var course = await db.Courses.FirstOrDefaultAsync(c => c.Id == courseId && c.OrganizationId == organizationId, ct);
        if (course is null) return Result.Failure(Error.NotFound("Khóa học không thuộc đơn vị."));
        course.OrganizationId = null;
        notifications.Add(course.InstructorId, "Khóa học đã được gỡ khỏi đơn vị",
            $"\"{course.Title}\" không còn thuộc {org!.Name}; doanh thu từ nay ghi vào tài khoản của bạn.", NotificationType.Course, $"/giang-day/khoa-hoc/{course.Id}");
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result> SetCourseOrganizationAsync(Guid instructorId, Guid courseId, Guid? organizationId, CancellationToken ct = default)
    {
        var course = await db.Courses.FirstOrDefaultAsync(c => c.Id == courseId && c.InstructorId == instructorId && !c.IsDeleted, ct);
        if (course is null) return Result.Failure(Error.NotFound("Không tìm thấy khóa học."));
        if (course.OrganizationId == organizationId) return Result.Success();

        if (organizationId is null)
        {
            // Rời khỏi đơn vị cần Chủ đơn vị/Quản lý đồng ý (doanh thu đang thuộc đơn vị)
            var role = await RoleOfAsync(course.OrganizationId!.Value, instructorId, ct);
            if (role is not (OrganizationRole.Owner or OrganizationRole.Manager))
                return Result.Failure(Error.Forbidden("Khóa học đang thuộc đơn vị. Liên hệ Chủ đơn vị hoặc Quản lý để gỡ khóa học khỏi đơn vị."));
            course.OrganizationId = null;
        }
        else
        {
            if (course.OrganizationId is not null)
                return Result.Failure(Error.Conflict("Khóa học đang thuộc một đơn vị khác. Hãy gỡ khỏi đơn vị đó trước."));
            var org = await db.Organizations.AsNoTracking().FirstOrDefaultAsync(o => o.Id == organizationId, ct);
            if (org is null || await RoleOfAsync(org.Id, instructorId, ct) is null) return Result.Failure(NotFoundOrg);
            if (org.Status != OrganizationStatus.Active) return Result.Failure(Error.Conflict("Đơn vị chưa được duyệt hoặc đang tạm ngừng."));
            course.OrganizationId = org.Id;
        }
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    // =====================================================================
    // Admin
    // =====================================================================
    public async Task<PagedResult<AdminOrganizationDto>> ListAdminAsync(AdminOrganizationQuery q, CancellationToken ct = default)
    {
        var query = db.Organizations.AsNoTracking().AsQueryable();
        if (q.Status is { } s) query = query.Where(o => o.Status == s);
        if (q.Type is { } t) query = query.Where(o => o.Type == t);
        if (!string.IsNullOrWhiteSpace(q.Keyword))
        {
            var kw = q.Keyword.Trim();
            query = query.Where(o => o.Name.Contains(kw) || o.ContactEmail.Contains(kw) || (o.TaxCode != null && o.TaxCode.Contains(kw)) || o.Owner.FullName.Contains(kw));
        }
        var page = await query.OrderBy(o => o.Status == OrganizationStatus.Pending ? 0 : 1).ThenByDescending(o => o.CreatedAt)
            .Select(o => new
            {
                o.Id, o.Name, o.Slug, o.Type, o.Status, o.OwnerId, OwnerName = o.Owner.FullName, OwnerEmail = o.Owner.Email ?? "", o.ContactEmail, o.ContactPhone,
                o.TaxCode, o.Address, o.Website, o.ShortDescription, Members = o.Members.Count, Courses = o.Courses.Count(c => !c.IsDeleted),
                o.RevenueSharePercent, o.AdminNote, o.CreatedAt, o.ApprovedAt,
            }).ToPagedResultAsync(q.Page, q.PageSize, ct);
        var ids = page.Items.Select(x => x.Id).ToList();
        var gross = await db.InstructorEarnings.AsNoTracking().Where(e => e.OrganizationId != null && ids.Contains(e.OrganizationId.Value))
            .GroupBy(e => e.OrganizationId!.Value).Select(g => new { g.Key, Gross = g.Sum(x => x.GrossAmount) }).ToDictionaryAsync(x => x.Key, x => x.Gross, ct);
        var items = page.Items.Select(o => new AdminOrganizationDto(o.Id, o.Name, o.Slug, o.Type, o.Status, o.OwnerId, o.OwnerName, o.OwnerEmail,
            o.ContactEmail, o.ContactPhone, o.TaxCode, o.Address, o.Website, o.ShortDescription, o.Members, o.Courses, gross.GetValueOrDefault(o.Id),
            ShareOf(o.RevenueSharePercent), o.RevenueSharePercent, o.AdminNote, o.CreatedAt, o.ApprovedAt)).ToList();
        return new PagedResult<AdminOrganizationDto>(items, page.Page, page.PageSize, page.TotalCount);
    }

    public async Task<Result> ApproveAsync(Guid adminId, Guid organizationId, ApproveOrganizationRequest r, CancellationToken ct = default)
    {
        var org = await db.Organizations.FirstOrDefaultAsync(o => o.Id == organizationId, ct);
        if (org is null) return Result.Failure(NotFoundOrg);
        if (org.Status != OrganizationStatus.Pending) return Result.Failure(Error.Conflict("Chỉ duyệt được đơn vị đang chờ duyệt."));
        var owner = await userManager.FindByIdAsync(org.OwnerId.ToString());
        if (owner is null) return Result.Failure(Error.NotFound("Không tìm thấy tài khoản người đại diện."));

        var now = clock.UtcNow;
        org.Status = OrganizationStatus.Active;
        org.ApprovedAt ??= now;
        org.ProcessedAt = now;
        org.ProcessedById = adminId;
        org.AdminNote = Clean(r.AdminNote);
        if (r.RevenueSharePercent is { } share) org.RevenueSharePercent = share;
        // Chủ đơn vị cần vai trò giảng viên để soạn khóa học cho đơn vị
        if (!await userManager.IsInRoleAsync(owner, Roles.Instructor))
        {
            await userManager.AddToRoleAsync(owner, Roles.Instructor);
            await userManager.UpdateSecurityStampAsync(owner);
        }
        notifications.Add(org.OwnerId, "Đơn vị đã được duyệt",
            $"\"{org.Name}\" đã trở thành đơn vị liên kết của EduViet (hưởng {ShareOf(org.RevenueSharePercent):0.##}% doanh thu). Mời giảng viên và đưa khóa học vào đơn vị.",
            NotificationType.System, $"/quan-ly-don-vi/{org.Id}");
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result> RejectAsync(Guid adminId, Guid organizationId, string note, CancellationToken ct = default)
    {
        var org = await db.Organizations.FirstOrDefaultAsync(o => o.Id == organizationId, ct);
        if (org is null) return Result.Failure(NotFoundOrg);
        if (org.Status != OrganizationStatus.Pending) return Result.Failure(Error.Conflict("Chỉ từ chối được đơn vị đang chờ duyệt."));
        org.Status = OrganizationStatus.Rejected;
        org.AdminNote = note.Trim();
        org.ProcessedAt = clock.UtcNow;
        org.ProcessedById = adminId;
        notifications.Add(org.OwnerId, "Hồ sơ đơn vị chưa được duyệt", $"\"{org.Name}\": {org.AdminNote}. Bạn có thể bổ sung hồ sơ và gửi lại.",
            NotificationType.System, $"/quan-ly-don-vi/{org.Id}/ho-so");
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result> SuspendAsync(Guid adminId, Guid organizationId, string note, CancellationToken ct = default)
    {
        var org = await db.Organizations.FirstOrDefaultAsync(o => o.Id == organizationId, ct);
        if (org is null) return Result.Failure(NotFoundOrg);
        if (org.Status != OrganizationStatus.Active) return Result.Failure(Error.Conflict("Chỉ tạm ngừng được đơn vị đang hoạt động."));
        org.Status = OrganizationStatus.Suspended;
        org.AdminNote = note.Trim();
        org.ProcessedAt = clock.UtcNow;
        org.ProcessedById = adminId;
        notifications.Add(org.OwnerId, "Đơn vị bị tạm ngừng", $"\"{org.Name}\" tạm ngừng hoạt động: {org.AdminNote}. Khóa học đã bán vẫn học bình thường.",
            NotificationType.System, $"/quan-ly-don-vi/{org.Id}");
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result> ReactivateAsync(Guid adminId, Guid organizationId, CancellationToken ct = default)
    {
        var org = await db.Organizations.FirstOrDefaultAsync(o => o.Id == organizationId, ct);
        if (org is null) return Result.Failure(NotFoundOrg);
        if (org.Status != OrganizationStatus.Suspended) return Result.Failure(Error.Conflict("Đơn vị không ở trạng thái tạm ngừng."));
        org.Status = OrganizationStatus.Active;
        org.AdminNote = null;
        org.ProcessedAt = clock.UtcNow;
        org.ProcessedById = adminId;
        notifications.Add(org.OwnerId, "Đơn vị hoạt động trở lại", $"\"{org.Name}\" đã được mở lại.", NotificationType.System, $"/quan-ly-don-vi/{org.Id}");
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result> SetShareAsync(Guid adminId, Guid organizationId, decimal? sharePercent, CancellationToken ct = default)
    {
        var org = await db.Organizations.FirstOrDefaultAsync(o => o.Id == organizationId, ct);
        if (org is null) return Result.Failure(NotFoundOrg);
        org.RevenueSharePercent = sharePercent;
        notifications.Add(org.OwnerId, "Tỷ lệ chia doanh thu thay đổi",
            $"Từ nay {org.Name} hưởng {ShareOf(sharePercent):0.##}% doanh thu các đơn bán mới; đơn đã bán giữ tỷ lệ cũ.", NotificationType.System, $"/quan-ly-don-vi/{org.Id}/doanh-thu");
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Admin {AdminId} đặt tỷ lệ {Share} cho đơn vị {OrgId}", adminId, sharePercent, organizationId);
        return Result.Success();
    }

    public async Task<Result<AdminOrganizationDetailDto>> GetAdminDetailAsync(Guid organizationId, CancellationToken ct = default)
    {
        var o = await db.Organizations.AsNoTracking().FirstOrDefaultAsync(x => x.Id == organizationId, ct);
        if (o is null) return NotFoundOrg;
        var gross = await db.InstructorEarnings.AsNoTracking().Where(e => e.OrganizationId == organizationId).SumAsync(e => (decimal?)e.GrossAmount, ct) ?? 0;
        var summaryRow = await db.Organizations.AsNoTracking().Where(x => x.Id == organizationId)
            .Select(x => new AdminOrganizationDto(x.Id, x.Name, x.Slug, x.Type, x.Status, x.OwnerId, x.Owner.FullName, x.Owner.Email ?? "",
                x.ContactEmail, x.ContactPhone, x.TaxCode, x.Address, x.Website, x.ShortDescription, x.Members.Count, x.Courses.Count(c => !c.IsDeleted),
                gross, 0, x.RevenueSharePercent, x.AdminNote, x.CreatedAt, x.ApprovedAt))
            .FirstAsync(ct) with { SharePercent = ShareOf(o.RevenueSharePercent) };
        var processedBy = o.ProcessedById is { } pid ? await db.Users.Where(u => u.Id == pid).Select(u => u.FullName).FirstOrDefaultAsync(ct) : null;
        var members = await db.OrganizationMembers.AsNoTracking().Where(m => m.OrganizationId == organizationId)
            .OrderBy(m => m.Role).ThenBy(m => m.User.FullName)
            .Select(m => new OrganizationMemberDto(m.UserId, m.User.FullName, m.User.Email ?? "", m.User.AvatarUrl, m.Role, m.Title, m.CreatedAt,
                db.Courses.Count(c => c.OrganizationId == organizationId && c.InstructorId == m.UserId && !c.IsDeleted)))
            .ToListAsync(ct);
        var invites = await OpenInvitations(clock.UtcNow).AsNoTracking().Where(i => i.OrganizationId == organizationId)
            .Select(i => new PendingInvitationDto(i.Id, i.Email, i.Role, i.CreatedAt, i.ExpiresAt)).ToListAsync(ct);
        var money = await revenue.GetOrganizationSummaryAsync(organizationId, ct);
        return new AdminOrganizationDetailDto(summaryRow, o.Description, o.LogoUrl, o.CoverUrl, o.ProcessedAt, processedBy,
            money.TotalEarned, money.WithdrawableAmount, money.PaidOutAmount, members, invites, await LoadCoursesAsync(organizationId, ct));
    }

    public async Task<Result> AdminUpdateAsync(Guid adminId, Guid organizationId, AdminUpdateOrganizationRequest r, CancellationToken ct = default)
    {
        var org = await db.Organizations.FirstOrDefaultAsync(o => o.Id == organizationId, ct);
        if (org is null) return Result.Failure(NotFoundOrg);
        var slug = r.Slug.Trim().ToLowerInvariant();
        if (await db.Organizations.AnyAsync(o => o.Slug == slug && o.Id != organizationId, ct))
            return Result.Failure(Error.Conflict("Đường dẫn này đã được đơn vị khác dùng."));
        Apply(org, r.Profile);
        org.Slug = slug;
        notifications.Add(org.OwnerId, "EduViet đã cập nhật hồ sơ đơn vị", $"Quản trị viên vừa chỉnh sửa hồ sơ \"{org.Name}\". Kiểm tra lại trong trang Hồ sơ đơn vị.",
            NotificationType.System, $"/quan-ly-don-vi/{org.Id}/ho-so");
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Admin {AdminId} sửa hồ sơ đơn vị {OrgId}", adminId, organizationId);
        return Result.Success();
    }

    public async Task<Result> TransferOwnerAsync(Guid adminId, Guid organizationId, TransferOwnerRequest r, CancellationToken ct = default)
    {
        var org = await db.Organizations.FirstOrDefaultAsync(o => o.Id == organizationId, ct);
        if (org is null) return Result.Failure(NotFoundOrg);
        var email = r.Email.Trim();
        var user = await userManager.FindByEmailAsync(email);
        if (user is null) return Result.Failure(Error.NotFound("Không có tài khoản nào dùng email này. Người đại diện mới cần đăng ký tài khoản trước."));
        if (user.Id == org.OwnerId) return Result.Failure(Error.Conflict("Người này đang là Chủ đơn vị."));
        if (!user.IsActive) return Result.Failure(Error.Conflict("Tài khoản này đang bị khóa."));

        var members = await db.OrganizationMembers.Where(m => m.OrganizationId == organizationId && (m.UserId == user.Id || m.UserId == org.OwnerId)).ToListAsync(ct);
        var oldOwner = members.FirstOrDefault(m => m.UserId == org.OwnerId);
        if (oldOwner is not null) oldOwner.Role = OrganizationRole.Manager;
        var newMember = members.FirstOrDefault(m => m.UserId == user.Id);
        if (newMember is null) db.OrganizationMembers.Add(new OrganizationMember { OrganizationId = organizationId, UserId = user.Id, Role = OrganizationRole.Owner, Title = "Người đại diện" });
        else newMember.Role = OrganizationRole.Owner;
        var previousOwnerId = org.OwnerId;
        org.OwnerId = user.Id;
        if (!await userManager.IsInRoleAsync(user, Roles.Instructor))
        {
            await userManager.AddToRoleAsync(user, Roles.Instructor);
            await userManager.UpdateSecurityStampAsync(user);
        }
        notifications.Add(user.Id, $"Bạn là Chủ đơn vị {org.Name}", $"EduViet đã chuyển quyền người đại diện cho bạn: {r.Reason.Trim()}", NotificationType.System, $"/quan-ly-don-vi/{org.Id}");
        notifications.Add(previousOwnerId, $"Chuyển quyền Chủ đơn vị {org.Name}", $"Quyền người đại diện đã chuyển cho {user.FullName}; bạn trở thành Quản lý. Lý do: {r.Reason.Trim()}",
            NotificationType.System, $"/quan-ly-don-vi/{org.Id}");
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Admin {AdminId} chuyển Chủ đơn vị {OrgId} từ {Old} sang {New}", adminId, organizationId, previousOwnerId, user.Id);
        return Result.Success();
    }
}
