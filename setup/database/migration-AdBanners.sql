BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129121656_AdBanners'
)
BEGIN
    CREATE TABLE [AdBanners] (
        [Id] uniqueidentifier NOT NULL,
        [Title] nvarchar(150) NOT NULL,
        [Advertiser] nvarchar(150) NOT NULL,
        [Placement] nvarchar(20) NOT NULL,
        [ImageUrl] nvarchar(500) NOT NULL,
        [AltText] nvarchar(250) NOT NULL,
        [LinkUrl] nvarchar(500) NOT NULL,
        [StartsAt] datetime2 NULL,
        [EndsAt] datetime2 NULL,
        [Priority] int NOT NULL,
        [IsActive] bit NOT NULL DEFAULT CAST(1 AS bit),
        [Impressions] bigint NOT NULL,
        [Clicks] bigint NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NULL,
        CONSTRAINT [PK_AdBanners] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_AdBanners_Priority] CHECK ([Priority] >= 0 AND [Priority] <= 100)
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129121656_AdBanners'
)
BEGIN
    CREATE INDEX [IX_AdBanners_Placement_IsActive] ON [AdBanners] ([Placement], [IsActive]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129121656_AdBanners'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261129121656_AdBanners', N'10.0.15');
END;

COMMIT;
GO

