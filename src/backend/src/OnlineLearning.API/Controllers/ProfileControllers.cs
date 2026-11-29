using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OnlineLearning.API.Common;
using OnlineLearning.Application.Common.Interfaces;
using OnlineLearning.Application.Features.Profiles;

namespace OnlineLearning.API.Controllers;

/// <summary>Hồ sơ năng lực của học viên: khóa học đã hoàn thành, chứng chỉ, thành tích, kỹ năng.</summary>
[Route("api/profiles")]
public sealed class ProfilesController(ILearnerProfileService profiles, ICurrentUser currentUser) : ApiControllerBase
{
    /// <summary>Hồ sơ năng lực của chính mình (kể cả khóa đang học).</summary>
    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> Mine(CancellationToken ct) => FromResult(await profiles.GetMineAsync(User.GetUserId(), ct));

    [Authorize]
    [HttpGet("me/settings")]
    public async Task<IActionResult> Settings(CancellationToken ct) => FromResult(await profiles.GetSettingsAsync(User.GetUserId(), ct));

    [Authorize]
    [HttpPut("me/settings")]
    public async Task<IActionResult> SaveSettings(SaveProfileSettingsRequest request, CancellationToken ct) =>
        FromResult(await profiles.SaveSettingsAsync(User.GetUserId(), request, ct));

    [Authorize]
    [HttpGet("slug-available")]
    public async Task<ActionResult<object>> SlugAvailable([FromQuery] string slug, CancellationToken ct) =>
        Ok(new { available = await profiles.IsSlugAvailableAsync(slug ?? "", User.GetUserId(), ct) });

    /// <summary>Hồ sơ công khai (nhà tuyển dụng, bạn bè xem qua đường dẫn chia sẻ).</summary>
    [HttpGet("{slug}")]
    public async Task<IActionResult> BySlug(string slug, CancellationToken ct) => FromResult(await profiles.GetBySlugAsync(slug, currentUser.UserId, ct));
}
