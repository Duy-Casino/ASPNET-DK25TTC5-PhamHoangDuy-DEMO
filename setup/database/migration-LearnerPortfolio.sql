BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129135226_LearnerPortfolio'
)
BEGIN
    ALTER TABLE [Users] ADD [GitHubUrl] nvarchar(300) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129135226_LearnerPortfolio'
)
BEGIN
    ALTER TABLE [Users] ADD [IsProfilePublic] bit NOT NULL DEFAULT CAST(0 AS bit);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129135226_LearnerPortfolio'
)
BEGIN
    ALTER TABLE [Users] ADD [LearningGoals] nvarchar(500) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129135226_LearnerPortfolio'
)
BEGIN
    ALTER TABLE [Users] ADD [Location] nvarchar(100) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129135226_LearnerPortfolio'
)
BEGIN
    ALTER TABLE [Users] ADD [ProfileSlug] varchar(60) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129135226_LearnerPortfolio'
)
BEGIN
    ALTER TABLE [Users] ADD [Skills] nvarchar(800) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129135226_LearnerPortfolio'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [IX_Users_ProfileSlug] ON [Users] ([ProfileSlug]) WHERE [ProfileSlug] IS NOT NULL');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129135226_LearnerPortfolio'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261129135226_LearnerPortfolio', N'10.0.15');
END;

COMMIT;
GO

