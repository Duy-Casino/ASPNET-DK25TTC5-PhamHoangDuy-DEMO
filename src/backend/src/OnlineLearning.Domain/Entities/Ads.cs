using OnlineLearning.Domain.Common;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Domain.Entities;

/// <summary>Banner quảng cáo của nhãn hàng, đối tác (Admin quản lý, có lịch chạy và thống kê lượt xem, lượt nhấn).</summary>
public class AdBanner : AuditableEntity
{
    /// <summary>Tên chiến dịch (chỉ Admin thấy).</summary>
    public string Title { get; set; } = string.Empty;
    /// <summary>Nhãn hàng, đơn vị quảng cáo (hiện cạnh nhãn "Quảng cáo").</summary>
    public string Advertiser { get; set; } = string.Empty;
    public AdPlacement Placement { get; set; }
    public string ImageUrl { get; set; } = string.Empty;
    /// <summary>Mô tả ảnh cho trình đọc màn hình, đồng thời là nội dung chính của banner.</summary>
    public string AltText { get; set; } = string.Empty;
    /// <summary>Đích đến: https://... hoặc đường dẫn trong trang (/khoa-hoc/...).</summary>
    public string LinkUrl { get; set; } = string.Empty;
    public DateTime? StartsAt { get; set; }
    public DateTime? EndsAt { get; set; }
    /// <summary>Số lớn hiện trước khi nhiều banner cùng vị trí.</summary>
    public int Priority { get; set; }
    public bool IsActive { get; set; } = true;
    public long Impressions { get; set; }
    public long Clicks { get; set; }
}
