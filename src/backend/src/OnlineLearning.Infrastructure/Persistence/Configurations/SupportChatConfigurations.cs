using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OnlineLearning.Domain.Entities;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Infrastructure.Persistence.Configurations;

public class SupportChatConfiguration : IEntityTypeConfiguration<SupportChat>
{
    public void Configure(EntityTypeBuilder<SupportChat> b)
    {
        b.ToTable("SupportChats");
        b.Property(x => x.VisitorKey).HasMaxLength(64).IsUnicode(false).IsRequired();
        b.Property(x => x.VisitorName).HasMaxLength(100).IsRequired();
        b.Property(x => x.VisitorContact).HasMaxLength(150);
        b.Property(x => x.PageUrl).HasMaxLength(300);
        b.Property(x => x.LastMessagePreview).HasMaxLength(200);
        b.Property(x => x.Status).HasDefaultValue(SupportChatStatus.Open).HasSentinel(SupportChatStatus.Open);
        b.HasIndex(x => x.VisitorKey).IsUnique();
        b.HasIndex(x => new { x.Status, x.LastMessageAt });
        b.HasIndex(x => x.UserId);
        b.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.SetNull);
        b.HasOne(x => x.AssignedAgent).WithMany().HasForeignKey(x => x.AssignedAgentId).OnDelete(DeleteBehavior.NoAction);
    }
}

public class SupportChatMessageConfiguration : IEntityTypeConfiguration<SupportChatMessage>
{
    public void Configure(EntityTypeBuilder<SupportChatMessage> b)
    {
        b.ToTable("SupportChatMessages");
        b.Property(x => x.Body).HasMaxLength(2000).IsRequired();
        b.HasIndex(x => new { x.ChatId, x.CreatedAt });
        b.HasOne(x => x.Chat).WithMany(x => x.Messages).HasForeignKey(x => x.ChatId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.Agent).WithMany().HasForeignKey(x => x.AgentId).OnDelete(DeleteBehavior.NoAction);
    }
}
