-- 0005_media_drop_file_path.sql
-- Sync the media table with the schema cleanup from the media page review:
-- `filename` is the storage key, so the legacy `file_path` column is removed.
ALTER TABLE "media" ALTER COLUMN "filename" SET DATA TYPE varchar(500);
ALTER TABLE "media" DROP COLUMN IF EXISTS "file_path";
