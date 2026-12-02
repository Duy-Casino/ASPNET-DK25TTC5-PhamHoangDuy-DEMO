using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using OnlineLearning.Application.Common.Helpers;
using OnlineLearning.Application.Common.Interfaces;
using OnlineLearning.Application.Common.Models;
using OnlineLearning.Domain.Constants;
using OnlineLearning.Domain.Entities;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Application.Features.Courses;

public interface ICatalogService
{
    Task<HomeDto> GetHomeAsync(CancellationToken ct = default);
    Task<PagedResult<CourseSummaryDto>> SearchAsync(CourseSearchQuery query, CancellationToken ct = default);
    Task<Result<CourseDetailDto>> GetDetailAsync(string slug, Guid? userId, bool isAdmin, CancellationToken ct = default);
    Task<Result<PagedResult<ReviewDto>>> GetReviewsAsync(Guid courseId, PagedQuery query, CancellationToken ct = default);
    Task<IReadOnlyList<InstructorProfileDto>> GetFeaturedInstructorsAsync(int take, CancellationToken ct = default);
    /// <summary>Đường dẫn công khai cho sitemap.xml: khóa học đã xuất bản và giảng viên có khóa đã xuất bản.</summary>
    Task<IReadOnlyList<SitemapEntryDto>> GetSitemapEntriesAsync(CancellationToken ct = default);
    /// <summary>Gợi ý khi gõ ô tìm kiếm: vài khóa học, giảng viên và danh mục khớp từ khóa.</summary>
    Task<SearchSuggestionsDto> SuggestAsync(string? keyword, CancellationToken ct = default);
}

public sealed record SitemapEntryDto(string Path, DateTime? LastModified);
public sealed record SuggestCourseDto(Guid Id, string Title, string Slug, string? ThumbnailUrl, string InstructorName);
public sealed record SuggestInstructorDto(Guid Id, string FullName, string? AvatarUrl, string? Headline, int CourseCount);
public sealed record SuggestCategoryDto(string Name, string Slug);
public sealed record SuggestOrganizationDto(string Name, string Slug, string? LogoUrl, OrganizationType Type, int CourseCount);
public sealed record SearchSuggestionsDto(IReadOnlyList<SuggestCourseDto> Courses, IReadOnlyList<SuggestInstructorDto> Instructors, IReadOnlyList<SuggestCategoryDto> Categories,
    IReadOnlyList<SuggestOrganizationDto>? Organizations = null);

public sealed class CatalogService(IAppDbContext db, IFileStorage storage, Classes.IClassService classes) : ICatalogService
{
    public async Task<IReadOnlyList<SitemapEntryDto>> GetSitemapEntriesAsync(CancellationToken ct = default)
    {
        var courses = await Published
            .Select(c => new { c.Slug, Modified = c.UpdatedAt ?? c.PublishedAt ?? c.CreatedAt, c.InstructorId })
            .ToListAsync(ct);
        var entries = courses.Select(c => new SitemapEntryDto($"/khoa-hoc/{c.Slug}", c.Modified)).ToList();
        entries.AddRange(courses
            .GroupBy(c => c.InstructorId)
            .Select(g => new SitemapEntryDto($"/giang-vien/{g.Key}", g.Max(c => c.Modified))));
        // Đơn vị liên kết đang hoạt động
        var orgs = await db.Organizations.AsNoTracking().Where(o => o.Status == OrganizationStatus.Active)
            .Select(o => new { o.Slug, Modified = o.UpdatedAt ?? o.ApprovedAt ?? o.CreatedAt }).ToListAsync(ct);
        if (orgs.Count > 0)
        {
            entries.Add(new SitemapEntryDto("/don-vi", orgs.Max(o => o.Modified)));
            entries.AddRange(orgs.Select(o => new SitemapEntryDto($"/don-vi/{o.Slug}", o.Modified)));
        }
        return entries;
    }

