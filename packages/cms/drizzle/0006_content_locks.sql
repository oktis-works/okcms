CREATE TABLE IF NOT EXISTS "content_locks" (
  "content_id" uuid PRIMARY KEY NOT NULL,
  "user_id" uuid NOT NULL,
  "acquired_at" timestamp DEFAULT now() NOT NULL,
  "expires_at" timestamp NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "content_locks_content_id_content_id_fk"
    FOREIGN KEY ("content_id") REFERENCES "public"."content"("id") ON DELETE cascade,
  CONSTRAINT "content_locks_user_id_users_id_fk"
    FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_content_locks_user" ON "content_locks" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_content_locks_expiry" ON "content_locks" USING btree ("expires_at");
