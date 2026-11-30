using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace OnlineLearning.IntegrationTests;

/// <summary>Báo cáo vi phạm (tin nhắn, hồ sơ), Admin ẩn hồ sơ năng lực, trang nội dung Admin sửa được, thông tin liên hệ dùng chung.</summary>
[Collection(nameof(ApiCollection))]
public sealed class ModerationTests(TestApp app)
{
    private Guid UserId(string email) => app.Db(db => db.Users.First(u => u.Email == email).Id);

    private async Task<(HttpClient Client, Guid Id)> NewUserAsync(string name)
    {
        var client = app.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true });
        var reg = await (await client.PostAsJsonAsync("/api/auth/register", new { fullName = name, email = $"md{Guid.NewGuid():N}@test.local", password = "Matkhau123" })).OkJsonAsync();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", reg.GetProperty("accessToken").GetString());
        return (client, reg.GetProperty("user").GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task Reported_message_is_hidden_and_both_sides_are_notified()
    {
        var (student, studentId) = await NewUserAsync("Học Viên Nhắn Spam");
        var instructor = await app.LoginAsync("giangvien@eduviet.local");
        var started = await (await student.PostAsJsonAsync("/api/conversations",
            new { instructorId = UserId("giangvien@eduviet.local"), message = "Mua tài khoản giá rẻ tại trang web lạ nhé" })).OkJsonAsync();
        var conversationId = started.GetProperty("id").GetGuid();
        var messageId = started.GetProperty("messages")[0].GetProperty("id").GetGuid();

        // Không tự báo cáo tin của mình; lý do "khác" phải có mô tả; người ngoài không báo cáo được
        Assert.Equal(HttpStatusCode.BadRequest, (await student.PostAsJsonAsync("/api/reports", new { targetType = "Message", targetId = messageId, reason = "Spam" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await instructor.PostAsJsonAsync("/api/reports", new { targetType = "Message", targetId = messageId, reason = "Other" })).StatusCode);
        var outsider = await app.LoginAsync("ducthinh@eduviet.local");
        Assert.Equal(HttpStatusCode.NotFound, (await outsider.PostAsJsonAsync("/api/reports", new { targetType = "Message", targetId = messageId, reason = "Spam" })).StatusCode);

        (await instructor.PostAsJsonAsync("/api/reports", new { targetType = "Message", targetId = messageId, reason = "Scam", details = "Dẫn tới trang lừa đảo" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, (await instructor.PostAsJsonAsync("/api/reports", new { targetType = "Message", targetId = messageId, reason = "Spam" })).StatusCode);

        var admin = await app.LoginAsync("admin@eduviet.local");
        Assert.True((await (await admin.GetAsync("/api/admin/pending-counts")).OkJsonAsync()).GetProperty("reports").GetInt32() >= 1);
        var list = await (await admin.GetAsync("/api/admin/content-reports?status=Open&type=Message&pageSize=50")).OkJsonAsync();
        var report = list.GetProperty("items").EnumerateArray().Single(r => r.GetProperty("targetId").GetGuid() == messageId);
        Assert.Equal("Mua tài khoản giá rẻ tại trang web lạ nhé", report.GetProperty("snapshot").GetString());
        Assert.Equal(studentId, report.GetProperty("targetUserId").GetGuid());
        Assert.True(app.Db(db => db.Notifications.Any(n => n.Title == "Báo cáo vi phạm mới" && n.Link == "/quan-tri/bao-cao-vi-pham")));

        (await admin.PostAsJsonAsync($"/api/admin/content-reports/{report.GetProperty("id").GetGuid()}/resolve", new { removeContent = true, note = "Tin nhắn lừa đảo" })).EnsureSuccessStatusCode();
        var view = await (await instructor.GetAsync($"/api/conversations/{conversationId}")).OkJsonAsync();
        Assert.StartsWith("[Tin nhắn đã bị gỡ", view.GetProperty("messages")[0].GetProperty("body").GetString());
        Assert.True(app.Db(db => db.Notifications.Any(n => n.UserId == studentId && n.Title == "Nội dung của bạn đã bị gỡ")));
        Assert.True(app.Db(db => db.Notifications.Any(n => n.Title == "Báo cáo của bạn đã được xử lý" && n.Message.Contains("đã được gỡ"))));
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsJsonAsync($"/api/admin/content-reports/{report.GetProperty("id").GetGuid()}/resolve", new { removeContent = false })).StatusCode);
    }

    [Fact]
    public async Task Admin_hides_public_profile_via_report_or_directly_and_restores_it()
    {
        var (owner, ownerId) = await NewUserAsync("Hồ Sơ Bị Báo Cáo");
        var slug = $"bao-cao-{Guid.NewGuid():N}"[..20];
        (await owner.PutAsJsonAsync("/api/profiles/me/settings", new { slug, isPublic = true })).EnsureSuccessStatusCode();
        var (reporter, _) = await NewUserAsync("Người Báo Cáo Hồ Sơ");
        (await reporter.PostAsJsonAsync("/api/reports", new { targetType = "Profile", targetId = ownerId, reason = "Offensive" })).EnsureSuccessStatusCode();

        var admin = await app.LoginAsync("admin@eduviet.local");
        var portfolio = await (await admin.GetAsync($"/api/admin/users/{ownerId}/portfolio")).OkJsonAsync();
        Assert.Equal("Hồ Sơ Bị Báo Cáo", portfolio.GetProperty("fullName").GetString());

        var reportId = (await (await admin.GetAsync("/api/admin/content-reports?status=Open&type=Profile&pageSize=50")).OkJsonAsync())
            .GetProperty("items").EnumerateArray().Single(r => r.GetProperty("targetId").GetGuid() == ownerId).GetProperty("id").GetGuid();
        (await admin.PostAsJsonAsync($"/api/admin/content-reports/{reportId}/resolve", new { removeContent = true, note = "Ảnh và giới thiệu phản cảm" })).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.NotFound, (await app.Anonymous().GetAsync($"/api/profiles/{slug}")).StatusCode);
        var settings = await (await owner.GetAsync("/api/profiles/me/settings")).OkJsonAsync();
        Assert.True(settings.GetProperty("hiddenByAdmin").GetBoolean());
        Assert.Equal("Ảnh và giới thiệu phản cảm", settings.GetProperty("hiddenReason").GetString());

        // Ẩn trực tiếp phải có lý do; hiện lại → công khai như cũ
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync($"/api/admin/users/{ownerId}/profile-visibility", new { hidden = true, reason = "" })).StatusCode);
        (await admin.PutAsJsonAsync($"/api/admin/users/{ownerId}/profile-visibility", new { hidden = false })).EnsureSuccessStatusCode();
        (await app.Anonymous().GetAsync($"/api/profiles/{slug}")).EnsureSuccessStatusCode();
        Assert.True(app.Db(db => db.Notifications.Any(n => n.UserId == ownerId && n.Title == "Hồ sơ năng lực đã được hiện lại")));
    }

    [Fact]
    public async Task Admin_edits_content_pages_and_contact_info_comes_from_settings()
    {
        var anon = app.Anonymous();
        var page = await (await anon.GetAsync("/api/pages/gioi-thieu")).OkJsonAsync();
        Assert.False(page.GetProperty("isCustomized").GetBoolean());
        Assert.Equal(HttpStatusCode.NotFound, (await anon.GetAsync("/api/pages/khong-co")).StatusCode);

        var admin = await app.LoginAsync("admin@eduviet.local");
        try
        {
            (await admin.PutAsJsonAsync("/api/admin/pages/gioi-thieu", new
            {
                title = "Về EduViet", contentHtml = "<h2>Sứ mệnh</h2><p>Học thực tế, chứng chỉ xác minh.</p><script>alert(1)</script>",
            })).EnsureSuccessStatusCode();
            page = await (await anon.GetAsync("/api/pages/gioi-thieu")).OkJsonAsync();
            Assert.True(page.GetProperty("isCustomized").GetBoolean());
            Assert.Equal("Về EduViet", page.GetProperty("title").GetString());
            Assert.Contains("<h2>Sứ mệnh</h2>", page.GetProperty("contentHtml").GetString());
            Assert.DoesNotContain("<script", page.GetProperty("contentHtml").GetString());
            var student = await app.LoginAsync("hocvien@eduviet.local");
            Assert.Equal(HttpStatusCode.Forbidden, (await student.PutAsJsonAsync("/api/admin/pages/gioi-thieu", new { title = "x", contentHtml = "y" })).StatusCode);
        }
        finally
        {
            (await admin.DeleteAsync("/api/admin/pages/gioi-thieu")).EnsureSuccessStatusCode();
        }
        Assert.False((await (await anon.GetAsync("/api/pages/gioi-thieu")).OkJsonAsync()).GetProperty("isCustomized").GetBoolean());

        // Một nguồn số liên hệ: hotline trong Cài đặt dùng cho chân trang, trang Liên hệ, biên nhận
        try
        {
            (await admin.PutAsJsonAsync("/api/admin/settings", new { values = new Dictionary<string, string?> { ["Support:Hotline"] = "0909 111 222" } })).EnsureSuccessStatusCode();
            var pub = await (await anon.GetAsync("/api/settings/public")).OkJsonAsync();
            Assert.Equal("0909 111 222", pub.GetProperty("contact").GetProperty("phone").GetString());
            Assert.Equal("0909 111 222", pub.GetProperty("sellerPhone").GetString());
            Assert.Equal("0909 111 222", pub.GetProperty("support").GetProperty("hotline").GetString());
        }
        finally
        {
            (await admin.PutAsJsonAsync("/api/admin/settings", new { values = new Dictionary<string, string?> { ["Support:Hotline"] = null } })).EnsureSuccessStatusCode();
        }
        // "Về mặc định" (null) đưa cài đặt chữ về giá trị trong appsettings, không xóa trắng
        var restored = await (await anon.GetAsync("/api/settings/public")).OkJsonAsync();
        Assert.Equal("0270 3 800 000", restored.GetProperty("support").GetProperty("hotline").GetString());
        Assert.False(app.Db(db => db.SystemSettings.Any(x => x.Key == "Support:Hotline")));

        // Chuỗi rỗng ở cài đặt chữ = cố ý để trống (ẩn nút Zalo), vẫn khôi phục được
        try
        {
            (await admin.PutAsJsonAsync("/api/admin/settings", new { values = new Dictionary<string, string?> { ["Support:Zalo"] = "" } })).EnsureSuccessStatusCode();
            var hidden = await (await anon.GetAsync("/api/settings/public")).OkJsonAsync();
            Assert.Equal(System.Text.Json.JsonValueKind.Null, hidden.GetProperty("support").GetProperty("zalo").ValueKind);
        }
        finally
        {
            (await admin.PutAsJsonAsync("/api/admin/settings", new { values = new Dictionary<string, string?> { ["Support:Zalo"] = null } })).EnsureSuccessStatusCode();
        }
    }
}
