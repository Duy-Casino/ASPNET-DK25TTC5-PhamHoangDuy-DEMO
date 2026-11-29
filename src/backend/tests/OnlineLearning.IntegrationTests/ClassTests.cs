using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using OnlineLearning.Domain.Entities;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.IntegrationTests;

/// <summary>Khóa học theo lớp: lớp trực tuyến giới hạn chỗ, tự mở lớp khi đủ tối thiểu, hủy/chuyển lớp, vào phòng học, điểm danh, tiến độ.</summary>
[Collection(nameof(ApiCollection))]
public sealed class ClassTests(TestApp app)
{
    private const string Instructor = "giangvien@eduviet.local";

    private async Task<(HttpClient Client, Guid UserId)> NewStudentAsync(string name)
    {
        var email = $"cls{Guid.NewGuid():N}@test.local";
        var client = app.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true, AllowAutoRedirect = false });
        var reg = await (await client.PostAsJsonAsync("/api/auth/register", new { fullName = name, email, password = "Matkhau123" })).OkJsonAsync();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", reg.GetProperty("accessToken").GetString());
        return (client, reg.GetProperty("user").GetProperty("id").GetGuid());
    }

    /// <summary>Khóa học theo lớp đã xuất bản của giảng viên mẫu (tạo trực tiếp để không phụ thuộc luồng soạn khóa).</summary>
    private Guid NewClassCourse(CourseDeliveryMode mode, decimal price = 600_000)
    {
        var id = Guid.NewGuid();
        app.Db(db =>
        {
            db.Courses.Add(new Course
            {
                Id = id, InstructorId = db.Users.First(u => u.Email == Instructor).Id, CategoryId = db.Categories.First().Id,
                Title = $"Lớp trực tuyến {id:N}"[..28], Slug = $"lop-truc-tuyen-{id:N}", Price = price, DeliveryMode = mode,
                Status = CourseStatus.Published, PublishedAt = DateTime.UtcNow, CreatedAt = DateTime.UtcNow,
            });
            return db.SaveChanges();
        });
        return id;
    }

    private static object ClassBody(string name, int capacity, int min, bool runAnyway = true, int startInDays = 10, string platform = "Zoom") => new
    {
        name, scheduleNote = "19:30–21:00 thứ 3, 5", startDate = DateTime.UtcNow.AddDays(startInDays), endDate = DateTime.UtcNow.AddDays(startInDays + 30),
        registrationDeadline = DateTime.UtcNow.AddDays(startInDays - 1), capacity, minStudents = min, runIfBelowMinimum = runAnyway,
        platform, location = platform == "InPerson" ? "Phòng 201, 45 Phạm Thái Bường" : (string?)null,
    };

    private static async Task<Guid> BuyAsync(HttpClient client, Guid courseId, Guid? classId)
    {
        var body = classId is null
            ? (object)new { courseIds = new[] { courseId } }
            : new { courseIds = new[] { courseId }, classIds = new Dictionary<Guid, Guid> { [courseId] = classId.Value } };
        var res = await client.PostAsJsonAsync("/api/orders", body);
        var order = await res.OkJsonAsync();
        var orderId = order.GetProperty("id").GetGuid();
        if (order.GetProperty("status").GetString() == "Paid") return orderId;   // khóa 0đ hoàn tất ngay
        var checkout = await (await client.PostAsJsonAsync($"/api/payments/orders/{orderId}/checkout", new { provider = "Test" })).OkJsonAsync();
        Assert.Equal(HttpStatusCode.Redirect, (await client.GetAsync(checkout.GetProperty("redirectUrl").GetString()!)).StatusCode);
        return orderId;
    }

    [Fact]
    public async Task Live_class_limits_seats_and_confirms_automatically_when_minimum_reached()
    {
        var courseId = NewClassCourse(CourseDeliveryMode.LiveOnline);
        var instructor = await app.LoginAsync(Instructor);

        // Hạn đăng ký phải trước khai giảng; tối thiểu không lớn hơn sĩ số
        Assert.Equal(HttpStatusCode.BadRequest, (await instructor.PostAsJsonAsync($"/api/instructor/courses/{courseId}/classes", ClassBody("Sai", 2, 3))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await instructor.PostAsJsonAsync($"/api/instructor/courses/{courseId}/classes", ClassBody("Tại chỗ", 2, 1, platform: "InPerson"))).StatusCode);
        var cls = await (await instructor.PostAsJsonAsync($"/api/instructor/courses/{courseId}/classes", ClassBody("K01 tối 3-5", 2, 2))).OkJsonAsync();
        var classId = cls.GetProperty("summary").GetProperty("id").GetGuid();
        Assert.Equal("Open", cls.GetProperty("summary").GetProperty("status").GetString());

        // Tạo nhanh 6 buổi vào thứ 3 và thứ 5
        var gen = await (await instructor.PostAsJsonAsync($"/api/instructor/classes/{classId}/sessions/generate", new
        {
            firstStartsAt = DateTime.UtcNow.AddDays(10), count = 6, weekdays = new[] { 2, 4 }, durationMinutes = 90, titlePrefix = "Buổi",
            meetingUrl = "https://zoom.us/j/123456789", meetingId = "123 456 789", passcode = "edv2026",
        })).OkJsonAsync();
        Assert.Equal(6, gen.GetProperty("created").GetInt32());

        // Trang công khai hiện hình thức và danh sách lớp
        var detail = await (await app.Anonymous().GetAsync($"/api/courses/lop-truc-tuyen-{courseId:N}")).OkJsonAsync();
        Assert.Equal("LiveOnline", detail.GetProperty("deliveryMode").GetString());
        var listed = detail.GetProperty("classes").EnumerateArray().Single();
        Assert.Equal(2, listed.GetProperty("seatsLeft").GetInt32());
        Assert.Equal(6, listed.GetProperty("sessionCount").GetInt32());
        Assert.True(listed.GetProperty("isRegistrationOpen").GetBoolean());

        // Bắt buộc chọn lớp
        var (s1, s1Id) = await NewStudentAsync("Học Viên Lớp Một");
        Assert.Equal(HttpStatusCode.BadRequest, (await s1.PostAsJsonAsync("/api/orders", new { courseIds = new[] { courseId } })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await s1.PostAsJsonAsync("/api/cart/items", new { courseId })).StatusCode);
        (await s1.PostAsJsonAsync("/api/cart/items", new { courseId, classId })).EnsureSuccessStatusCode();
        var cart = await (await s1.GetAsync("/api/cart")).OkJsonAsync();
        Assert.Equal("K01 tối 3-5", cart.GetProperty("items")[0].GetProperty("className").GetString());

        // Mua từ giỏ: ghi danh vào lớp, lớp vẫn đang tuyển sinh (1/2)
        var o1 = await (await s1.PostAsJsonAsync("/api/orders", new { fromCart = true })).OkJsonAsync();
        Assert.Equal("K01 tối 3-5", o1.GetProperty("items")[0].GetProperty("className").GetString());
        var c1 = await (await s1.PostAsJsonAsync($"/api/payments/orders/{o1.GetProperty("id").GetGuid()}/checkout", new { provider = "Test" })).OkJsonAsync();
        await s1.GetAsync(c1.GetProperty("redirectUrl").GetString()!);
        Assert.Equal(classId, app.Db(db => db.Enrollments.First(e => e.UserId == s1Id && e.CourseId == courseId).ClassId));
        Assert.Equal(ClassStatus.Open, app.Db(db => db.CourseClasses.First(c => c.Id == classId).Status));

        // Học viên thứ hai → đủ tối thiểu, lớp tự xác nhận mở và báo cho học viên
        var (s2, _) = await NewStudentAsync("Học Viên Lớp Hai");
        await BuyAsync(s2, courseId, classId);
        Assert.Equal(ClassStatus.Confirmed, app.Db(db => db.CourseClasses.First(c => c.Id == classId).Status));
        Assert.True(app.Db(db => db.Notifications.Any(n => n.UserId == s1Id && n.Title == "Lớp học đã được xác nhận mở")));

        // Lớp đã đủ sĩ số → học viên thứ ba bị từ chối
        var (s3, _) = await NewStudentAsync("Học Viên Lớp Ba");
        var full = await s3.PostAsJsonAsync("/api/orders", new { courseIds = new[] { courseId }, classIds = new Dictionary<Guid, Guid> { [courseId] = classId } });
        Assert.Equal(HttpStatusCode.Conflict, full.StatusCode);
        Assert.Contains("đã đủ 2 học viên", await full.Content.ReadAsStringAsync());

        // Học viên xem lịch học: chưa đến giờ thì không vào lớp được, link không lộ ra
        var mine = await (await s1.GetAsync($"/api/learning/courses/{courseId}/class")).OkJsonAsync();
        Assert.Equal(6, mine.GetProperty("sessions").GetArrayLength());
        Assert.Equal(5, mine.GetProperty("requiredToComplete").GetInt32());   // 80% của 6 buổi
        var firstSession = mine.GetProperty("sessions")[0];
        Assert.Equal("upcoming", firstSession.GetProperty("state").GetString());
        // Học viên đã thanh toán thấy sẵn link phòng học, mã phòng, mật khẩu; điểm danh chỉ khi bấm "Vào lớp" trong giờ học
        Assert.Equal("https://zoom.us/j/123456789", firstSession.GetProperty("meetingUrl").GetString());
        Assert.Equal("edv2026", firstSession.GetProperty("passcode").GetString());
        Assert.False(string.IsNullOrEmpty(mine.GetProperty("enrollment").GetProperty("orderCode").GetString()));
        Assert.Equal(600_000, mine.GetProperty("enrollment").GetProperty("paidAmount").GetDecimal());
        Assert.Contains(mine.GetProperty("notices").EnumerateArray(), n => n.GetProperty("title").GetString() == "Lớp học đã được xác nhận mở");
        Assert.Equal(60, mine.GetProperty("reminders").GetProperty("soonReminderMinutes").GetInt32());

        // Lịch .ics để thêm vào lịch cá nhân
        var ics = await s1.GetStringAsync($"/api/learning/courses/{courseId}/class/calendar.ics");
        Assert.StartsWith("BEGIN:VCALENDAR", ics);
        Assert.Equal(6, ics.Split("BEGIN:VEVENT").Length - 1);
        Assert.Contains("https://zoom.us/j/123456789", ics);

        // Giảng viên gửi thông báo cho cả lớp → hiện trong mục thông báo của lớp
        Assert.Equal(HttpStatusCode.BadRequest, (await instructor.PostAsJsonAsync($"/api/instructor/classes/{classId}/announcements", new { title = "", message = "x", sendEmail = false })).StatusCode);
        var sent = await (await instructor.PostAsJsonAsync($"/api/instructor/classes/{classId}/announcements",
            new { title = "Chuẩn bị buổi 1", message = "Các bạn cài Zoom và chuẩn bị micro trước buổi học.", sendEmail = true })).OkJsonAsync();
        Assert.Equal(2, sent.GetProperty("recipients").GetInt32());
        var after = await (await s1.GetAsync($"/api/learning/courses/{courseId}/class")).OkJsonAsync();
        Assert.Contains(after.GetProperty("notices").EnumerateArray(), n => n.GetProperty("title").GetString() == "[K01 tối 3-5] Chuẩn bị buổi 1");
        Assert.Contains(app.Emails.All, m => m.Subject.Contains("Chuẩn bị buổi 1"));

        // Buổi học bắt đầu sau 30 phút → nhắc "sắp đến giờ học"
        app.Db(db =>
        {
            db.ClassSessions.First(x => x.Id == firstSession.GetProperty("id").GetGuid()).StartsAt = DateTime.UtcNow.AddMinutes(30);
            return db.SaveChanges();
        });
        var admin = await app.LoginAsync("admin@eduviet.local");
        (await admin.PostAsync("/api/admin/system/jobs/class-lifecycle/run", null)).EnsureSuccessStatusCode();
        Assert.True(app.Db(db => db.Notifications.Any(n => n.UserId == s1Id && n.Title == "Sắp đến giờ học")));
        Assert.Equal(HttpStatusCode.Conflict, (await s1.PostAsync($"/api/learning/sessions/{firstSession.GetProperty("id").GetGuid()}/join", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await s3.PostAsync($"/api/learning/sessions/{firstSession.GetProperty("id").GetGuid()}/join", null)).StatusCode);
    }

    [Fact]
    public async Task Joining_live_session_records_attendance_and_counts_toward_progress()
    {
        var courseId = NewClassCourse(CourseDeliveryMode.LiveOnline, price: 0);
        var instructor = await app.LoginAsync(Instructor);
        var classId = (await (await instructor.PostAsJsonAsync($"/api/instructor/courses/{courseId}/classes", ClassBody("K02", 10, 1))).OkJsonAsync())
            .GetProperty("summary").GetProperty("id").GetGuid();
        var live = await (await instructor.PostAsJsonAsync($"/api/instructor/classes/{classId}/sessions", new
        {
            title = "Buổi 1: Khai giảng", description = (string?)null, startsAt = DateTime.UtcNow.AddMinutes(5), durationMinutes = 90,
            meetingUrl = "https://meet.google.com/abc-defg-hij", meetingId = (string?)null, passcode = (string?)null, recordingUrl = (string?)null, isRequired = true,
        })).OkJsonAsync();
        var future = await (await instructor.PostAsJsonAsync($"/api/instructor/classes/{classId}/sessions", new
        {
            title = "Buổi 2", description = (string?)null, startsAt = DateTime.UtcNow.AddDays(3), durationMinutes = 90,
            meetingUrl = "https://meet.google.com/abc-defg-hij", meetingId = (string?)null, passcode = (string?)null, recordingUrl = (string?)null, isRequired = true,
        })).OkJsonAsync();

        var (student, userId) = await NewStudentAsync("Học Viên Vào Lớp");
        await BuyAsync(student, courseId, classId);   // khóa 0đ: hoàn tất ngay
        var enrollmentId = app.Db(db => db.Enrollments.First(e => e.UserId == userId && e.CourseId == courseId).Id);

        // Vào lớp trong khung giờ: nhận link và được điểm danh tự động
        var join = await (await student.PostAsync($"/api/learning/sessions/{live.GetProperty("id").GetGuid()}/join", null)).OkJsonAsync();
        Assert.Equal("https://meet.google.com/abc-defg-hij", join.GetProperty("meetingUrl").GetString());
        Assert.True(app.Db(db => db.SessionAttendances.Any(a => a.EnrollmentId == enrollmentId)));
        Assert.Equal(50, app.Db(db => db.Enrollments.First(e => e.Id == enrollmentId).ProgressPercent));

        // Giảng viên điểm danh thủ công buổi chưa diễn ra → bị chặn; xem danh sách lớp có điểm danh
        Assert.Equal(HttpStatusCode.Conflict, (await instructor.PutAsJsonAsync($"/api/instructor/sessions/{future.GetProperty("id").GetGuid()}/attendance",
            new { enrollmentId, present = true })).StatusCode);
        var classes = await (await instructor.GetAsync($"/api/instructor/courses/{courseId}/classes")).OkJsonAsync();
        var roster = classes[0].GetProperty("students").EnumerateArray().Single();
        Assert.Equal(1, roster.GetProperty("attendedRequired").GetInt32());

        // Buổi 2 diễn ra, lớp kết thúc → đủ 80% buổi học → hoàn thành khóa học
        app.Db(db =>
        {
            db.ClassSessions.First(s => s.Id == future.GetProperty("id").GetGuid()).StartsAt = DateTime.UtcNow.AddMinutes(-20);
            return db.SaveChanges();
        });
        (await instructor.PutAsJsonAsync($"/api/instructor/sessions/{future.GetProperty("id").GetGuid()}/attendance", new { enrollmentId, present = true })).EnsureSuccessStatusCode();
        app.Db(db =>
        {
            var c = db.CourseClasses.First(x => x.Id == classId);
            c.StartDate = DateTime.UtcNow.AddDays(-30);
            c.EndDate = DateTime.UtcNow.AddMinutes(-1);
            c.Status = ClassStatus.Ongoing;
            return db.SaveChanges();
        });
        var admin = await app.LoginAsync("admin@eduviet.local");
        (await admin.PostAsync("/api/admin/system/jobs/class-lifecycle/run", null)).EnsureSuccessStatusCode();
        Assert.Equal(ClassStatus.Completed, app.Db(db => db.CourseClasses.First(c => c.Id == classId).Status));
        Assert.Equal(EnrollmentStatus.Completed, app.Db(db => db.Enrollments.First(e => e.Id == enrollmentId).Status));
    }

    [Fact]
    public async Task Class_below_minimum_at_deadline_is_cancelled_with_refund_request_and_student_can_transfer()
    {
        var courseId = NewClassCourse(CourseDeliveryMode.Blended);
        var instructor = await app.LoginAsync(Instructor);
        var strictId = (await (await instructor.PostAsJsonAsync($"/api/instructor/courses/{courseId}/classes", ClassBody("K03 cần 5 người", 20, 5, runAnyway: false))).OkJsonAsync())
            .GetProperty("summary").GetProperty("id").GetGuid();
        var flexibleId = (await (await instructor.PostAsJsonAsync($"/api/instructor/courses/{courseId}/classes", ClassBody("K04 vẫn mở", 20, 5, runAnyway: true, startInDays: 20))).OkJsonAsync())
            .GetProperty("summary").GetProperty("id").GetGuid();
        var spareId = (await (await instructor.PostAsJsonAsync($"/api/instructor/courses/{courseId}/classes", ClassBody("K05 dự phòng", 20, 1, startInDays: 30))).OkJsonAsync())
            .GetProperty("summary").GetProperty("id").GetGuid();

        var (a, aId) = await NewStudentAsync("Học Viên Lớp Hủy");
        var orderId = await BuyAsync(a, courseId, strictId);
        var (b, bId) = await NewStudentAsync("Học Viên Lớp Mở");
        // B mua khóa khác cùng hình thức không được: một học viên chỉ một lớp mỗi khóa → dùng khóa riêng để kiểm tra lớp "vẫn mở"
        var courseB = NewClassCourse(CourseDeliveryMode.LiveOnline);
        var flexB = (await (await instructor.PostAsJsonAsync($"/api/instructor/courses/{courseB}/classes", ClassBody("K06 vẫn mở", 20, 5, runAnyway: true))).OkJsonAsync())
            .GetProperty("summary").GetProperty("id").GetGuid();
        await BuyAsync(b, courseB, flexB);

        // Hết hạn đăng ký
        app.Db(db =>
        {
            foreach (var c in db.CourseClasses.Where(c => c.Id == strictId || c.Id == flexB)) c.RegistrationDeadline = DateTime.UtcNow.AddMinutes(-5);
            return db.SaveChanges();
        });
        var admin = await app.LoginAsync("admin@eduviet.local");
        var run = await (await admin.PostAsync("/api/admin/system/jobs/class-lifecycle/run", null)).OkJsonAsync();
        Assert.Contains("hủy", run.GetProperty("message").GetString());

        Assert.Equal(ClassStatus.Cancelled, app.Db(db => db.CourseClasses.First(c => c.Id == strictId).Status));
        Assert.Equal(ClassStatus.Confirmed, app.Db(db => db.CourseClasses.First(c => c.Id == flexB).Status));
        Assert.True(app.Db(db => db.RefundRequests.Any(r => r.OrderId == orderId && r.Status == RefundRequestStatus.Pending)));
        Assert.True(app.Db(db => db.Notifications.Any(n => n.UserId == aId && n.Title == "Lớp học bị hủy")));
        Assert.True(app.Db(db => db.Notifications.Any(n => n.UserId == bId && n.Title == "Lớp học đã được xác nhận mở")));

        // Lớp đã hủy không nhận đăng ký; học viên chọn chuyển sang lớp khác thay cho hoàn tiền
        var mine = await (await a.GetAsync($"/api/learning/courses/{courseId}/class")).OkJsonAsync();
        Assert.True(mine.GetProperty("canTransfer").GetBoolean());
        Assert.Contains(mine.GetProperty("transferOptions").EnumerateArray(), o => o.GetProperty("id").GetGuid() == spareId);
        Assert.Equal(HttpStatusCode.Conflict, (await a.PostAsJsonAsync($"/api/learning/courses/{courseId}/class/transfer", new { classId = strictId })).StatusCode);
        (await a.PostAsJsonAsync($"/api/learning/courses/{courseId}/class/transfer", new { classId = spareId })).EnsureSuccessStatusCode();
        Assert.Equal(spareId, app.Db(db => db.Enrollments.First(e => e.UserId == aId && e.CourseId == courseId).ClassId));
        Assert.Equal(RefundRequestStatus.Rejected, app.Db(db => db.RefundRequests.First(r => r.OrderId == orderId).Status));
        Assert.Equal(ClassStatus.Confirmed, app.Db(db => db.CourseClasses.First(c => c.Id == spareId).Status));   // tối thiểu 1 → mở ngay
        Assert.Equal(ClassStatus.Open, app.Db(db => db.CourseClasses.First(c => c.Id == flexibleId).Status));

        // Admin xem danh sách lớp
        var list = await (await admin.GetAsync("/api/admin/classes?keyword=K0&pageSize=100")).OkJsonAsync();
        Assert.Contains(list.GetProperty("items").EnumerateArray(), c => c.GetProperty("id").GetGuid() == strictId && c.GetProperty("status").GetString() == "Cancelled");
    }

    [Fact]
    public async Task Self_paced_course_cannot_have_classes_and_class_course_needs_class_before_review()
    {
        var instructor = await app.LoginAsync(Instructor);
        var selfPaced = app.Db(db => db.Courses.First(c => c.Slug == "sql-server-cho-lap-trinh-vien").Id);
        Assert.Equal(HttpStatusCode.Conflict, (await instructor.PostAsJsonAsync($"/api/instructor/courses/{selfPaced}/classes", ClassBody("Không hợp lệ", 10, 1))).StatusCode);

        var draftId = Guid.NewGuid();
        app.Db(db =>
        {
            db.Courses.Add(new Course
            {
                Id = draftId, InstructorId = db.Users.First(u => u.Email == Instructor).Id, CategoryId = db.Categories.First().Id, Title = "Lớp IELTS buổi tối",
                Slug = $"lop-ielts-{draftId:N}", ShortDescription = "Ngắn", Description = "<p>Chi tiết</p>", ThumbnailUrl = "https://example.com/a.png",
                Price = 1_000_000, DeliveryMode = CourseDeliveryMode.LiveOnline, Status = CourseStatus.Draft, CreatedAt = DateTime.UtcNow,
            });
            return db.SaveChanges();
        });
        var noClass = await instructor.PostAsync($"/api/instructor/courses/{draftId}/submit", null);
        Assert.Equal(HttpStatusCode.BadRequest, noClass.StatusCode);
        Assert.Contains("ít nhất một lớp học", await noClass.Content.ReadAsStringAsync());
        (await instructor.PostAsJsonAsync($"/api/instructor/courses/{draftId}/classes", ClassBody("K01", 15, 5))).EnsureSuccessStatusCode();
        (await instructor.PostAsync($"/api/instructor/courses/{draftId}/submit", null)).EnsureSuccessStatusCode();

        // Lọc theo hình thức
        var live = await (await app.Anonymous().GetAsync("/api/courses?mode=LiveOnline&pageSize=50")).OkJsonAsync();
        Assert.All(live.GetProperty("items").EnumerateArray(), c => Assert.Equal("LiveOnline", c.GetProperty("deliveryMode").GetString()));
    }

    [Fact]
    public async Task Admin_manages_classes_stats_at_risk_manual_enroll_move_and_attendance_setting()
    {
        var courseId = NewClassCourse(CourseDeliveryMode.LiveOnline);
        var instructor = await app.LoginAsync(Instructor);
        var riskyId = (await (await instructor.PostAsJsonAsync($"/api/instructor/courses/{courseId}/classes", ClassBody("A01 sắp hết hạn", 10, 5, startInDays: 3))).OkJsonAsync())
            .GetProperty("summary").GetProperty("id").GetGuid();
        var otherId = (await (await instructor.PostAsJsonAsync($"/api/instructor/courses/{courseId}/classes", ClassBody("A02 lớp sau", 10, 1, startInDays: 20))).OkJsonAsync())
            .GetProperty("summary").GetProperty("id").GetGuid();
        var admin = await app.LoginAsync("admin@eduviet.local");

        // Thống kê và lọc lớp có nguy cơ không đủ học viên
        var stats = await (await admin.GetAsync("/api/admin/classes/stats")).OkJsonAsync();
        Assert.True(stats.GetProperty("atRisk").GetInt32() >= 1);
        Assert.Equal(80, stats.GetProperty("minAttendancePercent").GetInt32());
        var risky = await (await admin.GetAsync("/api/admin/classes?atRisk=true&pageSize=100")).OkJsonAsync();
        Assert.Contains(risky.GetProperty("items").EnumerateArray(), c => c.GetProperty("id").GetGuid() == riskyId);
        Assert.DoesNotContain(risky.GetProperty("items").EnumerateArray(), c => c.GetProperty("id").GetGuid() == otherId);
        var live = await (await admin.GetAsync("/api/admin/classes?mode=LiveOnline&pageSize=100")).OkJsonAsync();
        Assert.All(live.GetProperty("items").EnumerateArray(), c => Assert.Equal("LiveOnline", c.GetProperty("deliveryMode").GetString()));

        // Cấp quyền học thủ công: khóa theo lớp bắt buộc chọn lớp
        var (student, userId) = await NewStudentAsync("Học Viên Admin Xếp Lớp");
        var email = app.Db(db => db.Users.First(u => u.Id == userId).Email!);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/learning/enrollments", new { email, courseId, reason = "Học bổng của trung tâm" })).StatusCode);
        (await admin.PostAsJsonAsync("/api/admin/learning/enrollments", new { email, courseId, reason = "Học bổng của trung tâm", classId = riskyId })).EnsureSuccessStatusCode();
        var enrollmentId = app.Db(db => db.Enrollments.First(e => e.UserId == userId && e.CourseId == courseId).Id);

        // Admin chuyển lớp; lớp đích tối thiểu 1 → tự xác nhận mở; chi tiết tiến độ có thông tin lớp
        (await admin.PostAsJsonAsync($"/api/admin/learning/enrollments/{enrollmentId}/class", new { classId = otherId, reason = "Học viên xin học lớp sau" })).EnsureSuccessStatusCode();
        Assert.Equal(otherId, app.Db(db => db.Enrollments.First(e => e.Id == enrollmentId).ClassId));
        Assert.Equal(ClassStatus.Confirmed, app.Db(db => db.CourseClasses.First(c => c.Id == otherId).Status));
        var detail = await (await admin.GetAsync($"/api/admin/learning/enrollments/{enrollmentId}")).OkJsonAsync();
        Assert.Equal("A02 lớp sau", detail.GetProperty("class").GetProperty("name").GetString());
        Assert.Equal("A02 lớp sau", detail.GetProperty("summary").GetProperty("className").GetString());
        Assert.Contains(detail.GetProperty("class").GetProperty("otherClasses").EnumerateArray(), c => c.GetProperty("id").GetGuid() == riskyId);
        Assert.Contains(detail.GetProperty("timeline").EnumerateArray(), t => t.GetProperty("title").GetString()!.Contains("Chuyển từ lớp"));

        // Admin thao tác trên lớp như giảng viên: xác nhận mở, hủy lớp
        (await admin.PostAsync($"/api/instructor/classes/{riskyId}/confirm", null)).EnsureSuccessStatusCode();
        (await admin.PostAsJsonAsync($"/api/instructor/classes/{riskyId}/cancel", new { reason = "Giảng viên ốm, lùi sang đợt sau" })).EnsureSuccessStatusCode();
        Assert.Equal(ClassStatus.Cancelled, app.Db(db => db.CourseClasses.First(c => c.Id == riskyId).Status));

        // Cài đặt tỷ lệ điểm danh có hiệu lực ngay
        (await admin.PutAsJsonAsync("/api/admin/settings", new { values = new Dictionary<string, string?> { ["Classes:MinAttendancePercent"] = "50" } })).EnsureSuccessStatusCode();
        try
        {
            app.Db(db =>
            {
                for (var i = 0; i < 4; i++)
                    db.ClassSessions.Add(new ClassSession { ClassId = otherId, Title = $"Buổi {i + 1}", StartsAt = DateTime.UtcNow.AddDays(21 + i), DurationMinutes = 60 });
                return db.SaveChanges();
            });
            var mine = await (await student.GetAsync($"/api/learning/courses/{courseId}/class")).OkJsonAsync();
            Assert.Equal(2, mine.GetProperty("requiredToComplete").GetInt32());   // 50% của 4 buổi
        }
        finally
        {
            (await admin.PutAsJsonAsync("/api/admin/settings", new { values = new Dictionary<string, string?> { ["Classes:MinAttendancePercent"] = null } })).EnsureSuccessStatusCode();
        }
    }
}
