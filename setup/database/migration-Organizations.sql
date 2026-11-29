BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    DROP INDEX [IX_InstructorPayouts_InstructorId_Open] ON [InstructorPayouts];
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    ALTER TABLE [InstructorPayouts] ADD [OrganizationId] uniqueidentifier NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    ALTER TABLE [InstructorEarnings] ADD [OrganizationId] uniqueidentifier NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    ALTER TABLE [Courses] ADD [OrganizationId] uniqueidentifier NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    CREATE TABLE [Organizations] (
        [Id] uniqueidentifier NOT NULL,
        [Name] nvarchar(200) NOT NULL,
        [Slug] varchar(220) NOT NULL,
        [Type] varchar(30) NOT NULL,
        [Status] varchar(20) NOT NULL DEFAULT 'Pending',
        [ShortDescription] nvarchar(300) NULL,
        [Description] nvarchar(4000) NULL,
        [LogoUrl] nvarchar(500) NULL,
        [CoverUrl] nvarchar(500) NULL,
        [Website] nvarchar(300) NULL,
        [ContactEmail] nvarchar(256) NOT NULL,
        [ContactPhone] varchar(20) NULL,
        [Address] nvarchar(300) NULL,
        [TaxCode] varchar(30) NULL,
        [RevenueSharePercent] decimal(5,2) NULL,
        [OwnerId] uniqueidentifier NOT NULL,
        [AdminNote] nvarchar(500) NULL,
        [ApprovedAt] datetime2 NULL,
        [ProcessedAt] datetime2 NULL,
        [ProcessedById] uniqueidentifier NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NULL,
        CONSTRAINT [PK_Organizations] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_Organizations_Share] CHECK ([RevenueSharePercent] IS NULL OR ([RevenueSharePercent] >= 0 AND [RevenueSharePercent] <= 100)),
        CONSTRAINT [FK_Organizations_Users_OwnerId] FOREIGN KEY ([OwnerId]) REFERENCES [Users] ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    CREATE TABLE [OrganizationInvitations] (
        [Id] uniqueidentifier NOT NULL,
        [OrganizationId] uniqueidentifier NOT NULL,
        [Email] nvarchar(256) NOT NULL,
        [Role] varchar(20) NOT NULL,
        [Message] nvarchar(500) NULL,
        [InvitedById] uniqueidentifier NOT NULL,
        [ExpiresAt] datetime2 NOT NULL,
        [AcceptedAt] datetime2 NULL,
        [DeclinedAt] datetime2 NULL,
        [RevokedAt] datetime2 NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NULL,
        CONSTRAINT [PK_OrganizationInvitations] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_OrganizationInvitations_Organizations_OrganizationId] FOREIGN KEY ([OrganizationId]) REFERENCES [Organizations] ([Id]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    CREATE TABLE [OrganizationMembers] (
        [Id] uniqueidentifier NOT NULL,
        [OrganizationId] uniqueidentifier NOT NULL,
        [UserId] uniqueidentifier NOT NULL,
        [Role] varchar(20) NOT NULL,
        [Title] nvarchar(150) NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NULL,
        CONSTRAINT [PK_OrganizationMembers] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_OrganizationMembers_Organizations_OrganizationId] FOREIGN KEY ([OrganizationId]) REFERENCES [Organizations] ([Id]) ON DELETE CASCADE,
        CONSTRAINT [FK_OrganizationMembers_Users_UserId] FOREIGN KEY ([UserId]) REFERENCES [Users] ([Id]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [IX_InstructorPayouts_InstructorId_Open] ON [InstructorPayouts] ([InstructorId]) WHERE [Status] = ''Requested'' AND [OrganizationId] IS NULL');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [IX_InstructorPayouts_OrganizationId_Open] ON [InstructorPayouts] ([OrganizationId]) WHERE [Status] = ''Requested'' AND [OrganizationId] IS NOT NULL');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    CREATE INDEX [IX_InstructorEarnings_OrganizationId_AvailableAt] ON [InstructorEarnings] ([OrganizationId], [AvailableAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    CREATE INDEX [IX_Courses_OrganizationId_Status] ON [Courses] ([OrganizationId], [Status]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    CREATE INDEX [IX_OrganizationInvitations_Email_AcceptedAt] ON [OrganizationInvitations] ([Email], [AcceptedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    CREATE INDEX [IX_OrganizationInvitations_OrganizationId] ON [OrganizationInvitations] ([OrganizationId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    CREATE UNIQUE INDEX [IX_OrganizationMembers_OrganizationId_UserId] ON [OrganizationMembers] ([OrganizationId], [UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    CREATE INDEX [IX_OrganizationMembers_UserId] ON [OrganizationMembers] ([UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    CREATE INDEX [IX_Organizations_OwnerId] ON [Organizations] ([OwnerId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Organizations_Slug] ON [Organizations] ([Slug]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    CREATE INDEX [IX_Organizations_Status_CreatedAt] ON [Organizations] ([Status], [CreatedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    ALTER TABLE [Courses] ADD CONSTRAINT [FK_Courses_Organizations_OrganizationId] FOREIGN KEY ([OrganizationId]) REFERENCES [Organizations] ([Id]) ON DELETE SET NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    ALTER TABLE [InstructorEarnings] ADD CONSTRAINT [FK_InstructorEarnings_Organizations_OrganizationId] FOREIGN KEY ([OrganizationId]) REFERENCES [Organizations] ([Id]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    ALTER TABLE [InstructorPayouts] ADD CONSTRAINT [FK_InstructorPayouts_Organizations_OrganizationId] FOREIGN KEY ([OrganizationId]) REFERENCES [Organizations] ([Id]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129052720_Organizations'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261129052720_Organizations', N'10.0.15');
END;

COMMIT;
GO

