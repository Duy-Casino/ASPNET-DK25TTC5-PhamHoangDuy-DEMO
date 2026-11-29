using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace OnlineLearning.IntegrationTests;

/// <summary>Hồ sơ năng lực: thống kê, thành tích, khóa đã hoàn thành; cài đặt đường dẫn, kỹ năng, công khai/riêng tư.</summary>
[Collection(nameof(ApiCollection))]
public sealed class ProfileTests(TestApp app)
{
    private async Task<HttpClient> NewUserAsync(string name)
    {
        var client = app.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true });
        var reg = await (await client.PostAsJsonAsync("/api/auth/register", new { fullName = name, email = $"pf{Guid.NewGuid():N}@test.local", password = "Matkhau123" })).OkJsonAsync();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", reg.GetProperty("accessToken").GetString());
        return client;
    }

    [Fact]
    public async Task Owner_portfolio_has_stats_achievements_and_courses()
    {
        var student = await app.LoginAsync("hocvien@eduviet.local");
        var me = await (await student.GetAsync("/api/profiles/me")).OkJsonAsync();
        Assert.True(me.GetProperty("isOwner").GetBoolean());
        var stats = me.GetProperty("stats");
        Assert.Equal(stats.GetProperty("completedCourses").GetInt32(), me.GetProperty("completedCourses").GetArrayLength());
        Assert.Equal(stats.GetProperty("inProgressCourses").GetInt32(), me.GetProperty("inProgressCourses").GetArrayLength());
        Assert.True(stats.GetProperty("completedCourses").GetInt32() + stats.GetProperty("inProgressCourses").GetInt32() > 0);
        var achievements = me.GetProperty("achievements").EnumerateArray().ToList();
        Assert.Equal(12, achievements.Count);
        Assert.All(achievements, a => Assert.InRange(a.GetProperty("progress").GetInt32(), 0, a.GetProperty("target").GetInt32()));
        Assert.Equal(achievements.Single(a => a.GetProperty("key").GetString() == "first-course").GetProperty("earned").GetBoolean(),
            stats.GetProperty("completedCourses").GetInt32() >= 1);

        // Người mới: chưa có thành tích nào, không có khóa học
        var fresh = await NewUserAsync("Người Mới Hồ Sơ");
        var empty = await (await fresh.GetAsync("/api/profiles/me")).OkJsonAsync();
        Assert.Equal(0, empty.GetProperty("stats").GetProperty("completedCourses").GetInt32());
        Assert.DoesNotContain(empty.GetProperty("achievements").EnumerateArray(), a => a.GetProperty("earned").GetBoolean());
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.Anonymous().GetAsync("/api/profiles/me")).StatusCode);
    }

    [Fact]
    public async Task Settings_control_public_link_skills_and_privacy()
    {
        var owner = await NewUserAsync("Nguyễn Hồ Sơ Công Khai");
        var settings = await (await owner.GetAsync("/api/profiles/me/settings")).OkJsonAsync();
        Assert.Equal(System.Text.Json.JsonValueKind.Null, settings.GetProperty("slug").ValueKind);
        Assert.StartsWith("nguyen-ho-so-cong-khai-", settings.GetProperty("suggestedSlug").GetString());
        Assert.False(settings.GetProperty("isPublic").GetBoolean());

        // Dữ liệu không hợp lệ
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutAsJsonAsync("/api/profiles/me/settings", new { slug = "Có Dấu!", isPublic = true })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutAsJsonAsync("/api/profiles/me/settings", new { slug = (string?)null, isPublic = true })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutAsJsonAsync("/api/profiles/me/settings", new { slug = "ok-slug", isPublic = false, gitHubUrl = "http://github.com/x" })).StatusCode);

        var slug = $"ho-so-{Guid.NewGuid():N}"[..20];
        var saved = await (await owner.PutAsJsonAsync("/api/profiles/me/settings", new
        {
            slug, isPublic = true, location = "Vĩnh Long", skills = new[] { "Excel", "Power BI", "excel", " SQL " },
            learningGoals = "Trở thành chuyên viên phân tích dữ liệu", gitHubUrl = "https://github.com/hoso-demo",
        })).OkJsonAsync();
        Assert.Equal(new[] { "Excel", "Power BI", "SQL" }, saved.GetProperty("skills").EnumerateArray().Select(x => x.GetString()).ToArray());

        // Người khác xem qua đường dẫn công khai: thấy kỹ năng, không thấy khóa đang học
        var pub = await (await app.Anonymous().GetAsync($"/api/profiles/{slug}")).OkJsonAsync();
        Assert.False(pub.GetProperty("isOwner").GetBoolean());
        Assert.Equal("Vĩnh Long", pub.GetProperty("location").GetString());
        Assert.Equal(3, pub.GetProperty("skills").GetArrayLength());
        Assert.Equal(0, pub.GetProperty("inProgressCourses").GetArrayLength());

        // Đường dẫn đã có người dùng
        var other = await NewUserAsync("Người Khác");
        Assert.False((await (await other.GetAsync($"/api/profiles/slug-available?slug={slug}")).OkJsonAsync()).GetProperty("available").GetBoolean());
        Assert.Equal(HttpStatusCode.Conflict, (await other.PutAsJsonAsync("/api/profiles/me/settings", new { slug, isPublic = true })).StatusCode);

        // Chuyển riêng tư → người khác không xem được, chủ hồ sơ vẫn xem được
        (await owner.PutAsJsonAsync("/api/profiles/me/settings", new { slug, isPublic = false })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.NotFound, (await app.Anonymous().GetAsync($"/api/profiles/{slug}")).StatusCode);
        Assert.True((await (await owner.GetAsync($"/api/profiles/{slug}")).OkJsonAsync()).GetProperty("isOwner").GetBoolean());
        Assert.Equal(HttpStatusCode.NotFound, (await app.Anonymous().GetAsync("/api/profiles/khong-ton-tai-abc")).StatusCode);
    }
}
