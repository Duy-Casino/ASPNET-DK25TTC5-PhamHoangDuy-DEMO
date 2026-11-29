using System.Net;
using System.Net.Http.Json;

namespace OnlineLearning.IntegrationTests;

/// <summary>Chat tư vấn: khách chưa đăng nhập bắt đầu chat bằng mã bí mật, tư vấn viên trả lời, đóng và mở lại, người đã đăng nhập dùng tiếp phiên cũ, bật tắt trong Cài đặt.</summary>
[Collection(nameof(ApiCollection))]
public sealed class SupportChatTests(TestApp app)
{
    private static HttpRequestMessage WithKey(HttpMethod method, string url, string key, object? body = null)
    {
        var req = new HttpRequestMessage(method, url) { Content = body is null ? null : JsonContent.Create(body) };
        req.Headers.Add("X-Support-Key", key);
        return req;
    }

    [Fact]
    public async Task Guest_and_agent_exchange_messages_with_unread_counts_and_status()
    {
        var guest = app.Anonymous();
        Assert.Equal(HttpStatusCode.BadRequest, (await guest.PostAsJsonAsync("/api/support-chat", new { message = "Xin chào" })).StatusCode); // thiếu tên

        var started = await (await guest.PostAsJsonAsync("/api/support-chat",
            new { name = "Khách Thử Chat", contact = "0901 222 333", message = "Khóa Power BI học trong bao lâu?", pageUrl = "/khoa-hoc/power-bi" })).OkJsonAsync();
        var key = started.GetProperty("key").GetString()!;
        var chatId = started.GetProperty("id").GetGuid();
        var msgs = started.GetProperty("messages");
        Assert.Equal(2, msgs.GetArrayLength());
        Assert.Equal("Visitor", msgs[0].GetProperty("sender").GetString());
        Assert.Equal("System", msgs[1].GetProperty("sender").GetString()); // lời chào tự động

        // Sai mã → không xem được
        Assert.Equal(HttpStatusCode.NotFound, (await guest.SendAsync(WithKey(HttpMethod.Get, "/api/support-chat", "khong-hop-le"))).StatusCode);
        (await guest.SendAsync(WithKey(HttpMethod.Post, "/api/support-chat/messages", key, new { body = "Có học thử không ạ?" }))).EnsureSuccessStatusCode();

        // Tư vấn viên: thấy 2 tin chưa đọc, mở → đã đọc, trả lời → khách có 1 tin chưa đọc
        var admin = await app.LoginAsync("admin@eduviet.local");
        var list = await (await admin.GetAsync("/api/admin/support-chats?status=Open")).OkJsonAsync();
        var row = list.EnumerateArray().Single(c => c.GetProperty("id").GetGuid() == chatId);
        Assert.Equal(2, row.GetProperty("unreadByAgent").GetInt32());
        Assert.Equal("0901 222 333", row.GetProperty("visitorContact").GetString());
        Assert.True((await (await admin.GetAsync("/api/admin/support-chats/unread-count")).OkJsonAsync()).GetProperty("count").GetInt32() >= 1);

        // Admin nhận thông báo có khách mới chat; số việc cần xử lý tính cả chat chưa đọc
        Assert.True(app.Db(db => db.Notifications.Any(n => n.Title == "Khách mới chat tư vấn" && n.Message.StartsWith("Khách Thử Chat:") && n.Link == "/quan-tri/chat-tu-van")));
        var pending = await (await admin.GetAsync("/api/admin/pending-counts")).OkJsonAsync();
        Assert.True(pending.GetProperty("supportChats").GetInt32() >= 1);
        Assert.True(pending.GetProperty("total").GetInt32() >= pending.GetProperty("supportChats").GetInt32());
        var student = await app.LoginAsync("hocvien@eduviet.local");
        Assert.Equal(HttpStatusCode.Forbidden, (await student.GetAsync("/api/admin/pending-counts")).StatusCode);

        var detail = await (await admin.GetAsync($"/api/admin/support-chats/{chatId}")).OkJsonAsync();
        Assert.Equal(0, detail.GetProperty("chat").GetProperty("unreadByAgent").GetInt32());
        Assert.Equal(3, detail.GetProperty("messages").GetArrayLength());
        (await admin.PostAsJsonAsync($"/api/admin/support-chats/{chatId}/messages", new { body = "Dạ khóa học 6 tuần, có 3 bài học thử miễn phí ạ." })).EnsureSuccessStatusCode();

        var view = await (await guest.SendAsync(WithKey(HttpMethod.Get, "/api/support-chat", key))).OkJsonAsync();
        Assert.Equal(1, view.GetProperty("unreadByVisitor").GetInt32());
        var last = view.GetProperty("messages").EnumerateArray().Last();
        Assert.Equal("Agent", last.GetProperty("sender").GetString());
        Assert.False(string.IsNullOrEmpty(last.GetProperty("agentName").GetString()));
        Assert.False(string.IsNullOrEmpty(view.GetProperty("agentName").GetString())); // tư vấn viên nhận xử lý
        (await guest.SendAsync(WithKey(HttpMethod.Post, "/api/support-chat/read", key))).EnsureSuccessStatusCode();
        Assert.True(app.Db(db => db.SupportChats.Any(c => c.Id == chatId && c.UnreadByVisitor == 0)));

        // Đóng → khách nhắn tiếp thì phiên tự mở lại
        (await admin.PostAsync($"/api/admin/support-chats/{chatId}/close", null)).EnsureSuccessStatusCode();
        Assert.Equal("Closed", (await (await guest.SendAsync(WithKey(HttpMethod.Get, "/api/support-chat", key))).OkJsonAsync()).GetProperty("status").GetString());
        (await guest.SendAsync(WithKey(HttpMethod.Post, "/api/support-chat/messages", key, new { body = "Mình muốn hỏi thêm về học phí" }))).EnsureSuccessStatusCode();
        Assert.True(app.Db(db => db.SupportChats.Any(c => c.Id == chatId && c.Status == Domain.Enums.SupportChatStatus.Open && c.UnreadByAgent == 1)));
        Assert.True(app.Db(db => db.AdminAuditLogs.Any(l => l.Action == "AdminSupportChats.Close")));
    }

