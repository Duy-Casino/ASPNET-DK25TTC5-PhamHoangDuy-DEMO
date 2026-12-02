using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using OnlineLearning.Application.Common.Helpers;
using OnlineLearning.Domain.Constants;
using OnlineLearning.Domain.Entities;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Infrastructure.Persistence.Seed;

/// <summary>
/// Áp dụng migration và tạo dữ liệu: vai trò, danh mục, tài khoản demo, khóa học mẫu, đơn hàng, đánh giá, mã giảm giá.
/// Mật khẩu demo đọc từ cấu hình "Seed:DemoPassword" (User Secrets) — không hard-code.
/// </summary>
public static class DbSeeder
{
    public static async Task SeedAsync(IServiceProvider services, CancellationToken ct = default, bool migrate = true)
    {
        using var scope = services.CreateScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<AppDbContext>();
        var logger = sp.GetRequiredService<ILoggerFactory>().CreateLogger(nameof(DbSeeder));
        var config = sp.GetRequiredService<IConfiguration>();

        if (DependencyInjection.IsSqliteDemo(config))
        {
            if (!await db.Database.EnsureCreatedAsync(ct)) await AddMissingSqliteTablesAsync(db, logger, ct);
        }
        else if (migrate) await db.Database.MigrateAsync(ct);

        await SeedRolesAsync(sp.GetRequiredService<RoleManager<AppRole>>());
        await SeedCategoriesAsync(db, ct);
        await SeedPointRulesAsync(db, ct);
        await BackfillCourseSearchTextAsync(db, ct);

        var demoPassword = config["Seed:DemoPassword"];
        if (string.IsNullOrWhiteSpace(demoPassword))
        {
            logger.LogWarning("Bỏ qua tài khoản và khóa học demo: chưa cấu hình Seed:DemoPassword.");
            return;
        }

        var userManager = sp.GetRequiredService<UserManager<AppUser>>();
        await EnsureUserAsync(userManager, "admin@eduviet.local", "Quản trị viên", demoPassword, [Roles.Admin], logger);
        foreach (var i in SampleData.Instructors)
        {
            var u = await EnsureUserAsync(userManager, i.Email, i.FullName, demoPassword, [Roles.Instructor, Roles.Student], logger);
            if (u is not null && u.Headline is null)
            {
                u.Headline = i.Headline;
                u.Bio = i.Bio;
                await userManager.UpdateAsync(u);
            }
        }
        foreach (var s in SampleData.Students)
            await EnsureUserAsync(userManager, s.Email, s.FullName, demoPassword, [Roles.Student], logger);

        if (!await db.Courses.AnyAsync(ct))
        {
            await SeedCoursesAsync(db, ct);
            await SeedOrdersAndReviewsAsync(db, ct);
            await SeedCouponsAsync(db, ct);
            logger.LogInformation("Đã tạo {Count} khóa học mẫu.", SampleData.Courses.Length);
        }

        if (!await db.Quizzes.AnyAsync(ct) && await db.Courses.AnyAsync(ct))
        {
            await SeedQuizzesAndProgressAsync(db, ct);
            logger.LogInformation("Đã tạo bài kiểm tra và tiến độ học mẫu.");
        }

        await SeedInstructorAvatarsAsync(db, ct);

        // Video mẫu cũ (máy chủ ngoài đã chặn) → video mẫu đóng gói cùng Frontend
        var moved = await db.Lessons.Where(l => l.VideoUrl == SampleData.LegacySampleVideo)
            .ExecuteUpdateAsync(s => s.SetProperty(l => l.VideoUrl, SampleData.SampleVideo), ct);
        moved += await db.Courses.Where(c => c.PreviewVideoUrl == SampleData.LegacySampleVideo)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.PreviewVideoUrl, SampleData.SampleVideo), ct);
        if (moved > 0) logger.LogInformation("Đã chuyển {Count} video mẫu sang /videos/demo.", moved);

        if (!await db.Bundles.AnyAsync(ct) && await db.Courses.AnyAsync(ct))
        {
            await SeedBundlesAndFlashSaleAsync(db, ct);
            logger.LogInformation("Đã tạo combo mẫu và flash sale mẫu.");
        }

        if (!await db.Organizations.AnyAsync(ct) && await db.Courses.AnyAsync(ct))
        {
            var owner = await EnsureUserAsync(userManager, SampleData.OrganizationOwnerEmail, "Đặng Thu Trang", demoPassword, [Roles.Instructor, Roles.Student], logger);
            if (owner is not null)
            {
                await SeedOrganizationAsync(db, owner, ct);
                logger.LogInformation("Đã tạo đơn vị liên kết mẫu.");
            }
        }

        if (!await db.InstructorEarnings.AnyAsync(ct) && await db.Orders.AnyAsync(o => o.Status == OrderStatus.Paid, ct))
        {
            await SeedInstructorEarningsAsync(db, config, ct);
            logger.LogInformation("Đã ghi sổ thu nhập giảng viên cho các đơn mẫu.");
        }

        // Đơn vị liên kết mẫu theo lĩnh vực (thêm được vào DB demo đã có)
        if (await db.Courses.AnyAsync(ct))
        {
            var added = await SeedPartnersAsync(db, userManager, demoPassword, config, logger, ct);
            if (added > 0) logger.LogInformation("Đã tạo {Count} đơn vị liên kết mẫu kèm khóa học.", added);
        }
        if (await db.Organizations.AnyAsync(ct))
        {
            var classCourses = await SeedClassCoursesAsync(db, config, ct);
            if (classCourses > 0) logger.LogInformation("Đã tạo {Count} khóa học theo lớp mẫu.", classCourses);
        }

        if (!await db.AdBanners.AnyAsync(ct) && await db.Organizations.AnyAsync(ct))
        {
            SeedAds(db);
            await db.SaveChangesAsync(ct);
            logger.LogInformation("Đã tạo banner quảng cáo mẫu.");
        }

        if (!await db.SupportChats.AnyAsync(ct))
        {
            SeedSupportChats(db);
            await db.SaveChangesAsync(ct);
            logger.LogInformation("Đã tạo cuộc trò chuyện tư vấn mẫu.");
        }

        if (!await db.InstructorExperiences.AnyAsync(ct))
        {
            await SeedInstructorProfilesAsync(db, ct);
            logger.LogInformation("Đã tạo hồ sơ giảng viên và tin nhắn mẫu.");
        }

        logger.LogInformation("Seed dữ liệu hoàn tất.");
    }

    /// <summary>
    /// Chế độ demo SQLite tạo schema bằng EnsureCreated, không có migration: khi phiên bản mới thêm bảng,
    /// file DB demo cũ thiếu bảng đó. Tạo các bảng (và chỉ mục của chúng) còn thiếu, giữ nguyên dữ liệu đang có.
    /// </summary>
    private static async Task AddMissingSqliteTablesAsync(AppDbContext db, ILogger logger, CancellationToken ct)
    {
        var existing = (await db.Database.SqlQueryRaw<string>("SELECT name AS Value FROM sqlite_master WHERE type = 'table'").ToListAsync(ct))
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        var missing = db.Model.GetEntityTypes().Select(e => e.GetTableName()).OfType<string>().Distinct()
            .Where(t => !existing.Contains(t)).ToList();
        await AddMissingSqliteColumnsAsync(db, existing, logger, ct);
        if (missing.Count == 0) return;

        static string? TableOf(string stmt, string keyword)
        {
            var i = stmt.IndexOf(keyword, StringComparison.Ordinal);
            if (i < 0) return null;
            var start = stmt.IndexOf('"', i + keyword.Length);
            var end = start < 0 ? -1 : stmt.IndexOf('"', start + 1);
            return end > start ? stmt[(start + 1)..end] : null;
        }

        var statements = db.Database.GenerateCreateScript()
            .Split(";" + Environment.NewLine, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(x => x.TrimEnd(';'))
            .Where(x => x.Length > 0)
            .ToList();
        foreach (var stmt in statements)
        {
            var table = stmt.StartsWith("CREATE TABLE", StringComparison.Ordinal) ? TableOf(stmt, "CREATE TABLE")
                : stmt.Contains(" INDEX ", StringComparison.Ordinal) ? TableOf(stmt, " ON ")
                : null;
            if (table is not null && missing.Contains(table)) await db.Database.ExecuteSqlRawAsync(stmt, ct);
        }
        logger.LogInformation("DB demo: đã tạo thêm {Count} bảng mới: {Tables}", missing.Count, string.Join(", ", missing));
    }

    /// <summary>Hai cuộc trò chuyện tư vấn mẫu của khách chưa đăng nhập (một đang chờ trả lời, một đã kết thúc).</summary>
    private static void SeedSupportChats(AppDbContext db)
    {
        var now = DateTime.UtcNow;
        SupportChat Chat(string name, string? contact, string page, SupportChatStatus status, int minutesAgo, int unread, params (SupportSender Sender, string Body, int MinutesAgo)[] messages)
        {
            var chat = new SupportChat
            {
                Id = Guid.NewGuid(), VisitorKey = Convert.ToHexString(System.Security.Cryptography.RandomNumberGenerator.GetBytes(24)).ToLowerInvariant(),
                VisitorName = name, VisitorContact = contact, PageUrl = page, Status = status, CreatedAt = now.AddMinutes(-minutesAgo),
                LastMessageAt = now.AddMinutes(-messages.Where(m => m.Sender != SupportSender.System).Min(m => m.MinutesAgo)),
                LastMessagePreview = messages.Last(m => m.Sender != SupportSender.System).Body, UnreadByAgent = unread,
                ClosedAt = status == SupportChatStatus.Closed ? now.AddMinutes(-messages.Min(m => m.MinutesAgo)) : null,
            };
            foreach (var (sender, body, ago) in messages)
                chat.Messages.Add(new SupportChatMessage { ChatId = chat.Id, Sender = sender, Body = body, CreatedAt = now.AddMinutes(-ago) });
            db.SupportChats.Add(chat);
            return chat;
        }

        Chat("Chị Ngọc Hân", "0909 123 456", "/khoa-hoc/luyen-noi-ielts-speaking-lop-truc-tuyen-buoi-toi", SupportChatStatus.Open, 12, 2,
            (SupportSender.Visitor, "Cho mình hỏi lớp IELTS Speaking K15 còn chỗ không ạ?", 12),
            (SupportSender.System, "Cảm ơn bạn đã liên hệ EduViet! Tư vấn viên sẽ trả lời trong ít phút.", 12),
            (SupportSender.Visitor, "Nếu bận buổi tối thứ 4 thì có xem lại bản ghi được không?", 10));
        Chat("Anh Minh", null, "/khoa-hoc/excel-tu-co-ban-den-nang-cao", SupportChatStatus.Closed, 1500, 0,
            (SupportSender.Visitor, "Khóa Excel có cấp chứng chỉ không bạn?", 1500),
            (SupportSender.System, "Cảm ơn bạn đã liên hệ EduViet! Tư vấn viên sẽ trả lời trong ít phút.", 1500),
            (SupportSender.Agent, "Dạ có ạ. Hoàn thành các bài bắt buộc và bài kiểm tra là anh nhận chứng chỉ PDF có mã xác minh.", 1495),
            (SupportSender.Visitor, "Cảm ơn bạn nhé!", 1490),
            (SupportSender.System, "Tư vấn viên đã kết thúc cuộc trò chuyện. Bạn vẫn có thể nhắn tiếp nếu cần hỗ trợ thêm.", 1485));
    }

    /// <summary>Banner quảng cáo mẫu của các đơn vị liên kết (ảnh SVG đóng gói cùng Frontend, liên kết trong trang).</summary>
    private static void SeedAds(AppDbContext db)
    {
        void Add(string title, string advertiser, AdPlacement placement, string image, string alt, string link, int priority, long views, long clicks) =>
            db.AdBanners.Add(new AdBanner
            {
                Title = title, Advertiser = advertiser, Placement = placement, ImageUrl = $"/banners/demo/{image}", AltText = alt, LinkUrl = link,
                Priority = priority, IsActive = true, Impressions = views, Clicks = clicks,
            });

        Add("IELTS Speaking K15", "Trung tâm Anh ngữ Mekong", AdPlacement.HomeHero, "hero-mekong-ielts.svg",
            "Luyện nói IELTS Speaking qua Zoom, lớp nhỏ tối đa 12 học viên, giảm 20% học phí lớp K15",
            "/khoa-hoc/luyen-noi-ielts-speaking-lop-truc-tuyen-buoi-toi", 90, 1240, 58);
        Add("Power BI cho dân văn phòng", "Trung tâm Tin học DataPro", AdPlacement.HomeHero, "hero-datapro-powerbi.svg",
            "Khóa Power BI phân tích dữ liệu kinh doanh của Trung tâm Tin học DataPro, có chứng chỉ xác minh",
            "/khoa-hoc/power-bi-phan-tich-du-lieu-kinh-doanh", 80, 980, 31);
        Add("Combo tiết kiệm", "EduViet", AdPlacement.HomeHero, "hero-combo.svg",
            "Combo khóa học tiết kiệm đến 35% theo lộ trình tin học văn phòng, tiếng Anh, kỹ năng làm việc", "/combo", 50, 860, 22);
        Add("Workshop kế hoạch kinh doanh 2027", "Viện Doanh Trí", AdPlacement.HomeMiddle, "middle-doanhtri-workshop.svg",
            "Workshop lập kế hoạch kinh doanh 2027 qua Microsoft Teams của Viện Doanh Trí",
            "/khoa-hoc/workshop-lap-ke-hoach-kinh-doanh-nam-2027", 70, 640, 19);
        Add("Luyện thi HSK", "Trung tâm Hoa ngữ Đông Phương", AdPlacement.CatalogInline, "catalog-hoangu-hsk.svg",
            "Luyện thi HSK 3 – HSK 4 lộ trình 3 tháng tại Trung tâm Hoa ngữ Đông Phương", "/khoa-hoc/luyen-thi-hsk-3-hsk-4", 60, 1530, 27);
        Add("Tin học văn phòng cấp tốc", "Trung tâm Tin học Sao Việt", AdPlacement.SideRail, "rail-saoviet.svg",
            "Tin học văn phòng cấp tốc Word, Excel, PowerPoint của Trung tâm Tin học Sao Việt", "/don-vi/trung-tam-tin-hoc-sao-viet", 60, 410, 6);
        Add("Tiếng Anh giao tiếp", "Trung tâm Anh ngữ Mekong", AdPlacement.SideRail, "rail-mekong.svg",
            "Tiếng Anh giao tiếp cho người đi làm, lớp nhỏ 12 học viên của Trung tâm Anh ngữ Mekong", "/don-vi/trung-tam-anh-ngu-mekong", 50, 395, 4);
    }

    /// <summary>Hai combo mẫu (giá combo thấp hơn tổng giá gốc) và một khóa học flash sale kết thúc sau 3 ngày.</summary>
    private static async Task SeedBundlesAndFlashSaleAsync(AppDbContext db, CancellationToken ct)
    {
        var published = await db.Courses.Where(c => c.Status == CourseStatus.Published && !c.IsDeleted).ToListAsync(ct);
        Course? Find(string title) => published.FirstOrDefault(c => c.Title == title);

        void AddBundle(string title, string description, decimal price, params string[] titles)
        {
            var courses = titles.Select(Find).OfType<Course>().ToList();
            if (courses.Count < 2 || price >= courses.Sum(c => c.Price)) return;
            var bundle = new Bundle
            {
                Title = title, Slug = "combo-" + SlugHelper.Slugify(title), Description = description, Price = price, IsActive = true,
            };
            for (var i = 0; i < courses.Count; i++) bundle.Courses.Add(new BundleCourse { CourseId = courses[i].Id, SortOrder = i });
            db.Bundles.Add(bundle);
        }

        AddBundle("Lập trình web với .NET và React", "Lộ trình trọn gói từ C# cơ bản, xây dựng Web API đến giao diện React.", 1_490_000,
            "Lập trình C# từ cơ bản đến nâng cao", "ASP.NET Core Web API thực chiến", "ReactJS và TypeScript cho người mới");
        AddBundle("Phân tích dữ liệu văn phòng", "Thành thạo Excel rồi dựng dashboard Power BI cho báo cáo kinh doanh.", 990_000,
            "Excel từ cơ bản đến nâng cao", "Power BI phân tích dữ liệu kinh doanh");

        if (Find("Photoshop cơ bản cho người đi làm") is { DiscountPrice: not null } sale)
            sale.DiscountEndsAt = DateTime.UtcNow.AddDays(3);
        await db.SaveChangesAsync(ct);
    }

    /// <summary>Cột mới trên bảng đã có (ví dụ Courses.DiscountEndsAt): thêm bằng ALTER TABLE ADD COLUMN, cột bắt buộc lấy giá trị mặc định 0/''.</summary>
    private static async Task AddMissingSqliteColumnsAsync(AppDbContext db, HashSet<string> existingTables, ILogger logger, CancellationToken ct)
    {
        foreach (var entity in db.Model.GetEntityTypes().Where(e => e.GetTableName() is { } t && existingTables.Contains(t) && e.GetViewName() is null))
        {
            var table = entity.GetTableName()!;
            var store = Microsoft.EntityFrameworkCore.Metadata.StoreObjectIdentifier.Table(table, null);
            var columns = (await db.Database.SqlQueryRaw<string>($"SELECT name AS Value FROM pragma_table_info('{table}')").ToListAsync(ct))
                .ToHashSet(StringComparer.OrdinalIgnoreCase);
            foreach (var prop in entity.GetProperties())
            {
                var column = prop.GetColumnName(store);
                if (column is null || columns.Contains(column)) continue;
                var type = prop.GetColumnType(store) ?? "TEXT";
                // Giá trị mặc định đã khai báo (ví dụ enum lưu dạng chuỗi) thay cho '' hoặc 0
                var configured = prop.GetDefaultValue(store);
                var provider = configured is null ? null : prop.GetTypeMapping().Converter?.ConvertToProvider(configured) ?? configured;
                var defaultSql = provider switch
                {
                    string s => $"'{s.Replace("'", "''")}'",
                    bool b => b ? "1" : "0",
                    null => type.Equals("TEXT", StringComparison.OrdinalIgnoreCase) ? "''" : "0",
                    _ => Convert.ToString(provider, System.Globalization.CultureInfo.InvariantCulture),
                };
                var sql = prop.IsNullable
                    ? $"ALTER TABLE \"{table}\" ADD COLUMN \"{column}\" {type} NULL"
                    : $"ALTER TABLE \"{table}\" ADD COLUMN \"{column}\" {type} NOT NULL DEFAULT {defaultSql}";
                await db.Database.ExecuteSqlRawAsync(sql, ct);
                columns.Add(column);
                logger.LogInformation("DB demo: thêm cột {Table}.{Column}", table, column);
            }
        }
    }

    /// <summary>
    /// Sổ thu nhập giảng viên cho các đơn đã thanh toán có sẵn (đơn mẫu tạo trực tiếp, không qua luồng thanh toán),
    /// kèm một lần chi trả mẫu cho giảng viên có thu nhập cao nhất để màn hình rút tiền có dữ liệu.
    /// </summary>
    private static async Task SeedInstructorEarningsAsync(AppDbContext db, IConfiguration config, CancellationToken ct)
    {
        var share = config.GetValue("Revenue:InstructorSharePercent", 70m);
        var holdDays = config.GetValue("Revenue:HoldDays", 7);
        var orders = await db.Orders.Include(o => o.Items)
            .Where(o => o.Status == OrderStatus.Paid && o.PaidAt != null).ToListAsync(ct);
        var rows = orders.SelectMany(o => Application.Features.Revenue.EarningLedger.BuildSales(o, o.PaidAt!.Value, share, holdDays)).ToList();
        // Khóa học thuộc đơn vị: ghi vào sổ của đơn vị
        var orgShare = config.GetValue("Revenue:OrganizationSharePercent", 75m);
        var owned = await db.Courses.Where(c => c.OrganizationId != null)
            .Select(c => new { c.Id, Org = c.OrganizationId!.Value, Share = c.Organization!.RevenueSharePercent }).ToDictionaryAsync(c => c.Id, ct);
        foreach (var r in rows)
            if (owned.TryGetValue(r.CourseId, out var o)) Application.Features.Revenue.EarningLedger.AssignToOrganization(r, o.Org, o.Share ?? orgShare);
        db.InstructorEarnings.AddRange(rows);

        var now = DateTime.UtcNow;
        var top = rows.Where(r => r.AvailableAt <= now).GroupBy(r => r.InstructorId)
            .Select(g => new { InstructorId = g.Key, Available = g.Sum(r => r.Amount) })
            .OrderByDescending(x => x.Available).FirstOrDefault();
        if (top is not null && top.Available >= 400_000)
        {
            db.InstructorPayouts.Add(new InstructorPayout
            {
                InstructorId = top.InstructorId,
                Amount = Math.Floor(top.Available / 2 / 100_000) * 100_000,
                Status = PayoutStatus.Paid,
                BankName = "Vietcombank",
                BankAccountNumber = "0011000123456",
                BankAccountName = "TAI KHOAN MAU",
                TransferReference = "FT26300DEMO01",
                AdminNote = "Chi trả mẫu (dữ liệu demo)",
                CreatedAt = now.AddDays(-20),
                ProcessedAt = now.AddDays(-19),
            });
        }
        await db.SaveChangesAsync(ct);
    }

    /// <summary>
    /// Quy tắc điểm thưởng mặc định. Chỉ thêm quy tắc còn thiếu — không ghi đè cấu hình Admin đã chỉnh.
    /// </summary>
    internal static async Task SeedPointRulesAsync(AppDbContext db, CancellationToken ct)
    {
        var defaults = new[]
        {
            new PointRule { Key = PointRuleKeys.Purchase, Name = "Mua khóa học", Description = "Cộng điểm theo giá trị đơn hàng sau khi thanh toán thành công.", Points = 10, AmountUnit = 100_000, SortOrder = 1 },
            new PointRule { Key = PointRuleKeys.CourseCompletion, Name = "Hoàn thành khóa học", Description = "Học hết nội dung bắt buộc và đạt bài kiểm tra bắt buộc.", Points = 100, SortOrder = 2 },
            new PointRule { Key = PointRuleKeys.DailyCheckIn, Name = "Điểm danh hằng ngày", Description = "Ghé EduViet và điểm danh mỗi ngày.", Points = 5, SortOrder = 3 },
            new PointRule { Key = PointRuleKeys.CheckInStreak, Name = "Điểm danh liên tục 7 ngày", Description = "Thưởng thêm mỗi khi đủ chuỗi điểm danh liên tục.", Points = 30, Threshold = 7, SortOrder = 4 },
            new PointRule { Key = PointRuleKeys.CourseShare, Name = "Chia sẻ khóa học", Description = "Chia sẻ liên kết khóa học qua Facebook, Zalo hoặc sao chép liên kết.", Points = 5, SortOrder = 5 },
            new PointRule { Key = PointRuleKeys.Referral, Name = "Giới thiệu bạn bè", Description = "Bạn bè đăng ký bằng mã của bạn và mua khóa học thành công.", Points = 50, SortOrder = 6 },
            new PointRule { Key = PointRuleKeys.RedeemVoucher, Name = "Đổi điểm lấy mã giảm giá", Description = "Mã giảm giá cá nhân, dùng một lần trong 90 ngày.", Points = 100, AmountUnit = 10_000, Threshold = 100, SortOrder = 7 },
            new PointRule { Key = PointRuleKeys.CheckoutPoints, Name = "Dùng điểm khi thanh toán", Description = "Trừ điểm trực tiếp vào giá khóa học khi thanh toán. Ngưỡng là phần trăm tối đa của đơn được trả bằng điểm.", Points = 1, AmountUnit = 100, Threshold = 50, SortOrder = 8 },
        };
        var existing = await db.PointRules.Select(r => r.Key).ToListAsync(ct);
        var missing = defaults.Where(d => !existing.Contains(d.Key)).ToList();
        if (missing.Count == 0) return;
        foreach (var r in missing)
        {
            r.IsSystem = true;
            r.IsActive = true;
            db.PointRules.Add(r);
        }
        await db.SaveChangesAsync(ct);
    }

    /// <summary>
    /// Ảnh đại diện minh họa cho giảng viên demo — chỉ gán khi tài khoản chưa có ảnh,
    /// nên chạy lại an toàn và không ghi đè ảnh giảng viên đã tự tải lên.
    /// </summary>
    /// <summary>Một trung tâm đào tạo mẫu: chủ đơn vị, giảng viên Phạm Quang Huy và 2 khóa học phát hành dưới tên trung tâm.</summary>
    private static async Task SeedOrganizationAsync(AppDbContext db, AppUser owner, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var org = new Organization
        {
            Name = "Trung tâm Tin học DataPro",
            Slug = "trung-tam-tin-hoc-datapro",
            Type = OrganizationType.TrainingCenter,
            Status = OrganizationStatus.Active,
            ShortDescription = "Đào tạo phân tích dữ liệu và marketing số cho người đi làm tại TP. Vĩnh Long.",
            Description = "<p>DataPro là trung tâm tin học ứng dụng thành lập năm 2018, đã đào tạo hơn 3.000 học viên về Excel, Power BI và marketing số. Các khóa học trực tuyến trên EduViet do giảng viên của trung tâm biên soạn và hỗ trợ.</p>",
            LogoUrl = "/logos/demo/datapro.svg",
            Website = "https://datapro.example.vn",
            ContactEmail = "lienhe@datapro.example.vn",
            ContactPhone = "0270 3 888 999",
            Address = "126 Nguyễn Thiện Thành, Phường Hòa Thuận, TP. Vĩnh Long",
            TaxCode = "1501234567",
            OwnerId = owner.Id,
            ApprovedAt = now.AddDays(-60),
            ProcessedAt = now.AddDays(-60),
            CreatedAt = now.AddDays(-62),
        };
        db.Organizations.Add(org);
        db.OrganizationMembers.Add(new OrganizationMember { Organization = org, UserId = owner.Id, Role = OrganizationRole.Owner, Title = "Giám đốc trung tâm", CreatedAt = org.CreatedAt });
        var huy = await db.Users.FirstOrDefaultAsync(u => u.Email == "phamquang.data@eduviet.local", ct);
        if (huy is not null)
        {
            db.OrganizationMembers.Add(new OrganizationMember { Organization = org, UserId = huy.Id, Role = OrganizationRole.Instructor, Title = "Trưởng bộ môn Phân tích dữ liệu", CreatedAt = now.AddDays(-58) });
            var courses = await db.Courses.Where(c => c.InstructorId == huy.Id && (c.Slug == "power-bi-phan-tich-du-lieu-kinh-doanh" || c.Slug == "digital-marketing-tong-quan")).ToListAsync(ct);
            foreach (var c in courses) c.Organization = org;
        }
        await db.SaveChangesAsync(ct);
    }

    private static async Task SeedInstructorAvatarsAsync(AppDbContext db, CancellationToken ct)
    {
        var changed = false;
        foreach (var p in SampleData.InstructorProfiles)
        {
            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == p.Email, ct);
            if (user is null || !string.IsNullOrEmpty(user.AvatarUrl)) continue;
            user.AvatarUrl = p.AvatarUrl;
            changed = true;
        }
        if (changed) await db.SaveChangesAsync(ct);
    }

    /// <summary>Hồ sơ giảng viên (kinh nghiệm, chuyên môn, xác minh) và một cuộc trao đổi mẫu học viên ↔ giảng viên.</summary>
    private static async Task SeedInstructorProfilesAsync(AppDbContext db, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        foreach (var p in SampleData.InstructorProfiles)
        {
            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == p.Email, ct);
            if (user is null) continue;
            user.YearsOfExperience = p.Years;
            user.Expertise = string.Join(';', p.Expertise);
            user.IsVerifiedInstructor = p.Verified;
            user.InstructorVerifiedAt = p.Verified ? now.AddDays(-30) : null;
            var order = 0;
            foreach (var e in p.Experiences)
                db.InstructorExperiences.Add(new InstructorExperience
                {
                    UserId = user.Id, Type = e.Type, Title = e.Title, Organization = e.Organization,
                    StartYear = e.StartYear, EndYear = e.EndYear, Description = e.Description, SortOrder = order++,
                });
        }

        var student = await db.Users.FirstOrDefaultAsync(u => u.Email == "hocvien@eduviet.local", ct);
        var instructor = await db.Users.FirstOrDefaultAsync(u => u.Email == "giangvien@eduviet.local", ct);
        var course = instructor is null ? null : await db.Courses.FirstOrDefaultAsync(c => c.InstructorId == instructor.Id, ct);
        if (student is not null && instructor is not null && !await db.Conversations.AnyAsync(ct))
        {
            var asked = now.AddDays(-3);
            var conversation = new Conversation
            {
                StudentId = student.Id, InstructorId = instructor.Id, CourseId = course?.Id,
                CreatedAt = asked, LastMessageAt = asked.AddHours(2), StudentLastReadAt = asked.AddHours(3), InstructorLastReadAt = asked.AddHours(2),
            };
            conversation.Messages.Add(new Message
            {
                SenderId = student.Id, CreatedAt = asked,
                Body = "Chào thầy, em mới học lập trình được 2 tháng. Em nên học khóa C# cơ bản trước hay vào thẳng ASP.NET Core Web API ạ?",
            });
            conversation.Messages.Add(new Message
            {
                SenderId = instructor.Id, CreatedAt = asked.AddHours(2),
                Body = "Chào em! Em nên học khóa C# cơ bản trước, đặc biệt các phần lập trình hướng đối tượng và async/await. " +
                       "Khi làm được bài kiểm tra cuối khóa C# thì chuyển sang Web API sẽ nhẹ nhàng hơn nhiều.",
            });
            db.Conversations.Add(conversation);
        }
        await db.SaveChangesAsync(ct);
    }

    /// <summary>Mỗi khóa học có một bài kiểm tra cuối khóa; học viên mẫu đã học một phần để dashboard có dữ liệu.</summary>
    private static async Task SeedQuizzesAndProgressAsync(AppDbContext db, CancellationToken ct)
    {
        var courses = await db.Courses.Where(c => c.Status == CourseStatus.Published)
            .Include(c => c.Sections).ThenInclude(s => s.Lessons)
            .ToListAsync(ct);

        foreach (var course in courses)
        {
            var lessonTitles = course.Sections.OrderBy(s => s.SortOrder).SelectMany(s => s.Lessons.OrderBy(l => l.SortOrder)).Select(l => l.Title).ToList();
            var quiz = new Quiz
            {
                CourseId = course.Id,
                Title = "Bài kiểm tra cuối khóa",
                Description = $"Kiểm tra kiến thức tổng hợp của khóa \"{course.Title}\". Cần đạt 70% để hoàn thành khóa học.",
                PassingScore = 70,
                MaxAttempts = 3,
                TimeLimitMinutes = 15,
                IsRequired = true,
                IsFinalExam = true,
            };
            var order = 0;
            foreach (var title in lessonTitles.Take(4))
            {
                var wrong = lessonTitles.Where(t => t != title).Take(3).ToList();
                var options = new List<(string, bool)> { (title, true) };
                options.AddRange(wrong.Select(w => (w, false)));
                // Đưa đáp án đúng vào vị trí khác nhau
                options = options.Skip(order % options.Count).Concat(options.Take(order % options.Count)).ToList();
                var question = new Question
                {
                    Content = $"Bài học nào thuộc chương \"{course.Sections.First(s => s.Lessons.Any(l => l.Title == title)).Title}\" và có tên đúng như sau: \"{title}\"?",
                    Type = QuestionType.SingleChoice,
                    Points = 1,
                    Explanation = $"Đáp án đúng là \"{title}\".",
                    SortOrder = order,
                };
                var o = 0;
                foreach (var (content, correct) in options)
                    question.Options.Add(new AnswerOption { Content = content, IsCorrect = correct, SortOrder = o++ });
                quiz.Questions.Add(question);
                order++;
            }
            quiz.Questions.Add(new Question
            {
                Content = "Khóa học có cấp chứng chỉ khi hoàn thành bài học bắt buộc và đạt bài kiểm tra cuối khóa.",
                Type = QuestionType.TrueFalse,
                Points = 1,
                Explanation = "Chứng chỉ được cấp khi hoàn thành 100% bài học bắt buộc và đạt các bài kiểm tra bắt buộc.",
                SortOrder = order,
                Options = { new AnswerOption { Content = "Đúng", IsCorrect = true, SortOrder = 0 }, new AnswerOption { Content = "Sai", SortOrder = 1 } },
            });
            db.Quizzes.Add(quiz);
        }

        // Tiến độ học mẫu: mỗi lượt ghi danh hoàn thành một phần bài học
        var enrollments = await db.Enrollments.Include(e => e.Course).ThenInclude(c => c.Sections).ThenInclude(s => s.Lessons).ToListAsync(ct);
        var now = DateTime.UtcNow;
        var seq = 0;
        foreach (var e in enrollments)
        {
            var lessons = e.Course.Sections.OrderBy(s => s.SortOrder).SelectMany(s => s.Lessons.OrderBy(l => l.SortOrder)).ToList();
            var done = (seq * 3) % (lessons.Count + 1);
            foreach (var lesson in lessons.Take(done))
                db.LessonProgress.Add(new LessonProgress { EnrollmentId = e.Id, LessonId = lesson.Id, IsCompleted = true, CompletedAt = now.AddDays(-seq % 20), UpdatedAt = now });
            e.ProgressPercent = lessons.Count == 0 ? 0 : Math.Round(done * 100m / lessons.Count, 2);
            e.LastLessonId = done > 0 ? lessons[Math.Min(done, lessons.Count - 1)].Id : null;
            e.LastAccessedAt = done > 0 ? now.AddDays(-(seq % 10)) : null;
            seq++;
        }

        await db.SaveChangesAsync(ct);
    }

    /// <summary>
    /// Production: chỉ tạo vai trò và danh mục mặc định (không có tài khoản/khóa học demo).
    /// Tài khoản Admin đầu tiên tạo bằng cấu hình Seed:AdminEmail + Seed:AdminPassword (nếu có).
    /// </summary>
    /// <summary>Khóa học có từ trước khi thêm cột SearchText (giá trị rỗng): tính lại để tìm kiếm không dấu tìm thấy.</summary>
    private static async Task BackfillCourseSearchTextAsync(AppDbContext db, CancellationToken ct)
    {
        var courses = await db.Courses.IgnoreQueryFilters().Where(c => c.SearchText == "").ToListAsync(ct);
        if (courses.Count == 0) return;
        foreach (var c in courses) c.SearchText = AppDbContext.BuildCourseSearchText(c);
        await db.SaveChangesAsync(ct);
    }

    public static async Task SeedRolesAndCategoriesAsync(IServiceProvider services, CancellationToken ct = default)
    {
        using var scope = services.CreateScope();
        var sp = scope.ServiceProvider;
        await SeedRolesAsync(sp.GetRequiredService<RoleManager<AppRole>>());
        await SeedCategoriesAsync(sp.GetRequiredService<AppDbContext>(), ct);
        await SeedPointRulesAsync(sp.GetRequiredService<AppDbContext>(), ct);
        await BackfillCourseSearchTextAsync(sp.GetRequiredService<AppDbContext>(), ct);

        var config = sp.GetRequiredService<IConfiguration>();
        var adminEmail = config["Seed:AdminEmail"];
        var adminPassword = config["Seed:AdminPassword"];
        if (!string.IsNullOrWhiteSpace(adminEmail) && !string.IsNullOrWhiteSpace(adminPassword))
        {
            var logger = sp.GetRequiredService<ILoggerFactory>().CreateLogger(nameof(DbSeeder));
            await EnsureUserAsync(sp.GetRequiredService<UserManager<AppUser>>(), adminEmail, "Quản trị viên", adminPassword, [Roles.Admin], logger);
        }
    }

    private static async Task SeedRolesAsync(RoleManager<AppRole> roleManager)
    {
        var roles = new Dictionary<string, string>
        {
            [Roles.Admin] = "Quản trị hệ thống",
            [Roles.Instructor] = "Giảng viên",
            [Roles.Student] = "Học viên",
        };
        foreach (var (name, description) in roles)
        {
            if (!await roleManager.RoleExistsAsync(name))
                await roleManager.CreateAsync(new AppRole(name, description));
        }
    }

    private static async Task SeedCategoriesAsync(AppDbContext db, CancellationToken ct)
    {
        if (await db.Categories.AnyAsync(ct)) return;

        var categories = new (string Name, string Slug, string Description)[]
        {
            ("Lập trình", "lap-trinh", "Web, mobile, backend và các ngôn ngữ lập trình phổ biến."),
            ("Thiết kế", "thiet-ke", "UI/UX, đồ họa và công cụ thiết kế."),
            ("Kinh doanh", "kinh-doanh", "Khởi nghiệp, quản trị và bán hàng."),
            ("Marketing", "marketing", "Digital marketing, nội dung và thương hiệu."),
            ("Ngoại ngữ", "ngoai-ngu", "Tiếng Anh, tiếng Nhật, tiếng Hàn."),
            ("Tin học văn phòng", "tin-hoc-van-phong", "Excel, Word, PowerPoint."),
            ("Kỹ năng mềm", "ky-nang-mem", "Giao tiếp, thuyết trình, quản lý thời gian."),
            ("Dữ liệu & AI", "du-lieu-ai", "Phân tích dữ liệu, học máy và trí tuệ nhân tạo."),
        };
        var order = 0;
        foreach (var (name, slug, description) in categories)
            db.Categories.Add(new Category { Name = name, Slug = slug, Description = description, DisplayOrder = order++ });
        await db.SaveChangesAsync(ct);
    }

    private static async Task SeedCoursesAsync(AppDbContext db, CancellationToken ct)
    {
        var categories = await db.Categories.ToDictionaryAsync(c => c.Slug, ct);
        var users = await db.Users.ToDictionaryAsync(u => u.Email!, ct);
        var now = DateTime.UtcNow;
        var index = 0;

        foreach (var s in SampleData.Courses)
        {
            var course = BuildCourse(s, categories[s.CategorySlug].Id, users[s.InstructorEmail].Id, now, index);
            db.Courses.Add(course);
            index++;
        }

        // Một khóa học đang chờ duyệt để demo màn hình kiểm duyệt của Admin
        var pending = new Course
        {
            Title = "Docker và Kubernetes cho Developer",
            Slug = "docker-va-kubernetes-cho-developer",
            CategoryId = categories["lap-trinh"].Id,
            InstructorId = users["giangvien@eduviet.local"].Id,
            ShortDescription = "Đóng gói và vận hành ứng dụng với container.",
            Description = "<p>Đóng gói ứng dụng .NET và React bằng Docker, triển khai với Kubernetes.</p>",
            ThumbnailUrl = "https://picsum.photos/seed/docker-k8s/800/450",
            Level = CourseLevel.Advanced,
            Price = 1_590_000,
            Status = CourseStatus.Pending,
            SubmittedAt = now.AddDays(-1),
            Sections =
            {
                new CourseSection
                {
                    Title = "Docker cơ bản", SortOrder = 0,
                    Lessons = { new Lesson { Title = "Container là gì", Type = LessonType.Video, VideoUrl = SampleData.SampleVideo, DurationSeconds = 600 } },
                },
            },
            TotalLessons = 1,
            TotalDurationSeconds = 600,
        };
        db.Courses.Add(pending);

        await db.SaveChangesAsync(ct);
    }

    /// <summary>Dựng khóa học đã xuất bản từ dữ liệu mẫu: chương, bài video mẫu, tài liệu ở bài đầu mỗi chương.</summary>
    private static Course BuildCourse(SampleData.CourseSeed s, Guid categoryId, Guid instructorId, DateTime now, int index)
    {
        var slug = SlugHelper.Slugify(s.Title);
        var course = new Course
        {
            Title = s.Title,
            Slug = slug,
            CategoryId = categoryId,
            InstructorId = instructorId,
            ShortDescription = s.ShortDescription,
            Description = $"<p>{s.ShortDescription}</p><p>Khóa học được thiết kế theo lộ trình từ dễ đến khó, " +
                          "mỗi chương đều có bài tập thực hành và tài liệu tải về.</p>",
            Outcomes = JsonSerializer.Serialize(s.Outcomes),
            Requirements = JsonSerializer.Serialize(s.Requirements),
            ThumbnailUrl = $"https://picsum.photos/seed/{slug}/800/450",
            PreviewVideoUrl = SampleData.SampleVideo,
            Level = s.Level,
            Price = s.Price,
            DiscountPrice = s.DiscountPrice,
            IsFeatured = s.Featured,
            Status = CourseStatus.Published,
            SubmittedAt = now.AddDays(-200 + index * 15),
            PublishedAt = now.AddDays(-198 + index * 15),
            CreatedAt = now.AddDays(-210 + index * 15),
        };

        var sectionOrder = 0;
        foreach (var (sectionTitle, lessons) in s.Sections)
        {
            var section = new CourseSection { Title = sectionTitle, SortOrder = sectionOrder };
            var lessonOrder = 0;
            foreach (var lessonTitle in lessons)
            {
                var lesson = new Lesson
                {
                    Title = lessonTitle,
                    Type = LessonType.Video,
                    VideoUrl = SampleData.SampleVideo,
                    DurationSeconds = 420 + (lessonOrder * 137 + sectionOrder * 211) % 900,
                    Content = $"<p>Ghi chú bài học: {lessonTitle}.</p>",
                    SortOrder = lessonOrder,
                    IsPreview = sectionOrder == 0 && lessonOrder < 2,
                    IsRequired = true,
                };
                if (lessonOrder == 0)
                {
                    lesson.Resources.Add(new LessonResource
                    {
                        FileName = $"tai-lieu-{SlugHelper.Slugify(sectionTitle)}.pdf",
                        FileUrl = "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
                        ContentType = "application/pdf",
                        FileSize = 13264,
                    });
                }
                section.Lessons.Add(lesson);
                lessonOrder++;
            }
            course.Sections.Add(section);
            sectionOrder++;
        }

        course.TotalLessons = course.Sections.Sum(x => x.Lessons.Count);
        course.TotalDurationSeconds = course.Sections.Sum(x => x.Lessons.Sum(l => l.DurationSeconds));
        return course;
    }

    /// <summary>
    /// Tạo các đơn vị trong <see cref="PartnerData"/> chưa có (theo slug): tài khoản thành viên, đơn vị, khóa học,
    /// đơn hàng đã thanh toán của học viên mẫu, ghi danh, đánh giá và dòng thu nhập ghi vào sổ của đơn vị.
    /// </summary>
    private static async Task<int> SeedPartnersAsync(AppDbContext db, UserManager<AppUser> userManager, string password,
        IConfiguration config, ILogger logger, CancellationToken ct)
    {
        var existing = await db.Organizations.Select(o => o.Slug).ToListAsync(ct);
        var todo = PartnerData.Partners.Where(p => !existing.Contains(p.Slug)).ToList();
        if (todo.Count == 0) return 0;

        var categories = await db.Categories.ToDictionaryAsync(c => c.Slug, ct);
        // Học viên mẫu (trừ hocvien@ để không đổi số liệu tài khoản demo chính)
        var studentEmails = SampleData.Students.Select(s => s.Email).Where(e => e != "hocvien@eduviet.local").ToList();
        var students = await db.Users.Where(u => studentEmails.Contains(u.Email!)).ToListAsync(ct);
        var holdDays = config.GetValue("Revenue:HoldDays", 7);
        var defaultShare = config.GetValue("Revenue:OrganizationSharePercent", 75m);
        var now = DateTime.UtcNow;
        var seq = await db.Orders.CountAsync(ct);
        var created = 0;

        foreach (var (p, pi) in todo.Select((p, i) => (p, i)))
        {
            var users = new Dictionary<string, AppUser>();
            foreach (var m in p.Members)
            {
                var u = await EnsureUserAsync(userManager, m.Email, m.FullName, password, [Roles.Instructor, Roles.Student], logger);
                if (u is null) continue;
                if (u.Headline is null) { u.Headline = m.Headline; u.Bio = m.Bio; await userManager.UpdateAsync(u); }
                users[m.Email] = u;
            }
            var owner = p.Members.First(m => m.Role == OrganizationRole.Owner);
            if (!users.ContainsKey(owner.Email)) continue;

            var approvedAt = now.AddDays(-150 + pi * 20);
            var org = new Organization
            {
                Name = p.Name, Slug = p.Slug, Type = p.Type, Status = OrganizationStatus.Active, RevenueSharePercent = p.SharePercent,
                ShortDescription = p.ShortDescription, Description = p.Description, LogoUrl = p.LogoUrl, Website = p.Website,
                ContactEmail = p.ContactEmail, ContactPhone = p.ContactPhone, Address = p.Address, TaxCode = p.TaxCode,
                OwnerId = users[owner.Email].Id, ApprovedAt = approvedAt, ProcessedAt = approvedAt, CreatedAt = approvedAt.AddDays(-3),
            };
            db.Organizations.Add(org);
            foreach (var m in p.Members.Where(m => users.ContainsKey(m.Email)))
                db.OrganizationMembers.Add(new OrganizationMember { Organization = org, UserId = users[m.Email].Id, Role = m.Role, Title = m.Title, CreatedAt = approvedAt });

            var share = p.SharePercent ?? defaultShare;
            foreach (var (s, ci) in p.Courses.Select((s, i) => (s, i)))
            {
                if (!users.TryGetValue(s.InstructorEmail, out var teacher)) continue;
                var slug = SlugHelper.Slugify(s.Title);
                if (await db.Courses.AnyAsync(c => c.Slug == slug, ct)) continue;
                var course = BuildCourse(s, categories[s.CategorySlug].Id, teacher.Id, now, 0);
                course.Organization = org;
                course.CreatedAt = approvedAt.AddDays(2 + ci);
                course.SubmittedAt = approvedAt.AddDays(5 + ci);
                course.PublishedAt = approvedAt.AddDays(7 + ci);
                course.Description = $"<p>{s.ShortDescription}</p><p>Khóa học do {p.Name} biên soạn theo chương trình đào tạo của đơn vị, " +
                                     "mỗi chương có bài tập thực hành và tài liệu tải về.</p>";
                db.Courses.Add(course);

                // 2–5 học viên đã mua, rải đều sau ngày xuất bản
                var buyers = students.Skip((pi + ci) % 3).Take(2 + (pi + ci) % 4).ToList();
                var ratings = new List<int>();
                foreach (var (student, bi) in buyers.Select((x, i) => (x, i)))
                {
                    var span = Math.Max(10, (int)(now - course.PublishedAt!.Value).TotalDays - 2);
                    var paidAt = course.PublishedAt.Value.AddDays(1 + (seq * 37 + bi * 11) % span);
                    var price = course.EffectivePrice;
                    var item = new OrderItem
                    {
                        CourseId = course.Id, Course = course, CourseTitle = course.Title, InstructorId = teacher.Id,
                        OriginalPrice = course.Price, Price = price, DiscountAllocated = 0, FinalPrice = price,
                    };
                    var order = new Order
                    {
                        OrderCode = $"EDV{paidAt:yyMMdd}P{seq:D5}", UserId = student.Id, SubTotal = price, DiscountAmount = 0, TotalAmount = price,
                        Status = OrderStatus.Paid, CreatedAt = paidAt.AddMinutes(-3), ExpiresAt = paidAt.AddMinutes(27), PaidAt = paidAt,
                        Items = { item },
                        Payments =
                        {
                            new Payment
                            {
                                Provider = PaymentProvider.VNPay, Amount = price, Status = PaymentStatus.Success, TransactionRef = $"SEEDP{seq:D6}",
                                ProviderTransactionId = $"1500{seq:D6}", BankCode = "NCB", ResponseCode = "00", PaidAt = paidAt, CreatedAt = paidAt.AddMinutes(-2),
                            },
                        },
                    };
                    db.Orders.Add(order);
                    db.Enrollments.Add(new Enrollment { UserId = student.Id, Course = course, Order = order, EnrolledAt = paidAt, Status = EnrollmentStatus.Active });
                    course.EnrollmentCount++;
                    foreach (var row in Application.Features.Revenue.EarningLedger.BuildSales(order, paidAt, share, holdDays))
                    {
                        row.Order = order;
                        row.OrderItem = item;
                        row.CourseId = course.Id;
                        row.OrganizationId = null;
                        row.Organization = org;
                        row.SharePercent = share;
                        row.Amount = Math.Round(row.GrossAmount * share / 100m, 0, MidpointRounding.AwayFromZero);
                        db.InstructorEarnings.Add(row);
                    }
                    if (bi < 4)
                    {
                        var (comment, rating) = SampleData.ReviewTexts[(pi + ci + bi) % SampleData.ReviewTexts.Length];
                        db.Reviews.Add(new Review
                        {
                            Course = course, UserId = student.Id, Rating = rating, Comment = comment, CreatedAt = paidAt.AddDays(4),
                            InstructorReply = bi == 0 ? $"Cảm ơn bạn đã học cùng {p.Name}!" : null, RepliedAt = bi == 0 ? paidAt.AddDays(5) : null,
                        });
                        ratings.Add(rating);
                    }
                    seq++;
                }
                course.ReviewCount = ratings.Count;
                course.AverageRating = ratings.Count == 0 ? 0 : Math.Round((decimal)ratings.Average(), 2);
            }
            await db.SaveChangesAsync(ct);
            created++;
        }
        return created;
    }

    /// <summary>Khóa học theo lớp mẫu (trực tuyến, kết hợp, tại trung tâm): lớp, buổi học, học viên đã đăng ký và sổ thu nhập của đơn vị.</summary>
    private static async Task<int> SeedClassCoursesAsync(AppDbContext db, IConfiguration config, CancellationToken ct)
    {
        var categories = await db.Categories.ToDictionaryAsync(c => c.Slug, ct);
        var studentEmails = SampleData.Students.Select(s => s.Email).Where(e => e != "hocvien@eduviet.local").ToList();
        var students = await db.Users.Where(u => studentEmails.Contains(u.Email!)).OrderBy(u => u.Email).ToListAsync(ct);
        var holdDays = config.GetValue("Revenue:HoldDays", 7);
        var defaultShare = config.GetValue("Revenue:OrganizationSharePercent", 75m);
        var now = DateTime.UtcNow;
        var seq = await db.Orders.CountAsync(ct);
        var created = 0;

        foreach (var seed in PartnerData.ClassCourses)
        {
            var slug = SlugHelper.Slugify(seed.Course.Title);
            if (await db.Courses.AnyAsync(c => c.Slug == slug, ct)) continue;
            var org = await db.Organizations.FirstOrDefaultAsync(o => o.Slug == seed.OrganizationSlug, ct);
            var teacher = await db.Users.FirstOrDefaultAsync(u => u.Email == seed.Course.InstructorEmail, ct);
            if (org is null || teacher is null) continue;

            var course = BuildCourse(seed.Course, categories[seed.Course.CategorySlug].Id, teacher.Id, now, 0);
            course.Organization = org;
            course.DeliveryMode = seed.Mode;
            course.CreatedAt = now.AddDays(-20);
            course.SubmittedAt = now.AddDays(-15);
            course.PublishedAt = now.AddDays(-14);
            course.Description = $"<p>{seed.Course.ShortDescription}</p><p>Đăng ký theo lớp: mỗi lớp giới hạn sĩ số và mở khi đủ số học viên tối thiểu. " +
                                 "Học viên nhận thông báo, email nhắc lịch trước mỗi buổi học và được điểm danh khi vào lớp.</p>";
            db.Courses.Add(course);
            var share = org.RevenueSharePercent ?? defaultShare;

            foreach (var cs in seed.Classes)
            {
                // Giờ học theo giờ Việt Nam
                var startLocal = DateTime.SpecifyKind(now.AddHours(7).Date.AddDays(cs.StartInDays), DateTimeKind.Unspecified);
                var cls = new CourseClass
                {
                    Course = course, Name = cs.Name, ScheduleNote = cs.ScheduleNote, Capacity = cs.Capacity, MinStudents = cs.MinStudents,
                    RunIfBelowMinimum = cs.RunIfBelowMinimum, Platform = cs.Platform, Location = cs.Location,
                    StartDate = DateTime.SpecifyKind(startLocal.AddHours(cs.Hour - 7), DateTimeKind.Utc),
                    EndDate = DateTime.SpecifyKind(startLocal.AddDays(cs.Weeks * 7).AddHours(23 - 7), DateTimeKind.Utc),
                    RegistrationDeadline = DateTime.SpecifyKind(startLocal.AddDays(-1).AddHours(23 - 7), DateTimeKind.Utc),
                    Status = cs.Enrolled >= cs.MinStudents ? ClassStatus.Confirmed : ClassStatus.Open,
                    ConfirmedAt = cs.Enrolled >= cs.MinStudents ? now.AddDays(-2) : null, CreatedAt = now.AddDays(-14),
                };
                db.CourseClasses.Add(cls);
                var number = 1;
                for (var d = startLocal; d < startLocal.AddDays(cs.Weeks * 7); d = d.AddDays(1))
                {
                    if (!cs.Weekdays.Contains((int)d.DayOfWeek)) continue;
                    db.ClassSessions.Add(new ClassSession
                    {
                        Class = cls, Title = $"Buổi {number++}", DurationMinutes = cs.DurationMinutes, MeetingUrl = cs.MeetingUrl,
                        StartsAt = DateTime.SpecifyKind(d.AddHours(cs.Hour - 7).AddMinutes(cs.Minute), DateTimeKind.Utc),
                    });
                }

                foreach (var student in students.Take(cs.Enrolled))
                {
                    if (await db.Enrollments.AnyAsync(e => e.UserId == student.Id && e.Course.Slug == slug, ct)
                        || db.Enrollments.Local.Any(e => e.UserId == student.Id && e.Course == course)) continue;
                    var paidAt = now.AddDays(-10 + (seq % 9));
                    var price = course.EffectivePrice;
                    var item = new OrderItem
                    {
                        Course = course, CourseId = course.Id, CourseTitle = course.Title, InstructorId = teacher.Id, OriginalPrice = course.Price, Price = price,
                        DiscountAllocated = 0, FinalPrice = price, Class = cls, ClassName = cls.Name,
                    };
                    var order = new Order
                    {
                        OrderCode = $"EDV{paidAt:yyMMdd}L{seq:D5}", UserId = student.Id, SubTotal = price, DiscountAmount = 0, TotalAmount = price,
                        Status = OrderStatus.Paid, CreatedAt = paidAt.AddMinutes(-3), ExpiresAt = paidAt.AddMinutes(27), PaidAt = paidAt, Items = { item },
                        Payments =
                        {
                            new Payment
                            {
                                Provider = PaymentProvider.VNPay, Amount = price, Status = PaymentStatus.Success, TransactionRef = $"SEEDL{seq:D6}",
                                ProviderTransactionId = $"1600{seq:D6}", BankCode = "NCB", ResponseCode = "00", PaidAt = paidAt, CreatedAt = paidAt.AddMinutes(-2),
                            },
                        },
                    };
                    db.Orders.Add(order);
                    db.Enrollments.Add(new Enrollment { UserId = student.Id, Course = course, Order = order, Class = cls, EnrolledAt = paidAt, Status = EnrollmentStatus.Active });
                    course.EnrollmentCount++;
                    foreach (var row in Application.Features.Revenue.EarningLedger.BuildSales(order, paidAt, share, holdDays))
                    {
                        row.Order = order;
                        row.OrderItem = item;
                        row.CourseId = course.Id;
                        row.Organization = org;
                        row.SharePercent = share;
                        row.Amount = Math.Round(row.GrossAmount * share / 100m, 0, MidpointRounding.AwayFromZero);
                        db.InstructorEarnings.Add(row);
                    }
                    seq++;
                }
            }
            await db.SaveChangesAsync(ct);
            created++;
        }
        return created;
    }

    private static async Task SeedOrdersAndReviewsAsync(AppDbContext db, CancellationToken ct)
    {
        var courses = await db.Courses.Where(c => c.Status == CourseStatus.Published).OrderBy(c => c.CreatedAt).ToListAsync(ct);
        var studentEmails = SampleData.Students.Select(s => s.Email).ToList();
        var students = await db.Users.Where(u => studentEmails.Contains(u.Email!)).ToListAsync(ct);
        students = studentEmails.Select(e => students.First(s => s.Email == e)).ToList();
        var now = DateTime.UtcNow;
        var seq = 0;

        for (var ci = 0; ci < courses.Count; ci++)
        {
            var course = courses[ci];
            // Mỗi khóa có 2–6 học viên đã mua, rải đều trong 10 tháng gần đây để biểu đồ doanh thu có dữ liệu
            var buyers = students.Skip(ci % 3).Take(2 + ci % 5).ToList();
            for (var bi = 0; bi < buyers.Count; bi++)
            {
                var student = buyers[bi];
                var paidAt = now.AddDays(-(seq * 37 % 300) - 1);
                var price = course.EffectivePrice;
                var order = new Order
                {
                    OrderCode = $"EDV{paidAt:yyMMdd}S{seq:D5}",
                    UserId = student.Id,
                    SubTotal = price,
                    DiscountAmount = 0,
                    TotalAmount = price,
                    Status = OrderStatus.Paid,
                    CreatedAt = paidAt.AddMinutes(-3),
                    ExpiresAt = paidAt.AddMinutes(27),
                    PaidAt = paidAt,
                    Items =
                    {
                        new OrderItem
                        {
                            CourseId = course.Id, CourseTitle = course.Title, InstructorId = course.InstructorId,
                            OriginalPrice = course.Price, Price = price, DiscountAllocated = 0, FinalPrice = price,
                        },
                    },
                    Payments =
                    {
                        new Payment
                        {
                            Provider = price == 0 ? PaymentProvider.Free : PaymentProvider.VNPay,
                            Amount = price,
                            Status = PaymentStatus.Success,
                            TransactionRef = $"SEED{seq:D6}",
                            ProviderTransactionId = price == 0 ? null : $"1400{seq:D6}",
                            BankCode = price == 0 ? null : "NCB",
                            ResponseCode = "00",
                            PaidAt = paidAt,
                            CreatedAt = paidAt.AddMinutes(-2),
                        },
                    },
                };
                db.Orders.Add(order);
                db.Enrollments.Add(new Enrollment
                {
                    UserId = student.Id, CourseId = course.Id, Order = order, EnrolledAt = paidAt, Status = EnrollmentStatus.Active,
                });
                course.EnrollmentCount++;

                if (bi < 4)
                {
                    var (comment, rating) = SampleData.ReviewTexts[(ci + bi) % SampleData.ReviewTexts.Length];
                    db.Reviews.Add(new Review
                    {
                        CourseId = course.Id, UserId = student.Id, Rating = rating, Comment = comment,
                        CreatedAt = paidAt.AddDays(5),
                        InstructorReply = bi == 0 ? "Cảm ơn bạn đã tin tưởng khóa học! Chúc bạn học tốt." : null,
                        RepliedAt = bi == 0 ? paidAt.AddDays(6) : null,
                    });
                }
                seq++;
            }
        }

        await db.SaveChangesAsync(ct);

        // Cập nhật điểm đánh giá trung bình
        var stats = await db.Reviews.GroupBy(r => r.CourseId)
            .Select(g => new { CourseId = g.Key, Count = g.Count(), Ratings = g.Select(r => (int)r.Rating).ToList() })
            .ToListAsync(ct);
        foreach (var c in courses)
        {
            var s = stats.FirstOrDefault(x => x.CourseId == c.Id);
            c.ReviewCount = s?.Count ?? 0;
            c.AverageRating = s is null ? 0 : Math.Round((decimal)s.Ratings.Average(), 2);
        }
        await db.SaveChangesAsync(ct);
    }

    private static async Task SeedCouponsAsync(AppDbContext db, CancellationToken ct)
    {
        if (await db.Coupons.AnyAsync(ct)) return;
        var now = DateTime.UtcNow;
        db.Coupons.AddRange(
            new Coupon
            {
                Code = "CHAOBANMOI", Description = "Giảm 10% cho học viên mới, tối đa 100.000đ",
                DiscountType = DiscountType.Percentage, DiscountValue = 10, MaxDiscountAmount = 100_000,
                PerUserLimit = 1, StartsAt = now.AddDays(-30), ExpiresAt = now.AddYears(1), IsActive = true,
            },
            new Coupon
            {
                Code = "GIAM50K", Description = "Giảm 50.000đ cho đơn từ 300.000đ",
                DiscountType = DiscountType.FixedAmount, DiscountValue = 50_000, MinOrderAmount = 300_000,
                UsageLimit = 500, PerUserLimit = 2, StartsAt = now.AddDays(-30), ExpiresAt = now.AddMonths(6), IsActive = true,
            },
            new Coupon
            {
                Code = "MIENPHI100", Description = "Giảm 100% — dùng để demo đơn 0đ không qua cổng thanh toán",
                DiscountType = DiscountType.Percentage, DiscountValue = 100,
                UsageLimit = 100, PerUserLimit = 1, StartsAt = now.AddDays(-1), ExpiresAt = now.AddMonths(3), IsActive = true,
            });
        await db.SaveChangesAsync(ct);
    }

    private static async Task<AppUser?> EnsureUserAsync(
        UserManager<AppUser> userManager, string email, string fullName, string password, string[] roles, ILogger logger)
    {
        var user = await userManager.FindByEmailAsync(email);
        if (user is null)
        {
            user = new AppUser
            {
                UserName = email, Email = email, EmailConfirmed = true, FullName = fullName, CreatedAt = DateTime.UtcNow,
            };
            var result = await userManager.CreateAsync(user, password);
            if (!result.Succeeded)
            {
                logger.LogError("Không tạo được {Email}: {Errors}", email, string.Join("; ", result.Errors.Select(e => e.Description)));
                return null;
            }
        }

        foreach (var role in roles)
        {
            if (!await userManager.IsInRoleAsync(user, role))
                await userManager.AddToRoleAsync(user, role);
        }
        return user;
    }
}
