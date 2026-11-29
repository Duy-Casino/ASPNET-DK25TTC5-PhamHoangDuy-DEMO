using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OnlineLearning.API.Common;
using OnlineLearning.Application.Features.Ads;
using OnlineLearning.Domain.Constants;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.API.Controllers;

/// <summary>Banner quảng cáo đang chạy, ghi lượt hiển thị và lượt nhấn.</summary>
[Route("api/ads")]
public sealed class AdsController(IAdService ads) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PublicAdsDto>> Get(CancellationToken ct) => Ok(await ads.GetActiveAsync(ct));

    /// <summary>Ghi lượt hiển thị (client gửi khi banner thật sự lọt vào màn hình, mỗi phiên một lần).</summary>
    [HttpPost("impressions")]
    public async Task<IActionResult> Impressions(AdImpressionsRequest request, CancellationToken ct)
    {
        await ads.RecordImpressionsAsync(request.Ids ?? [], ct);
        return NoContent();
    }

    /// <summary>Ghi lượt nhấn cho banner dẫn tới trang trong EduViet (client tự chuyển trang).</summary>
    [HttpPost("{id:guid}/click")]
    public async Task<IActionResult> TrackClick(Guid id, CancellationToken ct)
    {
        await ads.ClickAsync(id, ct);
        return NoContent();
    }

    /// <summary>Ghi lượt nhấn rồi chuyển tới đích đến của banner (dùng cho liên kết ra ngoài).</summary>
    [HttpGet("{id:guid}/click")]
    public async Task<IActionResult> Click(Guid id, CancellationToken ct)
    {
        var link = await ads.ClickAsync(id, ct);
        return link is null ? Redirect("/") : Redirect(link);
    }
}

[Route("api/admin/ads")]
[Authorize(Roles = Roles.Admin)]
public sealed class AdminAdsController(IAdService ads) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<AdminAdDto>>> List([FromQuery] AdPlacement? placement, CancellationToken ct) =>
        Ok(await ads.ListAsync(placement, ct));

    [HttpGet("stats")]
    public async Task<ActionResult<AdStatsDto>> Stats(CancellationToken ct) => Ok(await ads.StatsAsync(ct));

    [HttpPost]
    public async Task<IActionResult> Create(SaveAdRequest request, CancellationToken ct) => FromResult(await ads.CreateAsync(request, ct));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, SaveAdRequest request, CancellationToken ct) => FromResult(await ads.UpdateAsync(id, request, ct));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) => FromResult(await ads.DeleteAsync(id, ct));
}
