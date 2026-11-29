namespace OnlineLearning.Application.Common.Interfaces;

/// <summary>Thông báo vừa được lưu, gửi tới người nhận theo thời gian thực.</summary>
public sealed record PublishedNotification(Guid Id, Guid UserId, string Title, string Message, string Type, string? Link, DateTime CreatedAt);

/// <summary>
/// Đẩy thông báo mới tới trình duyệt người nhận ngay khi được lưu (triển khai bằng SignalR ở tầng API).
/// DbContext gọi sau khi SaveChanges thành công, nên mọi nơi tạo thông báo đều được đẩy realtime mà không cần sửa từng service.
/// </summary>
public interface INotificationPublisher
{
    Task PublishAsync(IReadOnlyList<PublishedNotification> items, CancellationToken ct = default);
}
