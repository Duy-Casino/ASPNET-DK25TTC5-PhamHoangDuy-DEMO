using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using OnlineLearning.Application.Common.Interfaces;
using OnlineLearning.Application.Common.Models;
using OnlineLearning.Domain.Entities;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Application.Features.Ads;

/// <summary>Cài đặt quảng cáo (mục "Ads"; Admin chỉnh trong Cài đặt, có hiệu lực ngay).</summary>
public sealed class AdOptions
{
    public const string SectionName = "Ads";
    /// <summary>Tắt để ẩn mọi banner trên trang (vẫn quản lý được trong Admin).</summary>
    public bool Enabled { get; set; } = true;
    /// <summary>Hiện hai cột quảng cáo hai bên trang chủ (chỉ trên màn hình rộng từ 1760px).</summary>
    public bool ShowSideRails { get; set; } = true;
}

/// <summary>
/// Giới hạn số banner mỗi vị trí để quảng cáo không lấn át nội dung học:
/// dải lớn trang chủ tối đa 3 (xoay vòng), giữa trang và trong danh sách 1, cột bên 2 (trái, phải).
/// </summary>
public static class AdRules
{
    public static int MaxPerPlacement(AdPlacement p) => p switch
    {
        AdPlacement.HomeHero => 3,
        AdPlacement.SideRail => 2,
        _ => 1,
    };

    /// <summary>Kích thước ảnh khuyến nghị (rộng × cao).</summary>
    public static string RecommendedSize(AdPlacement p) => p switch
    {
        AdPlacement.HomeHero => "1280 × 240",
        AdPlacement.HomeMiddle => "1280 × 200",
        AdPlacement.CatalogInline => "1280 × 160",
        _ => "160 × 600",
    };

    internal static bool IsSafeUrl(string? v) => !string.IsNullOrWhiteSpace(v) && (
        (v.StartsWith('/') && !v.StartsWith("//"))
        || (Uri.TryCreate(v.Trim(), UriKind.Absolute, out var u) && u.Scheme == Uri.UriSchemeHttps));
}

public sealed record PublicAdDto(Guid Id, AdPlacement Placement, string ImageUrl, string AltText, string Advertiser, string LinkUrl, bool IsExternal);

/// <summary>Banner đang chạy theo từng vị trí (đã áp giới hạn số lượng).</summary>
public sealed record PublicAdsDto(IReadOnlyList<PublicAdDto> HomeHero, IReadOnlyList<PublicAdDto> HomeMiddle,
    IReadOnlyList<PublicAdDto> CatalogInline, IReadOnlyList<PublicAdDto> SideRail);

public sealed record AdminAdDto(Guid Id, string Title, string Advertiser, AdPlacement Placement, string ImageUrl, string AltText, string LinkUrl,
    DateTime? StartsAt, DateTime? EndsAt, int Priority, bool IsActive, string State, long Impressions, long Clicks, double ClickRate,
    DateTime CreatedAt, DateTime? UpdatedAt);

public sealed record AdStatsDto(int Running, int Scheduled, int Total, long Impressions, long Clicks, double ClickRate, bool Enabled, bool ShowSideRails);

public sealed record SaveAdRequest(string Title, string Advertiser, AdPlacement Placement, string ImageUrl, string AltText, string LinkUrl,
    DateTime? StartsAt, DateTime? EndsAt, int Priority, bool IsActive);

public sealed record AdImpressionsRequest(IReadOnlyList<Guid> Ids);