    [Fact]
    public async Task Signed_in_user_continues_open_chat_and_settings_control_channels()
    {
        var student = await app.LoginAsync("hocvien@eduviet.local");
        var first = await (await student.PostAsJsonAsync("/api/support-chat", new { message = "Cho mình hỏi về chứng chỉ" })).OkJsonAsync();
        var again = await (await student.PostAsJsonAsync("/api/support-chat", new { message = "Bổ sung: chứng chỉ có hạn không?" })).OkJsonAsync();
        Assert.Equal(first.GetProperty("id").GetGuid(), again.GetProperty("id").GetGuid());
        Assert.Equal(3, again.GetProperty("messages").GetArrayLength());
        Assert.NotEqual("", again.GetProperty("visitorName").GetString());

        var pub = await (await app.Anonymous().GetAsync("/api/settings/public")).OkJsonAsync();
        var support = pub.GetProperty("support");
        Assert.True(support.GetProperty("liveChatEnabled").GetBoolean());
        Assert.False(string.IsNullOrEmpty(support.GetProperty("hotline").GetString()));

        var admin = await app.LoginAsync("admin@eduviet.local");
        try
        {
            (await admin.PutAsJsonAsync("/api/admin/settings", new { values = new Dictionary<string, string?> { ["Support:LiveChatEnabled"] = "false", ["Support:Zalo"] = "" } })).EnsureSuccessStatusCode();
            pub = await (await app.Anonymous().GetAsync("/api/settings/public")).OkJsonAsync();
            Assert.False(pub.GetProperty("support").GetProperty("liveChatEnabled").GetBoolean());
            Assert.Equal(HttpStatusCode.Conflict, (await app.Anonymous().PostAsJsonAsync("/api/support-chat", new { name = "Khách", message = "Xin chào" })).StatusCode);
        }
        finally
        {
            (await admin.PutAsJsonAsync("/api/admin/settings", new { values = new Dictionary<string, string?> { ["Support:LiveChatEnabled"] = null, ["Support:Zalo"] = null } })).EnsureSuccessStatusCode();
        }
    }
}
