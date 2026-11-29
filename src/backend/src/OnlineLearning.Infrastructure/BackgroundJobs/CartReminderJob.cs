using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using OnlineLearning.Application.Features.Growth;
using OnlineLearning.Application.Features.Learning;

namespace OnlineLearning.Infrastructure.BackgroundJobs;

/// <summary>Mỗi giờ gửi email nhắc các giỏ hàng bị bỏ quên (xem <see cref="ICartReminderService"/>).</summary>
public sealed class CartReminderJob(IServiceScopeFactory scopeFactory, ILogger<CartReminderJob> logger, Operations.JobStatusRegistry jobs) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromHours(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);
        do
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var sent = await scope.ServiceProvider.GetRequiredService<ICartReminderService>().SendDueRemindersAsync(stoppingToken);
                jobs.Record("cart-reminder", true, $"Đã gửi {sent} email nhắc giỏ hàng");
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Lỗi khi gửi email nhắc giỏ hàng");
                jobs.Record("cart-reminder", false, ex.Message);
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}

/// <summary>Mỗi 6 giờ gửi email nhắc học viên quay lại khóa học bỏ dở (xem <see cref="IStudyReminderService"/>).</summary>
public sealed class StudyReminderJob(IServiceScopeFactory scopeFactory, ILogger<StudyReminderJob> logger, Operations.JobStatusRegistry jobs) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromHours(6);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);
        do
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var sent = await scope.ServiceProvider.GetRequiredService<IStudyReminderService>().SendDueRemindersAsync(stoppingToken);
                jobs.Record("study-reminder", true, $"Đã gửi {sent} email nhắc học");
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Lỗi khi gửi email nhắc học");
                jobs.Record("study-reminder", false, ex.Message);
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}

/// <summary>Mỗi 15 phút: lớp đến hạn đăng ký thì mở hoặc hủy, chuyển trạng thái đang học/kết thúc, nhắc lịch học trước 24 giờ.</summary>
public sealed class ClassLifecycleJob(IServiceScopeFactory scopeFactory, ILogger<ClassLifecycleJob> logger, Operations.JobStatusRegistry jobs) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromMinutes(15);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);
        do
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var message = await scope.ServiceProvider.GetRequiredService<Application.Features.Classes.IClassService>().ProcessLifecycleAsync(stoppingToken);
                jobs.Record("class-lifecycle", true, message);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Lỗi khi xử lý vòng đời lớp học");
                jobs.Record("class-lifecycle", false, ex.Message);
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
