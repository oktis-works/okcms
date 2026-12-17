-- statement-breakpoint
CREATE TABLE IF NOT EXISTS "customer_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"name" varchar(255),
	"avatar_url" varchar(500),
	"locale" varchar(10) DEFAULT 'en' NOT NULL,
	"timezone" varchar(50) DEFAULT 'UTC' NOT NULL,
	"status" varchar(20) DEFAULT 'ACTIVE' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
);
-- statement-breakpoint
CREATE TABLE IF NOT EXISTS "customer_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token" text NOT NULL,
	"type" varchar(20) DEFAULT 'customer' NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
-- statement-breakpoint
CREATE TABLE IF NOT EXISTS "customer_password_reset_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" varchar(255) NOT NULL,
	"expires_at" timestamp NOT NULL,
	"used_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
-- statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_customer_users_email" ON "customer_users" ("email");
-- statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_customer_users_status" ON "customer_users" ("status");
-- statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_customer_sessions_user" ON "customer_sessions" ("user_id");
-- statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_customer_sessions_token" ON "customer_sessions" ("token");
-- statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_customer_sessions_expires" ON "customer_sessions" ("expires_at");
-- statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_customer_password_reset_user" ON "customer_password_reset_tokens" ("user_id");
-- statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_customer_password_reset_token" ON "customer_password_reset_tokens" ("token_hash");
-- statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_customer_password_reset_expires" ON "customer_password_reset_tokens" ("expires_at");
