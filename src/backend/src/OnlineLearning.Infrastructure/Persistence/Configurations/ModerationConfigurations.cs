using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OnlineLearning.Domain.Entities;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Infrastructure.Persistence.Configurations;

public class ContentReportConfiguration : IEntityTypeConfiguration<ContentReport>
{
    public void Configure(EntityTypeBuilder<ContentReport> b)
    {
        b.ToTable("ContentReports");
        b.Property(x => x.Reason).HasMaxLength(30).IsUnicode(false).IsRequired();
        b.Property(x => x.Details).HasMaxLength(500);
        b.Property(x => x.Snapshot).HasMaxLength(1200).IsRequired();
        b.Property(x => x.Link).HasMaxLength(300);
        b.Property(x => x.AdminNote).HasMaxLength(500);
        b.Property(x => x.Status).HasDefaultValue(ReportStatus.Open).HasSentinel(ReportStatus.Open);
        b.HasIndex(x => new { x.Status, x.CreatedAt });
        b.HasIndex(x => new { x.TargetType, x.TargetId });
        b.HasIndex(x => x.ReporterId);
        b.HasOne(x => x.Reporter).WithMany().HasForeignKey(x => x.ReporterId).OnDelete(DeleteBehavior.Cascade);
    }
}

public class SitePageConfiguration : IEntityTypeConfiguration<SitePage>
{
    public void Configure(EntityTypeBuilder<SitePage> b)
    {
        b.ToTable("SitePages");
        b.Property(x => x.Slug).HasMaxLength(60).IsUnicode(false).IsRequired();
        b.Property(x => x.Title).HasMaxLength(200).IsRequired();
        b.HasIndex(x => x.Slug).IsUnique();
    }
}
