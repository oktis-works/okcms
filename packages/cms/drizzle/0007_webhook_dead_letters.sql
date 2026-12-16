ALTER TABLE "webhook_logs"
  ADD COLUMN IF NOT EXISTS "status" varchar(20) DEFAULT 'delivered' NOT NULL;
--> statement-breakpoint
ALTER TABLE "webhook_logs"
  ADD COLUMN IF NOT EXISTS "attempts" integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
ALTER TABLE "webhook_logs"
  ADD COLUMN IF NOT EXISTS "payload" jsonb DEFAULT '{}'::jsonb NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_webhook_logs_status" ON "webhook_logs" USING btree ("status");
