BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129124910_SupportChat'
)
BEGIN
    CREATE TABLE [SupportChats] (
        [Id] uniqueidentifier NOT NULL,
        [VisitorKey] varchar(64) NOT NULL,
        [UserId] uniqueidentifier NULL,
        [VisitorName] nvarchar(100) NOT NULL,
        [VisitorContact] nvarchar(150) NULL,
        [PageUrl] nvarchar(300) NULL,
        [Status] nvarchar(20) NOT NULL DEFAULT N'Open',
        [AssignedAgentId] uniqueidentifier NULL,
        [LastMessagePreview] nvarchar(200) NULL,
        [LastMessageAt] datetime2 NOT NULL,
        [UnreadByAgent] int NOT NULL,
        [UnreadByVisitor] int NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        [ClosedAt] datetime2 NULL,
        CONSTRAINT [PK_SupportChats] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_SupportChats_Users_AssignedAgentId] FOREIGN KEY ([AssignedAgentId]) REFERENCES [Users] ([Id]),
        CONSTRAINT [FK_SupportChats_Users_UserId] FOREIGN KEY ([UserId]) REFERENCES [Users] ([Id]) ON DELETE SET NULL
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129124910_SupportChat'
)
BEGIN
    CREATE TABLE [SupportChatMessages] (
        [Id] uniqueidentifier NOT NULL,
        [ChatId] uniqueidentifier NOT NULL,
        [Sender] nvarchar(20) NOT NULL,
        [AgentId] uniqueidentifier NULL,
        [Body] nvarchar(2000) NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_SupportChatMessages] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_SupportChatMessages_SupportChats_ChatId] FOREIGN KEY ([ChatId]) REFERENCES [SupportChats] ([Id]) ON DELETE CASCADE,
        CONSTRAINT [FK_SupportChatMessages_Users_AgentId] FOREIGN KEY ([AgentId]) REFERENCES [Users] ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129124910_SupportChat'
)
BEGIN
    CREATE INDEX [IX_SupportChatMessages_AgentId] ON [SupportChatMessages] ([AgentId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129124910_SupportChat'
)
BEGIN
    CREATE INDEX [IX_SupportChatMessages_ChatId_CreatedAt] ON [SupportChatMessages] ([ChatId], [CreatedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129124910_SupportChat'
)
BEGIN
    CREATE INDEX [IX_SupportChats_AssignedAgentId] ON [SupportChats] ([AssignedAgentId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129124910_SupportChat'
)
BEGIN
    CREATE INDEX [IX_SupportChats_Status_LastMessageAt] ON [SupportChats] ([Status], [LastMessageAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129124910_SupportChat'
)
BEGIN
    CREATE INDEX [IX_SupportChats_UserId] ON [SupportChats] ([UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129124910_SupportChat'
)
BEGIN
    CREATE UNIQUE INDEX [IX_SupportChats_VisitorKey] ON [SupportChats] ([VisitorKey]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129124910_SupportChat'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261129124910_SupportChat', N'10.0.15');
END;

COMMIT;
GO

