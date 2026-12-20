-- Serve the datetime settings to the global admin settings provider.
-- Flips timezone, date_format and time_format from visibility 'admin' to 'public'
-- so GET /api/v1/settings/groups/public returns them for the global SettingsProvider.
UPDATE "options" SET "visibility" = 'public'
WHERE "option_key" IN ('timezone', 'date_format', 'time_format');
