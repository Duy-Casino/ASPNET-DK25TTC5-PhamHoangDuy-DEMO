BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129092245_ClassSessionReminders'
)
BEGIN
    ALTER TABLE [ClassSessions] ADD [SoonReminderSentAt] datetime2 NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261129092245_ClassSessionReminders'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261129092245_ClassSessionReminders', N'10.0.15');
END;

COMMIT;
GO