    public async Task<SearchSuggestionsDto> SuggestAsync(string? keyword, CancellationToken ct = default)
    {
        var kw = keyword?.Trim() ?? "";
        if (kw.Length < 2) return new SearchSuggestionsDto([], [], [], []);
        if (kw.Length > 100) kw = kw[..100];
        var norm = SlugHelper.NormalizeSearch(kw);
        var terms = SlugHelper.SearchTerms(kw);
        if (terms.Length == 0) return new SearchSuggestionsDto([], [], [], []);

        // Khớp đầu tiêu đề xếp trước, sau đó theo độ phổ biến (so sánh không dấu, không phân biệt hoa thường)
        var courses = await (await ApplyKeywordAsync(Published, kw, ct))
            .OrderByDescending(c => c.SearchText.StartsWith(norm)).ThenByDescending(c => c.SearchText.Contains(norm)).ThenByDescending(c => c.EnrollmentCount)
            .Take(6)
            .Select(c => new SuggestCourseDto(c.Id, c.Title, c.Slug, c.ThumbnailUrl, c.Instructor.FullName))
            .ToListAsync(ct);

        var instructorIds = (await PublishedInstructorNamesAsync(ct))
            .Where(i => MatchesAll(i.Name, terms))
            .OrderByDescending(i => i.Name.StartsWith(norm)).Take(3).Select(i => i.Id).ToList();
        var instructors = (await db.Users.AsNoTracking()
            .Where(u => u.IsActive && instructorIds.Contains(u.Id))
            .Select(u => new SuggestInstructorDto(u.Id, u.FullName, u.AvatarUrl, u.Headline,
                db.Courses.Count(c => c.InstructorId == u.Id && c.Status == CourseStatus.Published && !c.IsDeleted)))
            .ToListAsync(ct))
            .OrderBy(u => instructorIds.IndexOf(u.Id)).ToList();

        // Danh mục và đơn vị ít bản ghi: lọc không dấu trong bộ nhớ
        var categories = (await db.Categories.AsNoTracking().Where(c => c.IsActive)
                .Select(c => new SuggestCategoryDto(c.Name, c.Slug)).ToListAsync(ct))
            .Where(c => MatchesAll(SlugHelper.NormalizeSearch(c.Name), terms))
            .OrderBy(c => c.Name).Take(3).ToList();
        var organizations = (await db.Organizations.AsNoTracking()
                .Where(o => o.Status == OrganizationStatus.Active)
                .Select(o => new SuggestOrganizationDto(o.Name, o.Slug, o.LogoUrl, o.Type, o.Courses.Count(c => c.Status == CourseStatus.Published && !c.IsDeleted)))
                .ToListAsync(ct))
            .Where(o => MatchesAll(SlugHelper.NormalizeSearch(o.Name), terms))
            .OrderByDescending(o => SlugHelper.NormalizeSearch(o.Name).StartsWith(norm)).ThenBy(o => o.Name).Take(3).ToList();
        return new SearchSuggestionsDto(courses, instructors, categories, organizations);
    }

    /// <summary>
    /// Tìm kiếm tương đối: tách từ khóa thành các từ đã bỏ dấu; mỗi từ phải có trong tiêu đề/mô tả ngắn (cột SearchText)
    /// hoặc trong tên giảng viên. Gõ "excel", "EXCEL", "thuyet trinh" hay "Thuyết trình" đều cho cùng kết quả.
    /// </summary>
    private async Task<IQueryable<Course>> ApplyKeywordAsync(IQueryable<Course> query, string keyword, CancellationToken ct)
    {
        var terms = SlugHelper.SearchTerms(keyword.Length > 100 ? keyword[..100] : keyword);
        if (terms.Length == 0) return query;
        var instructors = await PublishedInstructorNamesAsync(ct);
        foreach (var term in terms)
        {
            var ids = instructors.Where(i => i.Name.Contains(term)).Select(i => i.Id).ToList();
            query = query.Where(c => c.SearchText.Contains(term) || ids.Contains(c.InstructorId));
        }
        return query;
    }

    /// <summary>Tên (đã chuẩn hóa) của giảng viên có khóa học đang xuất bản; số lượng nhỏ nên so khớp trong bộ nhớ.</summary>
    private async Task<List<(Guid Id, string Name)>> PublishedInstructorNamesAsync(CancellationToken ct) =>
        (await Published.Select(c => new { c.InstructorId, c.Instructor.FullName }).Distinct().ToListAsync(ct))
            .Select(x => (x.InstructorId, SlugHelper.NormalizeSearch(x.FullName))).ToList();

    private static bool MatchesAll(string normalized, string[] terms) => terms.All(normalized.Contains);

    /// <summary>Thẻ khóa học tại thời điểm hiện tại: khuyến mãi đã hết hạn thì trả giá gốc và DiscountPrice = null.</summary>
    internal static Expression<Func<Course, CourseSummaryDto>> ToSummary => SummaryAt(DateTime.UtcNow);

