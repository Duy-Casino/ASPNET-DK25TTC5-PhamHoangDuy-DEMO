using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using OnlineLearning.Domain.Constants;
using OnlineLearning.Domain.Entities;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.IntegrationTests;

/// <summary>Đơn vị liên kết (trung tâm, trường, doanh nghiệp): đăng ký và duyệt, mời thành viên, khóa học của đơn vị, chia doanh thu và rút tiền.</summary>
[Collection(nameof(ApiCollection))]
public sealed class OrganizationTests(TestApp app)
{
    private Task<HttpClient> AdminAsync() => app.LoginAsync("admin@eduviet.local");

    private async Task<(HttpClient Client, Guid UserId, string Email)> NewUserAsync(string name, bool confirmEmail = true)
    {
        var email = $"org{Guid.NewGuid():N}@test.local";
        var client = app.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true, AllowAutoRedirect = false });
        var reg = await (await client.PostAsJsonAsync("/api/auth/register", new { fullName = name, email, password = "Matkhau123" })).OkJsonAsync();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", reg.GetProperty("accessToken").GetString());
        var id = reg.GetProperty("user").GetProperty("id").GetGuid();
        if (confirmEmail) app.Db(db => { db.Users.First(u => u.Id == id).EmailConfirmed = true; return db.SaveChanges(); });
        return (client, id, email);
    }

    /// <summary>Đăng nhập lại để nhận vai trò mới trong token.</summary>
    private Task<HttpClient> ReloginAsync(string email) => app.LoginAsync(email, "Matkhau123");

    private static object OrgBody(string name) => new
    {
        name, type = "TrainingCenter", shortDescription = "Đào tạo tin học ứng dụng", description = "<p>Trung tâm thử nghiệm</p><script>alert(1)</script>",
        logoUrl = (string?)null, coverUrl = (string?)null, website = "https://example.vn", contactEmail = "lienhe@example.vn",
        contactPhone = "0270 3 123 456", address = "Vĩnh Long", taxCode = "1500000001",
    };

    /// <summary>Tạo đơn vị đã duyệt; trả về id đơn vị và client của chủ đơn vị (đã đăng nhập lại, có vai trò Giảng viên).</summary>
    private async Task<(Guid OrgId, HttpClient Owner, Guid OwnerId, string OwnerEmail)> ActiveOrgAsync(decimal? share = null)
    {
        var (owner, ownerId, email) = await NewUserAsync("Chủ Trung Tâm");
        var created = await (await owner.PostAsJsonAsync("/api/organizations/me", OrgBody($"Trung tâm Thử {Guid.NewGuid():N}"[..30]))).OkJsonAsync();
        var orgId = created.GetProperty("id").GetGuid();
        var admin = await AdminAsync();
        (await admin.PostAsJsonAsync($"/api/admin/organizations/{orgId}/approve", new { revenueSharePercent = share, adminNote = "Hồ sơ đầy đủ" })).EnsureSuccessStatusCode();
        return (orgId, await ReloginAsync(email), ownerId, email);
    }

    private Guid NewPublishedCourse(Guid instructorId, decimal price)
    {
        var id = Guid.NewGuid();
        app.Db(db =>
        {
            db.Courses.Add(new Course
            {
                Id = id, InstructorId = instructorId, CategoryId = db.Categories.First().Id, Title = $"Khóa đơn vị {id:N}"[..30],
                Slug = $"khoa-don-vi-{id:N}", Price = price, Status = CourseStatus.Published, PublishedAt = DateTime.UtcNow, CreatedAt = DateTime.UtcNow,
            });
            return db.SaveChanges();
        });
        return id;
    }

    private static async Task<Guid> BuyAsync(HttpClient client, Guid courseId)
    {
        var order = await (await client.PostAsJsonAsync("/api/orders", new { courseIds = new[] { courseId } })).OkJsonAsync();
        var orderId = order.GetProperty("id").GetGuid();
        var checkout = await (await client.PostAsJsonAsync($"/api/payments/orders/{orderId}/checkout", new { provider = "Test" })).OkJsonAsync();
        Assert.Equal(HttpStatusCode.Redirect, (await client.GetAsync(checkout.GetProperty("redirectUrl").GetString()!)).StatusCode);
        return orderId;
    }

    [Fact]
    public async Task Organization_applies_admin_approves_and_public_page_lists_it()
    {
        var (owner, ownerId, email) = await NewUserAsync("Hiệu Trưởng Thử");
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsJsonAsync("/api/organizations/me", new
        {
            name = "A", type = "School", contactEmail = "khong-hop-le", website = "ftp://x", shortDescription = (string?)null, description = (string?)null,
            logoUrl = (string?)null, coverUrl = (string?)null, contactPhone = (string?)null, address = (string?)null, taxCode = (string?)null,
        })).StatusCode);

        var name = $"Trường Thử Nghiệm {Guid.NewGuid():N}"[..34];
        var created = await (await owner.PostAsJsonAsync("/api/organizations/me", OrgBody(name))).OkJsonAsync();
        var orgId = created.GetProperty("id").GetGuid();
        Assert.Equal("Pending", created.GetProperty("status").GetString());
        Assert.Equal("Owner", created.GetProperty("role").GetString());
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync("/api/organizations/me", OrgBody(name + " 2"))).StatusCode);
        Assert.DoesNotContain("<script>", app.Db(db => db.Organizations.First(o => o.Id == orgId).Description));
        Assert.True(app.Db(db => db.Notifications.Any(n => n.Link == "/quan-tri/don-vi")));

        // Chưa duyệt: không xuất hiện công khai, chưa mời thành viên được
        var slug = created.GetProperty("slug").GetString()!;
        Assert.Equal(HttpStatusCode.NotFound, (await app.Anonymous().GetAsync($"/api/organizations/{slug}")).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync($"/api/organizations/{orgId}/manage/invitations",
            new { email = "ai@test.local", role = "Instructor", message = (string?)null })).StatusCode);

        var admin = await AdminAsync();
        var pending = await (await admin.GetAsync("/api/admin/organizations?status=Pending&pageSize=100")).OkJsonAsync();
        Assert.Contains(pending.GetProperty("items").EnumerateArray(), o => o.GetProperty("id").GetGuid() == orgId);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync($"/api/admin/organizations/{orgId}/approve", new { revenueSharePercent = 150, adminNote = (string?)null })).StatusCode);
        (await admin.PostAsJsonAsync($"/api/admin/organizations/{orgId}/approve", new { revenueSharePercent = 80, adminNote = "Đủ hồ sơ pháp lý" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsJsonAsync($"/api/admin/organizations/{orgId}/approve", new { revenueSharePercent = (decimal?)null, adminNote = (string?)null })).StatusCode);

        // Chủ đơn vị có vai trò Giảng viên; trang công khai và danh sách có đơn vị
        Assert.True(app.Db(db => db.UserRoles.Any(ur => ur.UserId == ownerId && db.Roles.Any(r => r.Id == ur.RoleId && r.Name == Roles.Instructor))));
        var detail = await (await app.Anonymous().GetAsync($"/api/organizations/{slug}")).OkJsonAsync();
        Assert.Equal(name, detail.GetProperty("name").GetString());
        var list = await (await app.Anonymous().GetAsync($"/api/organizations?keyword={Uri.EscapeDataString(name)}")).OkJsonAsync();
        Assert.Single(list.GetProperty("items").EnumerateArray());

        var dash = await (await (await ReloginAsync(email)).GetAsync($"/api/organizations/{orgId}/manage")).OkJsonAsync();
        Assert.Equal(80, dash.GetProperty("organization").GetProperty("sharePercent").GetDecimal());
        Assert.Equal("Owner", dash.GetProperty("organization").GetProperty("myRole").GetString());

        // Tạm ngừng → ẩn khỏi trang công khai; mở lại → hiện
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync($"/api/admin/organizations/{orgId}/suspend", new { adminNote = "" })).StatusCode);
        (await admin.PostAsJsonAsync($"/api/admin/organizations/{orgId}/suspend", new { adminNote = "Thiếu hợp đồng liên kết" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.NotFound, (await app.Anonymous().GetAsync($"/api/organizations/{slug}")).StatusCode);
        (await admin.PostAsync($"/api/admin/organizations/{orgId}/reactivate", null)).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.OK, (await app.Anonymous().GetAsync($"/api/organizations/{slug}")).StatusCode);
    }

    [Fact]
    public async Task Rejected_organization_can_update_profile_and_resubmit()
    {
        var (owner, _, _) = await NewUserAsync("Chủ Doanh Nghiệp");
        var orgId = (await (await owner.PostAsJsonAsync("/api/organizations/me", OrgBody("Công ty Đào tạo Thử"))).OkJsonAsync()).GetProperty("id").GetGuid();
        var admin = await AdminAsync();
        (await admin.PostAsJsonAsync($"/api/admin/organizations/{orgId}/reject", new { adminNote = "Thiếu mã số thuế hợp lệ" })).EnsureSuccessStatusCode();
        var mine = await (await owner.GetAsync("/api/organizations/me")).OkJsonAsync();
        var row = mine.EnumerateArray().Single(o => o.GetProperty("id").GetGuid() == orgId);
        Assert.Equal("Rejected", row.GetProperty("status").GetString());
        Assert.Equal("Thiếu mã số thuế hợp lệ", row.GetProperty("adminNote").GetString());

        var updated = await (await owner.PutAsJsonAsync($"/api/organizations/{orgId}/manage/profile", OrgBody("Công ty Đào tạo Thử Nghiệm"))).OkJsonAsync();
        Assert.Equal("Pending", updated.GetProperty("status").GetString());
        Assert.Equal("cong-ty-dao-tao-thu-nghiem", updated.GetProperty("slug").GetString()[..26]);
    }

    [Fact]
    public async Task Invited_member_joins_course_sales_go_to_organization_ledger_and_owner_withdraws()
    {
        var (orgId, owner, ownerId, _) = await ActiveOrgAsync(share: 80);
        var (teacher, teacherId, teacherEmail) = await NewUserAsync("Giảng Viên Trung Tâm");
        var (unconfirmed, _, unconfirmedEmail) = await NewUserAsync("Chưa Xác Nhận Email", confirmEmail: false);

        // Mời: không mời trùng, không mời Chủ đơn vị
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsJsonAsync($"/api/organizations/{orgId}/manage/invitations", new { email = teacherEmail, role = "Owner", message = (string?)null })).StatusCode);
        (await owner.PostAsJsonAsync($"/api/organizations/{orgId}/manage/invitations", new { email = teacherEmail, role = "Instructor", message = "Mời thầy phụ trách môn Tin học" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync($"/api/organizations/{orgId}/manage/invitations", new { email = teacherEmail, role = "Instructor", message = (string?)null })).StatusCode);
        (await owner.PostAsJsonAsync($"/api/organizations/{orgId}/manage/invitations", new { email = unconfirmedEmail, role = "Instructor", message = (string?)null })).EnsureSuccessStatusCode();

        // Người chưa xác nhận email không chấp nhận được lời mời
        var uInv = (await (await unconfirmed.GetAsync("/api/organizations/me/invitations")).OkJsonAsync())[0].GetProperty("id").GetGuid();
        Assert.Equal(HttpStatusCode.Forbidden, (await unconfirmed.PostAsync($"/api/organizations/me/invitations/{uInv}/accept", null)).StatusCode);

        var invites = await (await teacher.GetAsync("/api/organizations/me/invitations")).OkJsonAsync();
        var inv = invites.EnumerateArray().Single(i => i.GetProperty("organizationId").GetGuid() == orgId);
        Assert.Equal("Mời thầy phụ trách môn Tin học", inv.GetProperty("message").GetString());
        // Người khác không chấp nhận hộ được
        Assert.Equal(HttpStatusCode.NotFound, (await owner.PostAsync($"/api/organizations/me/invitations/{inv.GetProperty("id").GetGuid()}/accept", null)).StatusCode);
        (await teacher.PostAsync($"/api/organizations/me/invitations/{inv.GetProperty("id").GetGuid()}/accept", null)).EnsureSuccessStatusCode();
        Assert.True(app.Db(db => db.UserRoles.Any(ur => ur.UserId == teacherId && db.Roles.Any(r => r.Id == ur.RoleId && r.Name == Roles.Instructor))));
        teacher = await ReloginAsync(teacherEmail);

        var members = await (await owner.GetAsync($"/api/organizations/{orgId}/manage/members")).OkJsonAsync();
        Assert.Equal(2, members.GetProperty("members").GetArrayLength());
        Assert.Single(members.GetProperty("invitations").EnumerateArray());   // còn lời mời của người chưa xác nhận

        // Giảng viên thường không vào được trang quản lý và doanh thu của đơn vị
        Assert.Equal(HttpStatusCode.Forbidden, (await teacher.GetAsync($"/api/organizations/{orgId}/manage")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await teacher.GetAsync($"/api/organizations/{orgId}/manage/earnings/summary")).StatusCode);

        // Giảng viên đưa khóa học vào đơn vị
        var courseId = NewPublishedCourse(teacherId, 500_000);
        (await teacher.PutAsJsonAsync($"/api/instructor/courses/{courseId}/organization", new { organizationId = orgId })).EnsureSuccessStatusCode();
        var detail = await (await app.Anonymous().GetAsync($"/api/courses/khoa-don-vi-{courseId:N}")).OkJsonAsync();
        Assert.Equal(orgId, detail.GetProperty("organization").GetProperty("id").GetGuid());

        // Bán khóa → thu nhập ghi vào sổ đơn vị với tỷ lệ 80%, không vào số dư cá nhân giảng viên
        var (student, _, _) = await NewUserAsync("Học Viên Mua Khóa Đơn Vị");
        var orderId = await BuyAsync(student, courseId);
        var earning = app.Db(db => db.InstructorEarnings.Single(e => e.OrderId == orderId));
        Assert.Equal(orgId, earning.OrganizationId);
        Assert.Equal(80, earning.SharePercent);
        Assert.Equal(400_000, earning.Amount);
        var personal = await (await teacher.GetAsync("/api/instructor/earnings/summary")).OkJsonAsync();
        Assert.Equal(0, personal.GetProperty("totalEarned").GetDecimal());
        var orgSummary = await (await owner.GetAsync($"/api/organizations/{orgId}/manage/earnings/summary")).OkJsonAsync();
        Assert.Equal(400_000, orgSummary.GetProperty("totalEarned").GetDecimal());
        Assert.Equal(80, orgSummary.GetProperty("sharePercent").GetDecimal());
        var dash = await (await owner.GetAsync($"/api/organizations/{orgId}/manage")).OkJsonAsync();
        Assert.Equal(500_000, dash.GetProperty("grossSales").GetDecimal());
        Assert.Equal(1, dash.GetProperty("studentCount").GetInt32());

        // Giảng viên không tự gỡ khóa khỏi đơn vị (doanh thu đang thuộc đơn vị)
        Assert.Equal(HttpStatusCode.Forbidden, (await teacher.PutAsJsonAsync($"/api/instructor/courses/{courseId}/organization", new { organizationId = (Guid?)null })).StatusCode);

        // Hết thời gian giữ tiền → Chủ đơn vị rút tiền; Admin thấy tên đơn vị và xác nhận đã chi
        // Hết thời gian giữ tiền
        app.Db(db => { db.InstructorEarnings.Single(e => e.OrderId == orderId).AvailableAt = DateTime.UtcNow.AddMinutes(-1); return db.SaveChanges(); });
        {
            Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsJsonAsync($"/api/organizations/{orgId}/manage/payouts",
                new { amount = 500_000, bankName = "Vietcombank", bankAccountNumber = "0123456789", bankAccountName = "Trung tam thu", note = (string?)null })).StatusCode);
            (await owner.PostAsJsonAsync($"/api/organizations/{orgId}/manage/payouts",
                new { amount = 300_000, bankName = "Vietcombank", bankAccountNumber = "0123456789", bankAccountName = "Trung tam thu", note = (string?)null })).EnsureSuccessStatusCode();
            Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync($"/api/organizations/{orgId}/manage/payouts",
                new { amount = 100_000, bankName = "Vietcombank", bankAccountNumber = "0123456789", bankAccountName = "Trung tam thu", note = (string?)null })).StatusCode);

            var admin = await AdminAsync();
            var payouts = await (await admin.GetAsync("/api/admin/payouts?status=Requested&pageSize=100")).OkJsonAsync();
            var p = payouts.GetProperty("items").EnumerateArray().Single(x => x.TryGetProperty("organizationId", out var o) && o.ValueKind == JsonValueKind.String && o.GetGuid() == orgId);
            Assert.Equal(400_000, p.GetProperty("instructorWithdrawable").GetDecimal());
            Assert.Equal(ownerId, p.GetProperty("instructorId").GetGuid());
            (await admin.PostAsJsonAsync($"/api/admin/payouts/{p.GetProperty("id").GetGuid()}/paid", new { transferReference = "FT26DONVI01", adminNote = (string?)null })).EnsureSuccessStatusCode();
            var after = await (await owner.GetAsync($"/api/organizations/{orgId}/manage/earnings/summary")).OkJsonAsync();
            Assert.Equal(300_000, after.GetProperty("paidOutAmount").GetDecimal());
            Assert.Equal(100_000, after.GetProperty("withdrawableAmount").GetDecimal());
            Assert.True(app.Db(db => db.Notifications.Any(n => n.UserId == ownerId && n.Link == $"/quan-ly-don-vi/{orgId}/doanh-thu")));
            var overview = await (await admin.GetAsync("/api/admin/revenue")).OkJsonAsync();
            Assert.Contains(overview.GetProperty("instructors").EnumerateArray(), i => i.GetProperty("instructorId").GetGuid() == orgId && i.GetProperty("isOrganization").GetBoolean());
        }

        // Xóa thành viên → khóa học trở về khóa tự bán
        var removed = await (await owner.DeleteAsync($"/api/organizations/{orgId}/manage/members/{teacherId}")).OkJsonAsync();
        Assert.Equal(1, removed.GetProperty("detachedCourses").GetInt32());
        Assert.Null(app.Db(db => db.Courses.First(c => c.Id == courseId).OrganizationId));
        Assert.Equal(HttpStatusCode.Conflict, (await owner.DeleteAsync($"/api/organizations/{orgId}/manage/members/{ownerId}")).StatusCode);
    }

    [Fact]
    public async Task Seeded_training_center_shows_on_course_cards_and_public_page()
    {
        var detail = await (await app.Anonymous().GetAsync("/api/organizations/trung-tam-tin-hoc-datapro")).OkJsonAsync();
        Assert.Equal("Trung tâm Tin học DataPro", detail.GetProperty("name").GetString());
        Assert.Contains(detail.GetProperty("courses").EnumerateArray(), c => c.GetProperty("slug").GetString() == "power-bi-phan-tich-du-lieu-kinh-doanh");
        Assert.Contains(detail.GetProperty("instructors").EnumerateArray(), i => i.GetProperty("fullName").GetString() == "Phạm Quang Huy");

        var search = await (await app.Anonymous().GetAsync("/api/courses?keyword=Power%20BI")).OkJsonAsync();
        var card = search.GetProperty("items").EnumerateArray().First(c => c.GetProperty("slug").GetString() == "power-bi-phan-tich-du-lieu-kinh-doanh");
        Assert.Equal("trung-tam-tin-hoc-datapro", card.GetProperty("organization").GetProperty("slug").GetString());
        var other = search.GetProperty("items").EnumerateArray().Concat((await (await app.Anonymous().GetAsync("/api/courses?keyword=Excel")).OkJsonAsync()).GetProperty("items").EnumerateArray())
            .First(c => c.GetProperty("slug").GetString() == "excel-tu-co-ban-den-nang-cao");
        Assert.Equal(JsonValueKind.Null, other.GetProperty("organization").ValueKind);
    }

    [Fact]
    public async Task Admin_views_full_detail_edits_profile_and_transfers_owner()
    {
        var (orgId, owner, ownerId, _) = await ActiveOrgAsync();
        var admin = await AdminAsync();
        var detail = await (await admin.GetAsync($"/api/admin/organizations/{orgId}")).OkJsonAsync();
        Assert.Equal("<p>Trung tâm thử nghiệm</p>", detail.GetProperty("description").GetString());
        Assert.Equal("https://example.vn", detail.GetProperty("summary").GetProperty("website").GetString());
        Assert.Equal("Quản trị viên", detail.GetProperty("processedByName").GetString());
        Assert.Single(detail.GetProperty("members").EnumerateArray());

        // Lọc theo loại đơn vị
        var centers = await (await admin.GetAsync("/api/admin/organizations?type=TrainingCenter&pageSize=100")).OkJsonAsync();
        Assert.All(centers.GetProperty("items").EnumerateArray(), o => Assert.Equal("TrainingCenter", o.GetProperty("type").GetString()));
        var schools = await (await admin.GetAsync("/api/admin/organizations?type=School&pageSize=100")).OkJsonAsync();
        Assert.DoesNotContain(schools.GetProperty("items").EnumerateArray(), o => o.GetProperty("id").GetGuid() == orgId);

        // Admin sửa hồ sơ và đường dẫn; đường dẫn trùng bị từ chối
        var profile = new { name = "Trung tâm Đã Sửa Tên", type = "Enterprise", shortDescription = "Sửa bởi Admin", description = (string?)null, logoUrl = (string?)null,
            coverUrl = (string?)null, website = (string?)null, contactEmail = "moi@example.vn", contactPhone = (string?)null, address = "Cần Thơ", taxCode = "1800000002" };
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync($"/api/admin/organizations/{orgId}", new { profile, slug = "Có Dấu" })).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PutAsJsonAsync($"/api/admin/organizations/{orgId}", new { profile, slug = "trung-tam-tin-hoc-datapro" })).StatusCode);
        var slug = $"trung-tam-sua-{Guid.NewGuid():N}"[..24];
        (await admin.PutAsJsonAsync($"/api/admin/organizations/{orgId}", new { profile, slug })).EnsureSuccessStatusCode();
        var pub = await (await app.Anonymous().GetAsync($"/api/organizations/{slug}")).OkJsonAsync();
        Assert.Equal("Trung tâm Đã Sửa Tên", pub.GetProperty("name").GetString());
        Assert.Equal("Enterprise", pub.GetProperty("type").GetString());
        Assert.True(app.Db(db => db.Notifications.Any(n => n.UserId == ownerId && n.Link == $"/quan-ly-don-vi/{orgId}/ho-so")));

        // Chuyển Chủ đơn vị: chủ cũ thành Quản lý, chủ mới có vai trò Giảng viên
        var (_, newOwnerId, newOwnerEmail) = await NewUserAsync("Người Đại Diện Mới");
        Assert.Equal(HttpStatusCode.NotFound, (await admin.PostAsJsonAsync($"/api/admin/organizations/{orgId}/owner", new { email = "khong-co@test.local", reason = "Đổi người đại diện" })).StatusCode);
        (await admin.PostAsJsonAsync($"/api/admin/organizations/{orgId}/owner", new { email = newOwnerEmail, reason = "Theo quyết định thay người đại diện" })).EnsureSuccessStatusCode();
        Assert.Equal(newOwnerId, app.Db(db => db.Organizations.First(o => o.Id == orgId).OwnerId));
        Assert.Equal(OrganizationRole.Manager, app.Db(db => db.OrganizationMembers.First(m => m.OrganizationId == orgId && m.UserId == ownerId).Role));
        Assert.True(app.Db(db => db.UserRoles.Any(ur => ur.UserId == newOwnerId && db.Roles.Any(r => r.Id == ur.RoleId && r.Name == Roles.Instructor))));
        // Chủ cũ (nay là Quản lý) không còn rút tiền được
        Assert.Equal(HttpStatusCode.Forbidden, (await owner.PostAsJsonAsync($"/api/organizations/{orgId}/manage/payouts",
            new { amount = 100_000, bankName = "VCB", bankAccountNumber = "0123456789", bankAccountName = "A", note = (string?)null })).StatusCode);
    }

    [Fact]
    public async Task Organization_shows_in_admin_courses_users_reports_search_sitemap_and_instructor_earnings()
    {
        var admin = await AdminAsync();
        var courses = await (await admin.GetAsync("/api/admin/courses?keyword=Power%20BI&pageSize=50")).OkJsonAsync();
        Assert.Equal("Trung tâm Tin học DataPro", courses.GetProperty("items").EnumerateArray()
            .First(c => c.GetProperty("slug").GetString() == "power-bi-phan-tich-du-lieu-kinh-doanh").GetProperty("organizationName").GetString());

        var users = await (await admin.GetAsync("/api/admin/users?keyword=phamquang&pageSize=10")).OkJsonAsync();
        var huy = users.GetProperty("items").EnumerateArray().First();
        var membership = huy.GetProperty("organizations").EnumerateArray().Single();
        Assert.Equal("Trung tâm Tin học DataPro", membership.GetProperty("name").GetString());
        Assert.Equal("Instructor", membership.GetProperty("role").GetString());

        var report = await (await admin.GetAsync("/api/admin/reports?from=2020-01-01")).OkJsonAsync();
        var orgRow = report.GetProperty("topOrganizations").EnumerateArray().FirstOrDefault(o => o.GetProperty("name").GetString() == "Trung tâm Tin học DataPro");
        if (orgRow.ValueKind == JsonValueKind.Object) Assert.True(orgRow.GetProperty("revenue").GetDecimal() > 0);
        var bi = report.GetProperty("topCourses").EnumerateArray().FirstOrDefault(c => c.GetProperty("title").GetString() == "Power BI phân tích dữ liệu kinh doanh");
        if (bi.ValueKind == JsonValueKind.Object) Assert.Equal("Trung tâm Tin học DataPro", bi.GetProperty("organizationName").GetString());

        // Lọc khóa học theo đơn vị, gợi ý tìm kiếm có đơn vị, sitemap có trang đơn vị
        var byOrg = await (await app.Anonymous().GetAsync("/api/courses?organization=trung-tam-tin-hoc-datapro&pageSize=50")).OkJsonAsync();
        Assert.Equal(2, byOrg.GetProperty("totalCount").GetInt32());
        var suggest = await (await app.Anonymous().GetAsync("/api/courses/suggest?q=DataPro")).OkJsonAsync();
        Assert.Equal("trung-tam-tin-hoc-datapro", suggest.GetProperty("organizations")[0].GetProperty("slug").GetString());
        var sitemap = await app.Anonymous().GetStringAsync("/sitemap.xml");
        Assert.Contains("/don-vi/trung-tam-tin-hoc-datapro", sitemap);

        // Trang doanh thu cá nhân của giảng viên giải thích khóa đang thuộc đơn vị
        var instructor = await app.LoginAsync("phamquang.data@eduviet.local");
        var summary = await (await instructor.GetAsync("/api/instructor/earnings/summary")).OkJsonAsync();
        var notes = summary.GetProperty("organizationCourses").EnumerateArray().ToList();
        Assert.Equal(2, notes.Count);
        Assert.All(notes, n => Assert.Equal("Trung tâm Tin học DataPro", n.GetProperty("organizationName").GetString()));
    }

    [Theory]
    [InlineData("trung-tam-anh-ngu-mekong", "IELTS 6.5 cấp tốc trong 3 tháng", 3)]
    [InlineData("trung-tam-hoa-ngu-dong-phuong", "Tiếng Trung sơ cấp HSK 1–2", 3)]
    [InlineData("vien-doanh-tri", "Quản trị doanh nghiệp vừa và nhỏ", 4)]
    [InlineData("trung-tam-tin-hoc-sao-viet", "Luyện thi chứng chỉ Ứng dụng CNTT cơ bản", 4)]
    public async Task Seeded_partner_organizations_have_courses_students_reviews_and_ledger(string slug, string course, int courseCount)
    {
        var detail = await (await app.Anonymous().GetAsync($"/api/organizations/{slug}")).OkJsonAsync();
        var courses = detail.GetProperty("courses").EnumerateArray().ToList();
        Assert.Equal(courseCount, courses.Count);
        Assert.Contains(courses, c => c.GetProperty("title").GetString() == course);
        Assert.True(detail.GetProperty("studentCount").GetInt32() > 0);
        Assert.True(detail.GetProperty("reviewCount").GetInt32() > 0);
        Assert.NotEmpty(detail.GetProperty("instructors").EnumerateArray());
        var orgId = detail.GetProperty("id").GetGuid();
        Assert.True(app.Db(db => db.InstructorEarnings.Any(e => e.OrganizationId == orgId && e.Amount > 0)));
        Assert.True(app.Db(db => db.OrganizationMembers.Count(m => m.OrganizationId == orgId) >= 2));
    }
}
