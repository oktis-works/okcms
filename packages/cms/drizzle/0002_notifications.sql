CREATE TABLE "blocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"content_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"type" varchar(100) NOT NULL,
	"content" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"order_position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"type" varchar(100) NOT NULL,
	"title" varchar(255) NOT NULL,
	"body" text,
	"entity_type" varchar(100),
	"entity_id" varchar(100),
	"read_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_content_id_content_id_fk" FOREIGN KEY ("content_id") REFERENCES "public"."content"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_blocks_content" ON "blocks" USING btree ("content_id");--> statement-breakpoint
CREATE INDEX "idx_blocks_order" ON "blocks" USING btree ("content_id","order_position");--> statement-breakpoint
CREATE INDEX "idx_notifications_user" ON "notifications" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_notifications_unread" ON "notifications" USING btree ("user_id","read_at");--> statement-breakpoint
CREATE INDEX "idx_notifications_created" ON "notifications" USING btree ("created_at");--> statement-breakpoint
INSERT INTO "field_type_extensions" ("type", "label", "category", "icon", "config_schema", "supports_conditions", "is_plugin_type") VALUES
	('block:hero', 'Hero Section', 'block', 'Layout', '{"fields":[{"name":"title","label":"Título","type":"text"},{"name":"subtitle","label":"Subtítulo","type":"textarea"},{"name":"ctaText","label":"Texto do Botão","type":"text"},{"name":"ctaLink","label":"Link","type":"url"}]}'::jsonb, false, false),
	('block:cta', 'Call to Action', 'block', 'MousePointerClick', '{"fields":[{"name":"title","label":"Título","type":"text"},{"name":"text","label":"Texto","type":"textarea"},{"name":"buttonText","label":"Texto do Botão","type":"text"},{"name":"buttonLink","label":"Link","type":"url"}]}'::jsonb, false, false),
	('block:gallery', 'Galeria de Imagens', 'block', 'Images', '{"fields":[{"name":"title","label":"Título","type":"text"},{"name":"images","label":"Imagens","type":"gallery"}]}'::jsonb, false, false),
	('block:text', 'Texto', 'block', 'FileText', '{"fields":[{"name":"content","label":"Conteúdo","type":"rich_text"}]}'::jsonb, false, false),
	('block:image', 'Imagem', 'block', 'Image', '{"fields":[{"name":"image","label":"Imagem","type":"image"},{"name":"caption","label":"Legenda","type":"text"}]}'::jsonb, false, false)
ON CONFLICT ("type") DO NOTHING;