    internal static Expression<Func<Course, CourseSummaryDto>> SummaryAt(DateTime now) => c => new CourseSummaryDto(
        c.Id, c.Title, c.Slug, c.ShortDescription, c.ThumbnailUrl, c.Level,
        c.Price,
        c.DiscountPrice != null && c.DiscountPrice < c.Price && (c.DiscountEndsAt == null || c.DiscountEndsAt > now) ? c.DiscountPrice : null,
        c.DiscountPrice != null && c.DiscountPrice < c.Price && (c.DiscountEndsAt == null || c.DiscountEndsAt > now) ? c.DiscountPrice.Value : c.Price,
        c.DiscountPrice != null && c.DiscountPrice < c.Price && (c.DiscountEndsAt == null || c.DiscountEndsAt > now) ? c.DiscountEndsAt : null,
        c.AverageRating, c.ReviewCount, c.EnrollmentCount, c.TotalLessons, c.TotalDurationSeconds,
        c.IsFeatured, c.PublishedAt,
        new InstructorBriefDto(c.Instructor.Id, c.Instructor.FullName, c.Instructor.AvatarUrl, c.Instructor.Headline),
        new CategoryBriefDto(c.Category.Id, c.Category.Name, c.Category.Slug),
        c.Organization != null && c.Organization.Status == OrganizationStatus.Active
            ? new OrganizationBriefDto(c.Organization.Id, c.Organization.Name, c.Organization.Slug, c.Organization.LogoUrl) : null,
        c.DeliveryMode,
        c.Classes.Where(x => (x.Status == ClassStatus.Open || x.Status == ClassStatus.Confirmed) && x.RegistrationDeadline > now)
            .Min(x => (DateTime?)x.StartDate));

    private IQueryable<Course> Published => db.Courses.AsNoTracking()
        .Where(c => c.Status == CourseStatus.Published && !c.IsDeleted);

    public async Task<HomeDto> GetHomeAsync(CancellationToken ct = default)
    {
        var featured = await Published.Where(c => c.IsFeatured)
            .OrderByDescending(c => c.EnrollmentCount).Take(8).Select(ToSummary).ToListAsync(ct);
        var newest = await Published.OrderByDescending(c => c.PublishedAt).Take(8).Select(ToSummary).ToListAsync(ct);
        var bestSelling = await Published.OrderByDescending(c => c.EnrollmentCount).ThenByDescending(c => c.AverageRating)
            .Take(8).Select(ToSummary).ToListAsync(ct);

        var categories = await db.Categories.AsNoTracking()
            .Where(c => c.IsActive && c.ParentId == null)
            .OrderBy(c => c.DisplayOrder)
            .Select(c => new HomeCategoryDto(c.Id, c.Name, c.Slug, c.IconUrl,
                c.Courses.Count(x => x.Status == CourseStatus.Published && !x.IsDeleted) +
                c.Children.SelectMany(ch => ch.Courses).Count(x => x.Status == CourseStatus.Published && !x.IsDeleted)))
            .ToListAsync(ct);

        var testimonials = await db.Reviews.AsNoTracking()
            .Where(r => !r.IsHidden && r.Rating >= 4 && r.Comment != null && r.Comment.Length >= 30
                        && r.Course.Status == CourseStatus.Published && !r.Course.IsDeleted)
            .OrderByDescending(r => r.Rating).ThenByDescending(r => r.CreatedAt)
            .Take(6)
            .Select(r => new TestimonialDto(r.Id, r.User.FullName, r.User.AvatarUrl, r.Rating, r.Comment!, r.Course.Title, r.Course.Slug))
            .ToListAsync(ct);

        var stats = new HomeStatsDto(
            await Published.CountAsync(ct),
            await db.Enrollments.Select(e => e.UserId).Distinct().CountAsync(ct),
            await Published.Select(c => c.InstructorId).Distinct().CountAsync(ct),
            await db.Certificates.CountAsync(c => !c.IsRevoked, ct));

        var upcomingClasses = await classes.ListUpcomingAsync(4, ct);
        var courseIds = upcomingClasses.Select(c => c.CourseId).ToList();
        var upcomingCourses = await Published.Where(c => courseIds.Contains(c.Id)).Select(ToSummary).ToDictionaryAsync(c => c.Id, ct);
        var upcoming = upcomingClasses.Where(c => upcomingCourses.ContainsKey(c.CourseId))
            .Select(c => new UpcomingClassDto(c, upcomingCourses[c.CourseId])).ToList();

        return new HomeDto(featured, newest, bestSelling, categories, await GetFeaturedInstructorsAsync(6, ct), testimonials, stats, upcoming);
    }

