using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OnlineLearning.Domain.Entities;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Infrastructure.Persistence.Configurations;

public class OrganizationConfiguration : IEntityTypeConfiguration<Organization>
{
    public void Configure(EntityTypeBuilder<Organization> b)
    {
        b.ToTable("Organizations", t => t.HasCheckConstraint("CK_Organizations_Share", "[RevenueSharePercent] IS NULL OR ([RevenueSharePercent] >= 0 AND [RevenueSharePercent] <= 100)"));
        b.Property(x => x.Name).HasMaxLength(200).IsRequired();
        b.Property(x => x.Slug).HasMaxLength(220).IsUnicode(false).IsRequired();
        b.Property(x => x.Type).HasConversion<string>().HasMaxLength(30).IsUnicode(false);
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(20).IsUnicode(false)
            .HasDefaultValue(OrganizationStatus.Pending).HasSentinel(OrganizationStatus.Pending);
        b.Property(x => x.ShortDescription).HasMaxLength(300);
        b.Property(x => x.Description).HasMaxLength(4000);
        b.Property(x => x.LogoUrl).HasMaxLength(500);
        b.Property(x => x.CoverUrl).HasMaxLength(500);
        b.Property(x => x.Website).HasMaxLength(300);
        b.Property(x => x.ContactEmail).HasMaxLength(256).IsRequired();
        b.Property(x => x.ContactPhone).HasMaxLength(20).IsUnicode(false);
        b.Property(x => x.Address).HasMaxLength(300);
        b.Property(x => x.TaxCode).HasMaxLength(30).IsUnicode(false);
        b.Property(x => x.RevenueSharePercent).HasPrecision(5, 2);
        b.Property(x => x.AdminNote).HasMaxLength(500);
        b.HasIndex(x => x.Slug).IsUnique();
        b.HasIndex(x => new { x.Status, x.CreatedAt });
        b.HasIndex(x => x.OwnerId);
        b.HasOne(x => x.Owner).WithMany().HasForeignKey(x => x.OwnerId).OnDelete(DeleteBehavior.NoAction);
    }
}

public class OrganizationMemberConfiguration : IEntityTypeConfiguration<OrganizationMember>
{
    public void Configure(EntityTypeBuilder<OrganizationMember> b)
    {
        b.ToTable("OrganizationMembers");
        b.Property(x => x.Role).HasConversion<string>().HasMaxLength(20).IsUnicode(false);
        b.Property(x => x.Title).HasMaxLength(150);
        b.HasIndex(x => new { x.OrganizationId, x.UserId }).IsUnique();
        b.HasIndex(x => x.UserId);
        b.HasOne(x => x.Organization).WithMany(o => o.Members).HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
    }
}

public class OrganizationInvitationConfiguration : IEntityTypeConfiguration<OrganizationInvitation>
{
    public void Configure(EntityTypeBuilder<OrganizationInvitation> b)
    {
        b.ToTable("OrganizationInvitations");
        b.Property(x => x.Email).HasMaxLength(256).IsRequired();
        b.Property(x => x.Role).HasConversion<string>().HasMaxLength(20).IsUnicode(false);
        b.Property(x => x.Message).HasMaxLength(500);
        b.HasIndex(x => new { x.Email, x.AcceptedAt });
        b.HasIndex(x => x.OrganizationId);
        b.HasOne(x => x.Organization).WithMany().HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Cascade);
    }
}
