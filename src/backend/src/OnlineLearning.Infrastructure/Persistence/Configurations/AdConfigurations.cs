using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OnlineLearning.Domain.Entities;

namespace OnlineLearning.Infrastructure.Persistence.Configurations;

public class AdBannerConfiguration : IEntityTypeConfiguration<AdBanner>
{
    public void Configure(EntityTypeBuilder<AdBanner> b)
    {
        b.ToTable("AdBanners", t => t.HasCheckConstraint("CK_AdBanners_Priority", "[Priority] >= 0 AND [Priority] <= 100"));
        b.Property(x => x.Title).HasMaxLength(150).IsRequired();
        b.Property(x => x.Advertiser).HasMaxLength(150).IsRequired();
        b.Property(x => x.ImageUrl).HasMaxLength(500).IsRequired();
        b.Property(x => x.AltText).HasMaxLength(250).IsRequired();
        b.Property(x => x.LinkUrl).HasMaxLength(500).IsRequired();
        b.Property(x => x.IsActive).HasDefaultValue(true).HasSentinel(true);
        b.HasIndex(x => new { x.Placement, x.IsActive });
    }
}
