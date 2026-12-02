using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using OnlineLearning.Application.Common.Interfaces;
using OnlineLearning.Domain.Common;
using OnlineLearning.Domain.Entities;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Infrastructure.Persistence;

/// <param name="publisher">Đẩy thông báo mới realtime sau khi lưu; null khi chạy công cụ (migration, seed) không có kênh realtime.</param>
public class AppDbContext(DbContextOptions<AppDbContext> options, INotificationPublisher? publisher = null)
    : IdentityDbContext<AppUser, AppRole, Guid>(options), IAppDbContext
{
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Course> Courses => Set<Course>();
    public DbSet<CourseSection> CourseSections => Set<CourseSection>();
    public DbSet<Lesson> Lessons => Set<Lesson>();
    public DbSet<LessonResource> LessonResources => Set<LessonResource>();
    public DbSet<Enrollment> Enrollments => Set<Enrollment>();
    public DbSet<LessonProgress> LessonProgress => Set<LessonProgress>();
    public DbSet<Cart> Carts => Set<Cart>();
    public DbSet<CartItem> CartItems => Set<CartItem>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<Coupon> Coupons => Set<Coupon>();
    public DbSet<Quiz> Quizzes => Set<Quiz>();
    public DbSet<Question> Questions => Set<Question>();
    public DbSet<AnswerOption> AnswerOptions => Set<AnswerOption>();
    public DbSet<QuizAttempt> QuizAttempts => Set<QuizAttempt>();
    public DbSet<QuizAnswer> QuizAnswers => Set<QuizAnswer>();
    public DbSet<Certificate> Certificates => Set<Certificate>();
    public DbSet<Review> Reviews => Set<Review>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<InstructorExperience> InstructorExperiences => Set<InstructorExperience>();
    public DbSet<Conversation> Conversations => Set<Conversation>();
    public DbSet<Message> Messages => Set<Message>();
    public DbSet<UserPoints> UserPoints => Set<UserPoints>();
    public DbSet<PointTransaction> PointTransactions => Set<PointTransaction>();
    public DbSet<PointRule> PointRules => Set<PointRule>();
    public DbSet<DailyCheckIn> DailyCheckIns => Set<DailyCheckIn>();
    public DbSet<CourseShare> CourseShares => Set<CourseShare>();
    public DbSet<CourseShareOpen> CourseShareOpens => Set<CourseShareOpen>();
    public DbSet<PointRedemption> PointRedemptions => Set<PointRedemption>();
    public DbSet<ReferralCode> ReferralCodes => Set<ReferralCode>();
    public DbSet<Referral> Referrals => Set<Referral>();
    public DbSet<InstructorEarning> InstructorEarnings => Set<InstructorEarning>();
    public DbSet<InstructorPayout> InstructorPayouts => Set<InstructorPayout>();
    public DbSet<RefundRequest> RefundRequests => Set<RefundRequest>();
    public DbSet<WishlistItem> WishlistItems => Set<WishlistItem>();
    public DbSet<Bundle> Bundles => Set<Bundle>();
    public DbSet<AdBanner> AdBanners => Set<AdBanner>();
    public DbSet<SupportChat> SupportChats => Set<SupportChat>();
    public DbSet<SupportChatMessage> SupportChatMessages => Set<SupportChatMessage>();
    public DbSet<ContentReport> ContentReports => Set<ContentReport>();
    public DbSet<SitePage> SitePages => Set<SitePage>();
    public DbSet<BundleCourse> BundleCourses => Set<BundleCourse>();
    public DbSet<CourseGift> CourseGifts => Set<CourseGift>();
    public DbSet<LessonQuestion> LessonQuestions => Set<LessonQuestion>();
    public DbSet<LessonAnswer> LessonAnswers => Set<LessonAnswer>();
    public DbSet<LessonNote> LessonNotes => Set<LessonNote>();
    public DbSet<QuizAttemptGrant> QuizAttemptGrants => Set<QuizAttemptGrant>();
    public DbSet<LearningSupportRequest> LearningSupportRequests => Set<LearningSupportRequest>();
    public DbSet<LearningActionLog> LearningActionLogs => Set<LearningActionLog>();
    public DbSet<InstructorApplication> InstructorApplications => Set<InstructorApplication>();
    public DbSet<AdminAuditLog> AdminAuditLogs => Set<AdminAuditLog>();
    public DbSet<SystemSetting> SystemSettings => Set<SystemSetting>();
    public DbSet<Announcement> Announcements => Set<Announcement>();
    public DbSet<Organization> Organizations => Set<Organization>();
    public DbSet<OrganizationMember> OrganizationMembers => Set<OrganizationMember>();
    public DbSet<OrganizationInvitation> OrganizationInvitations => Set<OrganizationInvitation>();
    public DbSet<CourseClass> CourseClasses => Set<CourseClass>();
    public DbSet<ClassSession> ClassSessions => Set<ClassSession>();
    public DbSet<SessionAttendance> SessionAttendances => Set<SessionAttendance>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // Đổi tên bảng Identity: AspNetUsers -> Users ...
        builder.Entity<AppUser>().ToTable("Users");
        builder.Entity<AppRole>().ToTable("Roles");
        builder.Entity<IdentityUserRole<Guid>>().ToTable("UserRoles");
        builder.Entity<IdentityUserClaim<Guid>>().ToTable("UserClaims");
        builder.Entity<IdentityUserLogin<Guid>>().ToTable("UserLogins");
        builder.Entity<IdentityUserToken<Guid>>().ToTable("UserTokens");
        builder.Entity<IdentityRoleClaim<Guid>>().ToTable("RoleClaims");

        builder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);

        if (IsSqlite)
        {
            // Chỉ dùng cho kiểm thử tích hợp (SQLite in-memory): SQLite không tự sinh rowversion.
            foreach (var entity in builder.Model.GetEntityTypes())
            {
                var rowVersion = entity.FindProperty("RowVersion");
                if (rowVersion is not null)
                    builder.Entity(entity.ClrType).Property("RowVersion").ValueGeneratedNever().IsConcurrencyToken(false);
            }
        }
    }

    private bool IsSqlite => Database.ProviderName == "Microsoft.EntityFrameworkCore.Sqlite";

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        if (IsSqlite)
            configurationBuilder.Properties<decimal>().HaveConversion<double>(); // SQLite không hỗ trợ SUM/ORDER BY trên decimal
        else
            configurationBuilder.Properties<decimal>().HavePrecision(18, 2); // Tiền VND mặc định decimal(18,2)

        // Mọi thời gian lưu UTC; khi đọc ra gắn Kind=Utc để JSON có hậu tố "Z" (client tự đổi sang giờ Việt Nam)
        configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
        configurationBuilder.Properties<DateTime?>().HaveConversion<NullableUtcDateTimeConverter>();

        // Enum lưu dạng chuỗi
        configurationBuilder.Properties<CourseLevel>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<CourseDeliveryMode>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<MeetingPlatform>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<AdPlacement>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<SupportChatStatus>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<SupportSender>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<ReportTarget>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<ReportStatus>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<ClassStatus>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<CourseStatus>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<LessonType>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<EnrollmentStatus>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<OrderStatus>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<PaymentProvider>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<PaymentStatus>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<DiscountType>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<QuestionType>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<NotificationType>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<EarningType>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<PayoutStatus>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<RefundRequestStatus>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<GiftStatus>().HaveConversion<string>().HaveMaxLength(20);
    }

    public override async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        // Thông báo mới trong lần lưu này → đẩy realtime sau khi lưu thành công
        var added = publisher is null ? [] : ChangeTracker.Entries<Notification>().Where(e => e.State == EntityState.Added).Select(e => e.Entity).ToList();

        foreach (var entry in ChangeTracker.Entries<AuditableEntity>())
        {
            if (entry.State == EntityState.Added && entry.Entity.CreatedAt == default)
                entry.Entity.CreatedAt = now;
            else if (entry.State == EntityState.Modified)
                entry.Entity.UpdatedAt = now;
        }

        // Cột tìm kiếm tương đối của khóa học luôn đồng bộ với tiêu đề và mô tả ngắn
        foreach (var entry in ChangeTracker.Entries<Course>())
        {
            if (entry.State is EntityState.Added or EntityState.Modified)
                entry.Entity.SearchText = BuildCourseSearchText(entry.Entity);
        }

        foreach (var entry in ChangeTracker.Entries<AppUser>())
        {
            if (entry.State == EntityState.Added && entry.Entity.CreatedAt == default)
                entry.Entity.CreatedAt = now;
            else if (entry.State == EntityState.Modified)
                entry.Entity.UpdatedAt = now;
        }

        var result = await base.SaveChangesAsync(cancellationToken);
        if (added.Count > 0)
        {
            var items = added.Select(n => new PublishedNotification(n.Id, n.UserId, n.Title, n.Message, n.Type.ToString(), n.Link, n.CreatedAt)).ToList();
            // Gửi nền, không chờ: thao tác chính trả kết quả ngay; lỗi kết nối realtime không làm hỏng thao tác (người dùng vẫn thấy khi tải lại)
            _ = Task.Run(async () =>
            {
                try { await publisher!.PublishAsync(items, CancellationToken.None); }
                catch { /* bỏ qua */ }
            }, CancellationToken.None);
        }
        return result;
    }

    public static string BuildCourseSearchText(Course c)
    {
        var text = Application.Common.Helpers.SlugHelper.NormalizeSearch($"{c.Title} {c.ShortDescription}");
        return text.Length > 1000 ? text[..1000] : text;
    }
}

internal sealed class UtcDateTimeConverter() : Microsoft.EntityFrameworkCore.Storage.ValueConversion.ValueConverter<DateTime, DateTime>(
    v => v.Kind == DateTimeKind.Utc ? v : v.ToUniversalTime(),
    v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

internal sealed class NullableUtcDateTimeConverter() : Microsoft.EntityFrameworkCore.Storage.ValueConversion.ValueConverter<DateTime?, DateTime?>(
    v => v.HasValue ? (v.Value.Kind == DateTimeKind.Utc ? v : v.Value.ToUniversalTime()) : v,
    v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : v);
