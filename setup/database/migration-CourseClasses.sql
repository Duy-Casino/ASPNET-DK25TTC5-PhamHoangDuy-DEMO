BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    ALTER TABLE [OrderItems] ADD [ClassId] uniqueidentifier NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    ALTER TABLE [OrderItems] ADD [ClassName] nvarchar(150) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    ALTER TABLE [Enrollments] ADD [ClassId] uniqueidentifier NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    ALTER TABLE [Courses] ADD [DeliveryMode] nvarchar(20) NOT NULL DEFAULT N'SelfPaced';
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    ALTER TABLE [CartItems] ADD [ClassId] uniqueidentifier NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    CREATE TABLE [CourseClasses] (
        [Id] uniqueidentifier NOT NULL,
        [CourseId] uniqueidentifier NOT NULL,
        [Name] nvarchar(150) NOT NULL,
        [ScheduleNote] nvarchar(300) NULL,
        [StartDate] datetime2 NOT NULL,
        [EndDate] datetime2 NOT NULL,
        [RegistrationDeadline] datetime2 NOT NULL,
        [Capacity] int NOT NULL,
        [MinStudents] int NOT NULL,
        [RunIfBelowMinimum] bit NOT NULL,
        [Platform] nvarchar(20) NOT NULL,
        [Location] nvarchar(300) NULL,
        [Status] nvarchar(20) NOT NULL DEFAULT N'Open',
        [ConfirmedAt] datetime2 NULL,
        [CancelledAt] datetime2 NULL,
        [CancelReason] nvarchar(500) NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NULL,
        CONSTRAINT [PK_CourseClasses] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_CourseClasses_Capacity] CHECK ([Capacity] > 0 AND [MinStudents] >= 1 AND [MinStudents] <= [Capacity]),
        CONSTRAINT [CK_CourseClasses_Dates] CHECK ([EndDate] >= [StartDate]),
        CONSTRAINT [FK_CourseClasses_Courses_CourseId] FOREIGN KEY ([CourseId]) REFERENCES [Courses] ([Id]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    CREATE TABLE [ClassSessions] (
        [Id] uniqueidentifier NOT NULL,
        [ClassId] uniqueidentifier NOT NULL,
        [Title] nvarchar(200) NOT NULL,
        [Description] nvarchar(1000) NULL,
        [StartsAt] datetime2 NOT NULL,
        [DurationMinutes] int NOT NULL,
        [MeetingUrl] nvarchar(500) NULL,
        [MeetingId] nvarchar(100) NULL,
        [Passcode] nvarchar(50) NULL,
        [RecordingUrl] nvarchar(500) NULL,
        [IsRequired] bit NOT NULL,
        [ReminderSentAt] datetime2 NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NULL,
        CONSTRAINT [PK_ClassSessions] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_ClassSessions_Duration] CHECK ([DurationMinutes] BETWEEN 15 AND 600),
        CONSTRAINT [FK_ClassSessions_CourseClasses_ClassId] FOREIGN KEY ([ClassId]) REFERENCES [CourseClasses] ([Id]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    CREATE TABLE [SessionAttendances] (
        [Id] uniqueidentifier NOT NULL,
        [SessionId] uniqueidentifier NOT NULL,
        [EnrollmentId] uniqueidentifier NOT NULL,
        [JoinedAt] datetime2 NOT NULL,
        [MarkedByInstructor] bit NOT NULL,
        CONSTRAINT [PK_SessionAttendances] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_SessionAttendances_ClassSessions_SessionId] FOREIGN KEY ([SessionId]) REFERENCES [ClassSessions] ([Id]) ON DELETE CASCADE,
        CONSTRAINT [FK_SessionAttendances_Enrollments_EnrollmentId] FOREIGN KEY ([EnrollmentId]) REFERENCES [Enrollments] ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    CREATE INDEX [IX_OrderItems_ClassId] ON [OrderItems] ([ClassId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    CREATE INDEX [IX_Enrollments_ClassId] ON [Enrollments] ([ClassId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    CREATE INDEX [IX_Courses_DeliveryMode_Status] ON [Courses] ([DeliveryMode], [Status]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    CREATE INDEX [IX_CartItems_ClassId] ON [CartItems] ([ClassId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    CREATE INDEX [IX_ClassSessions_ClassId_StartsAt] ON [ClassSessions] ([ClassId], [StartsAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    CREATE INDEX [IX_ClassSessions_StartsAt] ON [ClassSessions] ([StartsAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    CREATE INDEX [IX_CourseClasses_CourseId_StartDate] ON [CourseClasses] ([CourseId], [StartDate]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    CREATE INDEX [IX_CourseClasses_Status_RegistrationDeadline] ON [CourseClasses] ([Status], [RegistrationDeadline]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    CREATE INDEX [IX_SessionAttendances_EnrollmentId] ON [SessionAttendances] ([EnrollmentId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    CREATE UNIQUE INDEX [IX_SessionAttendances_SessionId_EnrollmentId] ON [SessionAttendances] ([SessionId], [EnrollmentId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    ALTER TABLE [CartItems] ADD CONSTRAINT [FK_CartItems_CourseClasses_ClassId] FOREIGN KEY ([ClassId]) REFERENCES [CourseClasses] ([Id]) ON DELETE SET NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    ALTER TABLE [Enrollments] ADD CONSTRAINT [FK_Enrollments_CourseClasses_ClassId] FOREIGN KEY ([ClassId]) REFERENCES [CourseClasses] ([Id]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    ALTER TABLE [OrderItems] ADD CONSTRAINT [FK_OrderItems_CourseClasses_ClassId] FOREIGN KEY ([ClassId]) REFERENCES [CourseClasses] ([Id]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129080601_CourseClasses'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261129080601_CourseClasses', N'10.0.15');
END;

COMMIT;
GO

