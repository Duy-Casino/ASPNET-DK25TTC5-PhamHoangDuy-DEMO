using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OnlineLearning.API.Common;
using OnlineLearning.Application.Common.Models;
using OnlineLearning.Application.Features.Classes;
using OnlineLearning.Domain.Constants;

namespace OnlineLearning.API.Controllers;

/// <summary>Danh sách lớp còn nhận đăng ký của một khóa học (công khai).</summary>
[Route("api/courses/{courseId:guid}/classes")]
public sealed class CourseClassesController(IClassService service) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ClassSummaryDto>>> List(Guid courseId, CancellationToken ct) => Ok(await service.ListForCourseAsync(courseId, ct));
}

/// <summary>Học viên: lịch học của lớp mình, vào phòng học (tự điểm danh), chuyển lớp.</summary>
[Route("api/learning")]
[Authorize]
public sealed class LearnerClassesController(IClassService service) : ApiControllerBase
{
    [HttpGet("courses/{courseId:guid}/class")]
    public async Task<IActionResult> MyClass(Guid courseId, CancellationToken ct) => FromResult(await service.GetMyClassAsync(User.GetUserId(), courseId, ct));

    [HttpPost("sessions/{sessionId:guid}/join")]
    public async Task<IActionResult> Join(Guid sessionId, CancellationToken ct) => FromResult(await service.JoinAsync(User.GetUserId(), sessionId, ct));

    /// <summary>Tải lịch học của lớp (.ics) để thêm vào Google Calendar, Outlook, lịch điện thoại.</summary>
    [HttpGet("courses/{courseId:guid}/class/calendar.ics")]
    public async Task<IActionResult> Calendar(Guid courseId, CancellationToken ct)
    {
        var r = await service.CalendarAsync(User.GetUserId(), courseId, ct);
        return r.IsFailure ? Problem(r.Error!) : File(System.Text.Encoding.UTF8.GetBytes(r.Value!), "text/calendar; charset=utf-8", "lich-hoc.ics");
    }

    [HttpPost("courses/{courseId:guid}/class/transfer")]
    public async Task<IActionResult> Transfer(Guid courseId, TransferClassRequest request, CancellationToken ct) =>
        FromResult(await service.TransferAsync(User.GetUserId(), courseId, request.ClassId, ct));
}

/// <summary>Giảng viên (chủ khóa học) hoặc Admin quản lý lớp, buổi học, điểm danh.</summary>
[Route("api/instructor")]
[Authorize(Roles = $"{Roles.Instructor},{Roles.Admin}")]
public sealed class InstructorClassesController(IClassService service) : ApiControllerBase
{
    [HttpGet("courses/{courseId:guid}/classes")]
    public async Task<IActionResult> List(Guid courseId, CancellationToken ct) => FromResult(await service.ListManagedAsync(courseId, ct));

    [HttpPost("courses/{courseId:guid}/classes")]
    public async Task<IActionResult> Create(Guid courseId, SaveClassRequest request, CancellationToken ct) => FromResult(await service.CreateClassAsync(courseId, request, ct));

    [HttpPut("classes/{classId:guid}")]
    public async Task<IActionResult> Update(Guid classId, SaveClassRequest request, CancellationToken ct) => FromResult(await service.UpdateClassAsync(classId, request, ct));

    [HttpPost("classes/{classId:guid}/confirm")]
    public async Task<IActionResult> Confirm(Guid classId, CancellationToken ct) => FromResult(await service.ConfirmClassAsync(classId, ct));

    [HttpPost("classes/{classId:guid}/cancel")]
    public async Task<IActionResult> Cancel(Guid classId, CancelClassRequest request, CancellationToken ct) => FromResult(await service.CancelClassAsync(classId, request.Reason, ct));

    [HttpPost("classes/{classId:guid}/sessions")]
    public async Task<IActionResult> AddSession(Guid classId, SaveSessionRequest request, CancellationToken ct) => FromResult(await service.AddSessionAsync(classId, request, ct));

    [HttpPost("classes/{classId:guid}/sessions/generate")]
    public async Task<IActionResult> Generate(Guid classId, GenerateSessionsRequest request, CancellationToken ct)
    {
        var r = await service.GenerateSessionsAsync(classId, request, ct);
        return r.IsFailure ? Problem(r.Error!) : Ok(new { created = r.Value });
    }

    [HttpPut("sessions/{sessionId:guid}")]
    public async Task<IActionResult> UpdateSession(Guid sessionId, SaveSessionRequest request, CancellationToken ct) => FromResult(await service.UpdateSessionAsync(sessionId, request, ct));

    [HttpDelete("sessions/{sessionId:guid}")]
    public async Task<IActionResult> DeleteSession(Guid sessionId, CancellationToken ct) => FromResult(await service.DeleteSessionAsync(sessionId, ct));

    [HttpPost("classes/{classId:guid}/announcements")]
    public async Task<IActionResult> Announce(Guid classId, AnnounceClassRequest request, CancellationToken ct)
    {
        var r = await service.AnnounceAsync(classId, request, ct);
        return r.IsFailure ? Problem(r.Error!) : Ok(new { recipients = r.Value });
    }

    [HttpPut("sessions/{sessionId:guid}/attendance")]
    public async Task<IActionResult> Attendance(Guid sessionId, AttendanceRequest request, CancellationToken ct) => FromResult(await service.SetAttendanceAsync(sessionId, request, ct));
}

[Route("api/admin/classes")]
[Authorize(Roles = Roles.Admin)]
public sealed class AdminClassesController(IClassService service) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<AdminClassDto>>> List([FromQuery] AdminClassQuery query, CancellationToken ct) => Ok(await service.ListAdminAsync(query, ct));

    [HttpGet("stats")]
    public async Task<ActionResult<AdminClassStatsDto>> Stats(CancellationToken ct) => Ok(await service.GetAdminStatsAsync(ct));
}