public sealed class SaveAdRequestValidator : AbstractValidator<SaveAdRequest>
{
    public SaveAdRequestValidator()
    {
        RuleFor(x => x.Title).Must(t => t is not null && t.Trim().Length >= 2).WithMessage("Nhập tên chiến dịch.").MaximumLength(150);
        RuleFor(x => x.Advertiser).Must(t => t is not null && t.Trim().Length >= 2).WithMessage("Nhập nhãn hàng, đơn vị quảng cáo.").MaximumLength(150);
        RuleFor(x => x.Placement).IsInEnum();
        RuleFor(x => x.ImageUrl).Must(AdRules.IsSafeUrl).WithMessage("Ảnh banner phải là đường dẫn https:// hoặc ảnh đã tải lên.").MaximumLength(500);
        RuleFor(x => x.AltText).Must(t => t is not null && t.Trim().Length >= 5).WithMessage("Mô tả nội dung banner (ít nhất 5 ký tự) cho người dùng trình đọc màn hình.").MaximumLength(250);
        RuleFor(x => x.LinkUrl).Must(AdRules.IsSafeUrl).WithMessage("Liên kết phải bắt đầu bằng https:// hoặc là đường dẫn trong trang (/...).").MaximumLength(500);
        RuleFor(x => x.EndsAt).GreaterThan(x => x.StartsAt).When(x => x.StartsAt is not null && x.EndsAt is not null).WithMessage("Ngày kết thúc phải sau ngày bắt đầu.");
        RuleFor(x => x.Priority).InclusiveBetween(0, 100).WithMessage("Độ ưu tiên từ 0 đến 100.");
    }
}

public interface IAdService
{
    Task<PublicAdsDto> GetActiveAsync(CancellationToken ct = default);
    Task RecordImpressionsAsync(IReadOnlyList<Guid> ids, CancellationToken ct = default);
    /// <summary>Ghi một lượt nhấn và trả về đích đến; null nếu banner không còn chạy.</summary>
    Task<string?> ClickAsync(Guid id, CancellationToken ct = default);

    Task<IReadOnlyList<AdminAdDto>> ListAsync(AdPlacement? placement, CancellationToken ct = default);
    Task<AdStatsDto> StatsAsync(CancellationToken ct = default);
    Task<Result<AdminAdDto>> CreateAsync(SaveAdRequest request, CancellationToken ct = default);
    Task<Result<AdminAdDto>> UpdateAsync(Guid id, SaveAdRequest request, CancellationToken ct = default);
    Task<Result> DeleteAsync(Guid id, CancellationToken ct = default);
}

public sealed class AdService(IAppDbContext db, IDateTimeProvider clock, IOptionsSnapshot<AdOptions> options) : IAdService
{
    private IQueryable<AdBanner> Running(DateTime now) => db.AdBanners.AsNoTracking()
        .Where(a => a.IsActive && (a.StartsAt == null || a.StartsAt <= now) && (a.EndsAt == null || a.EndsAt > now));

    private static PublicAdDto ToPublic(AdBanner a) =>
        new(a.Id, a.Placement, a.ImageUrl, a.AltText, a.Advertiser, a.LinkUrl, !a.LinkUrl.StartsWith('/'));

    public async Task<PublicAdsDto> GetActiveAsync(CancellationToken ct = default)
    {
        var o = options.Value;
        if (!o.Enabled) return new([], [], [], []);
        var all = await Running(clock.UtcNow).OrderByDescending(a => a.Priority).ThenByDescending(a => a.CreatedAt).ToListAsync(ct);
        IReadOnlyList<PublicAdDto> Take(AdPlacement p) =>
            all.Where(a => a.Placement == p).Take(AdRules.MaxPerPlacement(p)).Select(ToPublic).ToList();
        return new(Take(AdPlacement.HomeHero), Take(AdPlacement.HomeMiddle), Take(AdPlacement.CatalogInline),
            o.ShowSideRails ? Take(AdPlacement.SideRail) : []);
    }

    public async Task RecordImpressionsAsync(IReadOnlyList<Guid> ids, CancellationToken ct = default)
    {
        var list = ids.Distinct().Take(10).ToList();
        if (list.Count == 0) return;
        await db.AdBanners.Where(a => list.Contains(a.Id)).ExecuteUpdateAsync(s => s.SetProperty(a => a.Impressions, a => a.Impressions + 1), ct);
    }

