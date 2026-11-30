BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130042411_ModerationAndPages'
)
BEGIN
    ALTER TABLE [Users] ADD [ProfileHiddenByAdmin] bit NOT NULL DEFAULT CAST(0 AS bit);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130042411_ModerationAndPages'
)
BEGIN
    ALTER TABLE [Users] ADD [ProfileHiddenReason] nvarchar(300) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130042411_ModerationAndPages'
)
BEGIN
    ALTER TABLE [Messages] ADD [IsHiddenByAdmin] bit NOT NULL DEFAULT CAST(0 AS bit);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130042411_ModerationAndPages'
)
BEGIN
    CREATE TABLE [ContentReports] (
        [Id] uniqueidentifier NOT NULL,
        [ReporterId] uniqueidentifier NOT NULL,
        [TargetType] nvarchar(20) NOT NULL,
        [TargetId] uniqueidentifier NOT NULL,
        [TargetUserId] uniqueidentifier NULL,
        [Reason] varchar(30) NOT NULL,
        [Details] nvarchar(500) NULL,
        [Snapshot] nvarchar(1200) NOT NULL,
        [Link] nvarchar(300) NULL,
        [Status] nvarchar(20) NOT NULL DEFAULT N'Open',
        [AdminNote] nvarchar(500) NULL,
        [ResolvedById] uniqueidentifier NULL,
        [CreatedAt] datetime2 NOT NULL,
        [ResolvedAt] datetime2 NULL,
        CONSTRAINT [PK_ContentReports] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_ContentReports_Users_ReporterId] FOREIGN KEY ([ReporterId]) REFERENCES [Users] ([Id]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130042411_ModerationAndPages'
)
BEGIN
    CREATE TABLE [SitePages] (
        [Id] uniqueidentifier NOT NULL,
        [Slug] varchar(60) NOT NULL,
        [Title] nvarchar(200) NOT NULL,
        [ContentHtml] nvarchar(max) NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        [UpdatedById] uniqueidentifier NULL,
        CONSTRAINT [PK_SitePages] PRIMARY KEY ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130042411_ModerationAndPages'
)
BEGIN
    CREATE INDEX [IX_ContentReports_ReporterId] ON [ContentReports] ([ReporterId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130042411_ModerationAndPages'
)
BEGIN
    CREATE INDEX [IX_ContentReports_Status_CreatedAt] ON [ContentReports] ([Status], [CreatedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130042411_ModerationAndPages'
)
BEGIN
    CREATE INDEX [IX_ContentReports_TargetType_TargetId] ON [ContentReports] ([TargetType], [TargetId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130042411_ModerationAndPages'
)
BEGIN
    CREATE UNIQUE INDEX [IX_SitePages_Slug] ON [SitePages] ([Slug]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130042411_ModerationAndPages'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261130042411_ModerationAndPages', N'10.0.15');
END;

COMMIT;
GO

