using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace OnlineLearning.IntegrationTests;

/// <summary>Banner quảng cáo: giới hạn số lượng mỗi vị trí, lịch chạy, đếm lượt xem và nhấn, kiểm tra liên kết an toàn, bật tắt trong Cài đặt.</summary>
[Collection(nameof(ApiCollection))]
public sealed class AdTests(TestApp app)
{
    [Fact]
    public async Task Public_ads_respect_limits_schedule_and_tracking()
    {
        var anon = app.Anonymous();
        var ads = await (await anon.GetAsync("/api/ads")).OkJsonAsync();
        Assert.InRange(ads.GetProperty("homeHero").GetArrayLength(), 1, 3);
        Assert.InRange(ads.GetProperty("homeMiddle").GetArrayLength(), 0, 1);
        Assert.InRange(ads.GetProperty("catalogInline").GetArrayLength(), 0, 1);
        Assert.InRange(ads.GetProperty("sideRail").GetArrayLength(), 0, 2);

        var admin = await app.LoginAsync("admin@eduviet.local");
        // Banner thứ 4 ở dải lớn trang chủ (ưu tiên cao nhất) → vẫn chỉ trả tối đa 3, banner mới đứng đầu
        var created = await (await admin.PostAsJsonAsync("/api/admin/ads", new
        {
            title = "Thử nghiệm ưu tiên", advertiser = "Đối tác thử", placement = "HomeHero", imageUrl = "/banners/demo/hero-combo.svg",
            altText = "Banner thử nghiệm ưu tiên cao", linkUrl = "/khoa-hoc", startsAt = (DateTime?)null, endsAt = (DateTime?)null, priority = 100, isActive = true,
        })).OkJsonAsync();
        var id = created.GetProperty("id").GetGuid();
        Assert.Equal("Running", created.GetProperty("state").GetString());
        try
        {
            var hero = (await (await anon.GetAsync("/api/ads")).OkJsonAsync()).GetProperty("homeHero");
            Assert.Equal(3, hero.GetArrayLength());
            Assert.Equal(id, hero[0].GetProperty("id").GetGuid());
            Assert.False(hero[0].GetProperty("isExternal").GetBoolean());

            // Lượt hiển thị và lượt nhấn
            (await anon.PostAsJsonAsync("/api/ads/impressions", new { ids = new[] { id, id } })).EnsureSuccessStatusCode();
            var noRedirect = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
            var click = await noRedirect.GetAsync($"/api/ads/{id}/click");
            Assert.Equal(HttpStatusCode.Redirect, click.StatusCode);
            Assert.Equal("/khoa-hoc", click.Headers.Location!.OriginalString);
            Assert.True(app.Db(db => db.AdBanners.Any(a => a.Id == id && a.Impressions == 1 && a.Clicks == 1)));

            // Lên lịch chạy sau 2 ngày → chưa hiện, nhấn link cũ về trang chủ, không tính lượt nhấn
            (await admin.PutAsJsonAsync($"/api/admin/ads/{id}", new
            {
                title = "Thử nghiệm ưu tiên", advertiser = "Đối tác thử", placement = "HomeHero", imageUrl = "/banners/demo/hero-combo.svg",
                altText = "Banner thử nghiệm ưu tiên cao", linkUrl = "/khoa-hoc", startsAt = DateTime.UtcNow.AddDays(2), endsAt = DateTime.UtcNow.AddDays(9), priority = 100, isActive = true,
            })).EnsureSuccessStatusCode();
            var list = await (await admin.GetAsync("/api/admin/ads?placement=HomeHero")).OkJsonAsync();
            Assert.Equal("Scheduled", list.EnumerateArray().Single(a => a.GetProperty("id").GetGuid() == id).GetProperty("state").GetString());
            hero = (await (await anon.GetAsync("/api/ads")).OkJsonAsync()).GetProperty("homeHero");
            Assert.DoesNotContain(hero.EnumerateArray(), a => a.GetProperty("id").GetGuid() == id);
            Assert.Equal("/", (await noRedirect.GetAsync($"/api/ads/{id}/click")).Headers.Location!.OriginalString);
            Assert.True(app.Db(db => db.AdBanners.Any(a => a.Id == id && a.Clicks == 1)));

            var stats = await (await admin.GetAsync("/api/admin/ads/stats")).OkJsonAsync();
            Assert.True(stats.GetProperty("scheduled").GetInt32() >= 1);
            Assert.True(stats.GetProperty("impressions").GetInt64() > 0);
            Assert.True(app.Db(db => db.AdminAuditLogs.Any(l => l.Action == "AdminAds.Create" && l.Succeeded)));
        }
        finally
        {
            (await admin.DeleteAsync($"/api/admin/ads/{id}")).EnsureSuccessStatusCode();
        }
    }

    [Fact]
    public async Task Unsafe_links_are_rejected_and_ads_can_be_switched_off()
    {
        var admin = await app.LoginAsync("admin@eduviet.local");
        var bad = await admin.PostAsJsonAsync("/api/admin/ads", new
        {
            title = "Link không an toàn", advertiser = "Đối tác thử", placement = "HomeMiddle", imageUrl = "http://example.com/a.png",
            altText = "Banner có liên kết không an toàn", linkUrl = "javascript:alert(1)", priority = 10, isActive = true,
        });
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);
        var body = await bad.Content.ReadAsStringAsync();
        Assert.Contains("Liên kết phải bắt đầu bằng https://", body);
        Assert.Contains("Ảnh banner phải là đường dẫn https://", body);

        // Tắt quảng cáo trong Cài đặt → API công khai trả rỗng mọi vị trí
        try
        {
            (await admin.PutAsJsonAsync("/api/admin/settings", new { values = new Dictionary<string, string?> { ["Ads:Enabled"] = "false" } })).EnsureSuccessStatusCode();
            var ads = await (await app.Anonymous().GetAsync("/api/ads")).OkJsonAsync();
            Assert.Equal(0, ads.GetProperty("homeHero").GetArrayLength());
            Assert.Equal(0, ads.GetProperty("sideRail").GetArrayLength());
        }
        finally
        {
            (await admin.PutAsJsonAsync("/api/admin/settings", new { values = new Dictionary<string, string?> { ["Ads:Enabled"] = null } })).EnsureSuccessStatusCode();
        }
        Assert.True((await (await app.Anonymous().GetAsync("/api/ads")).OkJsonAsync()).GetProperty("homeHero").GetArrayLength() > 0);
    }
}