    public async Task<PagedResult<CourseSummaryDto>> SearchAsync(CourseSearchQuery q, CancellationToken ct = default)
    {
        var query = Published;

        if (!string.IsNullOrWhiteSpace(q.Keyword))
            query = await ApplyKeywordAsync(query, q.Keyword, ct);

        if (!string.IsNullOrWhiteSpace(q.Category))
        {
            var slug = q.Category.Trim();
            query = query.Where(c => c.Category.Slug == slug || (c.Category.Parent != null && c.Category.Parent.Slug == slug));
        }

        if (!string.IsNullOrWhiteSpace(q.Organization))
        {
            var org = q.Organization.Trim();
            query = query.Where(c => c.Organization != null && c.Organization.Slug == org && c.Organization.Status == OrganizationStatus.Active);
        }
        if (q.Mode is { } mode) query = query.Where(c => c.DeliveryMode == mode);
        if (q.ByClass == true) query = query.Where(c => c.DeliveryMode != CourseDeliveryMode.SelfPaced);
        if (q.Level is { } level) query = query.Where(c => c.Level == level);
        if (q.InstructorId is { } iid) query = query.Where(c => c.InstructorId == iid);
        if (q.MinRating is { } minRating) query = query.Where(c => c.AverageRating >= minRating);

        var now = DateTime.UtcNow;
        if (q.Free == true)
            query = query.Where(c => c.Price == 0 || (c.DiscountPrice == 0 && (c.DiscountEndsAt == null || c.DiscountEndsAt > now)));
        if (q.MinPrice is { } min)
            query = query.Where(c => (c.DiscountPrice != null && c.DiscountPrice < c.Price && (c.DiscountEndsAt == null || c.DiscountEndsAt > now) ? c.DiscountPrice.Value : c.Price) >= min);
        if (q.MaxPrice is { } max)
            query = query.Where(c => (c.DiscountPrice != null && c.DiscountPrice < c.Price && (c.DiscountEndsAt == null || c.DiscountEndsAt > now) ? c.DiscountPrice.Value : c.Price) <= max);

        query = q.Sort switch
        {
            "popular" => query.OrderByDescending(c => c.EnrollmentCount).ThenByDescending(c => c.AverageRating),
            "rating" => query.OrderByDescending(c => c.AverageRating).ThenByDescending(c => c.ReviewCount),
            "price_asc" => query.OrderBy(c => c.DiscountPrice != null && c.DiscountPrice < c.Price && (c.DiscountEndsAt == null || c.DiscountEndsAt > now) ? c.DiscountPrice.Value : c.Price),
            "price_desc" => query.OrderByDescending(c => c.DiscountPrice != null && c.DiscountPrice < c.Price && (c.DiscountEndsAt == null || c.DiscountEndsAt > now) ? c.DiscountPrice.Value : c.Price),
            _ => query.OrderByDescending(c => c.PublishedAt),
        };

        return await query.Select(ToSummary).ToPagedResultAsync(q.Page, q.PageSize, ct);
    }

    public async Task<Result<CourseDetailDto>> GetDetailAsync(string slug, Guid? userId, bool isAdmin, CancellationToken ct = default)
    {
        var course = await db.Courses.AsNoTracking()
            .Include(c => c.Category)
            .Include(c => c.Instructor)
            .Include(c => c.Organization)
            .Include(c => c.Sections.OrderBy(s => s.SortOrder))
                .ThenInclude(s => s.Lessons.OrderBy(l => l.SortOrder))
            .AsSplitQuery()
            .FirstOrDefaultAsync(c => c.Slug == slug && !c.IsDeleted, ct);

        if (course is null) return Error.NotFound("Không tìm thấy khóa học.");

        var isOwner = userId == course.InstructorId;
        if (course.Status != CourseStatus.Published && !isOwner && !isAdmin)
            return Error.NotFound("Không tìm thấy khóa học.");

        var isEnrolled = userId is { } uid && await db.Enrollments.AnyAsync(e => e.UserId == uid && e.CourseId == course.Id && e.Status != EnrollmentStatus.Revoked, ct);
        var isInCart = userId is { } uid2 && await db.CartItems.AnyAsync(i => i.Cart.UserId == uid2 && i.CourseId == course.Id, ct);

        var distribution = await db.Reviews.AsNoTracking()
            .Where(r => r.CourseId == course.Id && !r.IsHidden)
            .GroupBy(r => r.Rating)
            .Select(g => new { Rating = (int)g.Key, Count = g.Count() })
            .ToListAsync(ct);
        var ratingDistribution = Enumerable.Range(1, 5)
            .ToDictionary(r => r, r => distribution.FirstOrDefault(d => d.Rating == r)?.Count ?? 0);

        var quizCount = await db.Quizzes.CountAsync(q => q.CourseId == course.Id, ct);
        var instructor = (await LoadInstructorProfilesAsync(db.Users.Where(u => u.Id == course.InstructorId), ct)).First();

        var sections = course.Sections.Select(s => new CurriculumSectionDto(
            s.Id, s.Title, s.Description, s.SortOrder, s.Lessons.Count, s.Lessons.Sum(l => l.DurationSeconds),
            s.Lessons.Select(l => new CurriculumLessonDto(l.Id, l.Title, l.Type, l.DurationSeconds, l.IsPreview,
                !l.IsPreview ? null : l.VideoPublicId is { Length: > 0 } vid ? storage.GetSignedUrl(vid, StoredFileKind.Video) : l.VideoUrl)).ToList())).ToList();

        return new CourseDetailDto(
            course.Id, course.Title, course.Slug, course.ShortDescription, course.Description,
            ContentSanitizer.FromJsonList(course.Requirements), ContentSanitizer.FromJsonList(course.Outcomes),
            course.ThumbnailUrl, course.PreviewVideoUrl, course.Language, course.Level,
            course.Price, course.IsDiscountActive(DateTime.UtcNow) ? course.DiscountPrice : null, course.EffectivePrice,
            course.IsDiscountActive(DateTime.UtcNow) ? course.DiscountEndsAt : null, course.Status,
            course.AverageRating, course.ReviewCount, course.EnrollmentCount, course.TotalLessons, course.TotalDurationSeconds,
            quizCount, course.PublishedAt, course.UpdatedAt,
            new CategoryBriefDto(course.Category.Id, course.Category.Name, course.Category.Slug),
            instructor, sections, ratingDistribution, isEnrolled, isInCart, isOwner,
            course.Organization is { Status: OrganizationStatus.Active } org ? new OrganizationBriefDto(org.Id, org.Name, org.Slug, org.LogoUrl) : null,
            course.DeliveryMode,
            course.DeliveryMode == CourseDeliveryMode.SelfPaced ? null : await classes.ListForCourseAsync(course.Id, ct));
    }

