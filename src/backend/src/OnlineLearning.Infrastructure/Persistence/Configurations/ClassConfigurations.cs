using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OnlineLearning.Domain.Entities;
using OnlineLearning.Domain.Enums;

namespace OnlineLearning.Infrastructure.Persistence.Configurations;

public class CourseClassConfiguration : IEntityTypeConfiguration<CourseClass>
{
    public void Configure(EntityTypeBuilder<CourseClass> b)
    {
        b.ToTable("CourseClasses", t =>
        {
            t.HasCheckConstraint("CK_CourseClasses_Capacity", "[Capacity] > 0 AND [MinStudents] >= 1 AND [MinStudents] <= [Capacity]");
            t.HasCheckConstraint("CK_CourseClasses_Dates", "[EndDate] >= [StartDate]");
        });
        b.Property(x => x.Name).HasMaxLength(150).IsRequired();
        b.Property(x => x.ScheduleNote).HasMaxLength(300);
        b.Property(x => x.Location).HasMaxLength(300);
        b.Property(x => x.CancelReason).HasMaxLength(500);
        b.Property(x => x.Status).HasDefaultValue(ClassStatus.Open).HasSentinel(ClassStatus.Open);
        b.HasIndex(x => new { x.CourseId, x.StartDate });
        b.HasIndex(x => new { x.Status, x.RegistrationDeadline });
        b.HasOne(x => x.Course).WithMany(c => c.Classes).HasForeignKey(x => x.CourseId).OnDelete(DeleteBehavior.Cascade);
    }
}

public class ClassSessionConfiguration : IEntityTypeConfiguration<ClassSession>
{
    public void Configure(EntityTypeBuilder<ClassSession> b)
    {
        b.ToTable("ClassSessions", t => t.HasCheckConstraint("CK_ClassSessions_Duration", "[DurationMinutes] BETWEEN 15 AND 600"));
        b.Property(x => x.Title).HasMaxLength(200).IsRequired();
        b.Property(x => x.Description).HasMaxLength(1000);
        b.Property(x => x.MeetingUrl).HasMaxLength(500);
        b.Property(x => x.MeetingId).HasMaxLength(100);
        b.Property(x => x.Passcode).HasMaxLength(50);
        b.Property(x => x.RecordingUrl).HasMaxLength(500);
        b.HasIndex(x => new { x.ClassId, x.StartsAt });
        b.HasIndex(x => x.StartsAt);
        b.HasOne(x => x.Class).WithMany(c => c.Sessions).HasForeignKey(x => x.ClassId).OnDelete(DeleteBehavior.Cascade);
    }
}

public class SessionAttendanceConfiguration : IEntityTypeConfiguration<SessionAttendance>
{
    public void Configure(EntityTypeBuilder<SessionAttendance> b)
    {
        b.ToTable("SessionAttendances");
        b.HasIndex(x => new { x.SessionId, x.EnrollmentId }).IsUnique();
        b.HasIndex(x => x.EnrollmentId);
        b.HasOne(x => x.Session).WithMany(s => s.Attendances).HasForeignKey(x => x.SessionId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.Enrollment).WithMany().HasForeignKey(x => x.EnrollmentId).OnDelete(DeleteBehavior.NoAction);
    }
}