    public async Task<string?> ClickAsync(Guid id, CancellationToken ct = default)
    {
        var link = await Running(clock.UtcNow).Where(a => a.Id == id).Select(a => a.LinkUrl).FirstOrDefaultAsync(ct);
        if (link is null) return null;
        await db.AdBanners.Where(a => a.Id == id).ExecuteUpdateAsync(s => s.SetProperty(a => a.Clicks, a => a.Clicks + 1), ct);
        return link;
    }

    private string StateOf(AdBanner a)
    {
        var now = clock.UtcNow;
        if (!a.IsActive) return "Paused";
        if (a.EndsAt is { } end && end <= now) return "Ended";
        if (a.StartsAt is { } start && start > now) return "Scheduled";
        return "Running";
    }

    private static double Rate(long clicks, long views) => views == 0 ? 0 : Math.Round(clicks * 100.0 / views, 2);

    private AdminAdDto ToAdmin(AdBanner a) => new(a.Id, a.Title, a.Advertiser, a.Placement, a.ImageUrl, a.AltText, a.LinkUrl, a.StartsAt, a.EndsAt,
        a.Priority, a.IsActive, StateOf(a), a.Impressions, a.Clicks, Rate(a.Clicks, a.Impressions), a.CreatedAt, a.UpdatedAt);

    public async Task<IReadOnlyList<AdminAdDto>> ListAsync(AdPlacement? placement, CancellationToken ct = default)
    {
        var q = db.AdBanners.AsNoTracking();
        if (placement is { } p) q = q.Where(a => a.Placement == p);
        var list = await q.OrderBy(a => a.Placement).ThenByDescending(a => a.Priority).ThenByDescending(a => a.CreatedAt).ToListAsync(ct);
        return list.Select(ToAdmin).ToList();
    }

    public async Task<AdStatsDto> StatsAsync(CancellationToken ct = default)
    {
        var list = await db.AdBanners.AsNoTracking().ToListAsync(ct);
        var states = list.Select(StateOf).ToList();
        long views = list.Sum(a => a.Impressions), clicks = list.Sum(a => a.Clicks);
        return new(states.Count(s => s == "Running"), states.Count(s => s == "Scheduled"), list.Count, views, clicks, Rate(clicks, views),
            options.Value.Enabled, options.Value.ShowSideRails);
    }

    private void Apply(AdBanner a, SaveAdRequest r)
    {
        a.Title = r.Title.Trim();
        a.Advertiser = r.Advertiser.Trim();
        a.Placement = r.Placement;
        a.ImageUrl = r.ImageUrl.Trim();
        a.AltText = r.AltText.Trim();
        a.LinkUrl = r.LinkUrl.Trim();
        a.StartsAt = r.StartsAt;
        a.EndsAt = r.EndsAt;
        a.Priority = r.Priority;
        a.IsActive = r.IsActive;
    }

    public async Task<Result<AdminAdDto>> CreateAsync(SaveAdRequest request, CancellationToken ct = default)
    {
        var ad = new AdBanner();
        Apply(ad, request);
        db.AdBanners.Add(ad);
        await db.SaveChangesAsync(ct);
        return ToAdmin(ad);
    }

    public async Task<Result<AdminAdDto>> UpdateAsync(Guid id, SaveAdRequest request, CancellationToken ct = default)
    {
        var ad = await db.AdBanners.FirstOrDefaultAsync(a => a.Id == id, ct);
        if (ad is null) return Error.NotFound("Không tìm thấy banner.");
        Apply(ad, request);
        await db.SaveChangesAsync(ct);
        return ToAdmin(ad);
    }

    public async Task<Result> DeleteAsync(Guid id, CancellationToken ct = default)
    {
        var ad = await db.AdBanners.FirstOrDefaultAsync(a => a.Id == id, ct);
        if (ad is null) return Result.Failure(Error.NotFound("Không tìm thấy banner."));
        db.AdBanners.Remove(ad);
        await db.SaveChangesAsync(ct);
        return Result.Success();
    }
}