    public async Task<Result<PagedResult<ReviewDto>>> GetReviewsAsync(Guid courseId, PagedQuery query, CancellationToken ct = default)
    {
        if (!await Published.AnyAsync(c => c.Id == courseId, ct)) return Error.NotFound("Không tìm thấy khóa học.");

        return await db.Reviews.AsNoTracking()
            .Where(r => r.CourseId == courseId && !r.IsHidden)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new ReviewDto(r.Id, r.UserId, r.User.FullName, r.User.AvatarUrl, r.Rating, r.Comment,
                r.InstructorReply, r.RepliedAt, r.CreatedAt, r.UpdatedAt))
            .ToPagedResultAsync(query.Page, query.PageSize, ct);
    }

    public async Task<IReadOnlyList<InstructorProfileDto>> GetFeaturedInstructorsAsync(int take, CancellationToken ct = default)
    {
        var instructorIds = db.Courses.Where(c => c.Status == CourseStatus.Published && !c.IsDeleted).Select(c => c.InstructorId);
        var profiles = await LoadInstructorProfilesAsync(db.Users.Where(u => u.IsActive && instructorIds.Contains(u.Id)), ct);
        return profiles.OrderByDescending(p => p.TotalStudents).ThenByDescending(p => p.AverageRating).Take(take).ToList();
    }

    internal static async Task<List<InstructorProfileDto>> LoadInstructorProfilesAsync(IQueryable<AppUser> users, CancellationToken ct)
    {
        var rows = await users.AsNoTracking().Select(u => new
        {
            u.Id, u.FullName, u.AvatarUrl, u.Headline, u.Bio, u.IsVerifiedInstructor,
            Courses = u.TaughtCourses.Count(c => c.Status == CourseStatus.Published && !c.IsDeleted),
            Students = u.TaughtCourses.Where(c => !c.IsDeleted).Sum(c => c.EnrollmentCount),
            Reviews = u.TaughtCourses.Where(c => !c.IsDeleted).Sum(c => c.ReviewCount),
            Ratings = u.TaughtCourses.Where(c => !c.IsDeleted && c.ReviewCount > 0)
                .Select(c => new { c.AverageRating, c.ReviewCount }).ToList(),
        }).ToListAsync(ct);

        return rows.Select(r =>
        {
            var reviewTotal = r.Ratings.Sum(x => x.ReviewCount);
            var avg = reviewTotal == 0 ? 0 : Math.Round(r.Ratings.Sum(x => x.AverageRating * x.ReviewCount) / reviewTotal, 2);
            return new InstructorProfileDto(r.Id, r.FullName, r.AvatarUrl, r.Headline, r.Bio, r.Courses, r.Students, r.Reviews, avg, r.IsVerifiedInstructor);
        }).ToList();
    }
}
