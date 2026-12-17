-- statement-breakpoint
ALTER TABLE "field_type_extensions"
  ADD COLUMN IF NOT EXISTS "admin_component_id" varchar(200);
-- statement-breakpoint
ALTER TABLE "field_type_extensions"
  ADD COLUMN IF NOT EXISTS "value_schema" jsonb DEFAULT '{}'::jsonb NOT NULL;
-- statement-breakpoint
ALTER TABLE "field_type_extensions"
  ADD COLUMN IF NOT EXISTS "version" integer DEFAULT 1 NOT NULL;
-- statement-breakpoint
ALTER TABLE "field_type_extensions"
  ADD COLUMN IF NOT EXISTS "supports_children" boolean DEFAULT false NOT NULL;
-- statement-breakpoint
ALTER TABLE "field_type_extensions"
  ADD COLUMN IF NOT EXISTS "max_nesting_depth" integer;
