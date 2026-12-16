-- 0004_field_group_fields.sql
-- Normaliza os Field Groups: substitui o flat JSONB `fields` de
-- field_type_groups por tabelas hierárquicas e ordenáveis.
--
-- IDs são UUID estáveis (não mudam em move/duplicate/reorder).
-- sort_order é escopo por grupo de irmãos (fieldGroupId, parentFieldId, layoutId).
-- Preserva os Field Groups e fields já cadastrados (backfill).
--
-- Chaves estrangeiras hierárquicas (parent_field_id, layout_id) são
-- gerenciadas em nível de aplicação para evitar dependências circulares
-- entre as tabelas.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Tabela de fields / subfields de um Field Group
CREATE TABLE IF NOT EXISTS "field_group_fields" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "field_group_id" uuid NOT NULL REFERENCES "field_type_groups"("id") ON DELETE CASCADE,
  "parent_field_id" uuid,
  "layout_id" uuid,
  "name" varchar(255) NOT NULL,
  "field_name" varchar(255) NOT NULL,
  "type" varchar(100) NOT NULL,
  "category" varchar(50),
  "config" jsonb NOT NULL DEFAULT '{}',
  "validation" jsonb NOT NULL DEFAULT '{}',
  "conditional_logic" jsonb NOT NULL DEFAULT '[]',
  "sort_order" integer NOT NULL DEFAULT 0,
  "is_required" boolean NOT NULL DEFAULT false,
  "instructions" text,
  "placeholder" text,
  "wrapper_width" varchar(20),
  "wrapper_class" varchar(255),
  "field_visibility" varchar(20) NOT NULL DEFAULT 'visible',
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

-- Tabela de layouts do Flexible Content
CREATE TABLE IF NOT EXISTS "field_group_field_layouts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "field_group_id" uuid NOT NULL REFERENCES "field_type_groups"("id") ON DELETE CASCADE,
  "parent_field_id" uuid NOT NULL REFERENCES "field_group_fields"("id") ON DELETE CASCADE,
  "name" varchar(255) NOT NULL,
  "label" varchar(255) NOT NULL,
  "display" varchar(50) NOT NULL DEFAULT 'default',
  "min" integer,
  "max" integer,
  "sort_order" integer NOT NULL DEFAULT 0,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

-- Tabela de choices (opções) de Select / Checkbox / Radio / Button Group
CREATE TABLE IF NOT EXISTS "field_group_field_choices" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "field_id" uuid NOT NULL REFERENCES "field_group_fields"("id") ON DELETE CASCADE,
  "label" varchar(255) NOT NULL,
  "value" text NOT NULL,
  "is_default" boolean NOT NULL DEFAULT false,
  "sort_order" integer NOT NULL DEFAULT 0,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

-- Índices de ordenação por escopo (siblings)
CREATE INDEX IF NOT EXISTS "idx_field_group_fields_group" ON "field_group_fields" ("field_group_id");
CREATE INDEX IF NOT EXISTS "idx_field_group_fields_parent" ON "field_group_fields" ("parent_field_id");
CREATE INDEX IF NOT EXISTS "idx_field_group_fields_layout" ON "field_group_fields" ("layout_id");
CREATE INDEX IF NOT EXISTS "idx_field_group_fields_sort" ON "field_group_fields" ("field_group_id", "parent_field_id", "layout_id", "sort_order");
CREATE INDEX IF NOT EXISTS "idx_field_group_fields_name_scope" ON "field_group_fields" ("field_group_id", "parent_field_id", "layout_id", "field_name");

CREATE INDEX IF NOT EXISTS "idx_field_group_field_layouts_group" ON "field_group_field_layouts" ("field_group_id");
CREATE INDEX IF NOT EXISTS "idx_field_group_field_layouts_parent" ON "field_group_field_layouts" ("parent_field_id");
CREATE INDEX IF NOT EXISTS "idx_field_group_field_layouts_sort" ON "field_group_field_layouts" ("field_group_id", "parent_field_id", "sort_order");

CREATE INDEX IF NOT EXISTS "idx_field_group_field_choices_field" ON "field_group_field_choices" ("field_id");
CREATE INDEX IF NOT EXISTS "idx_field_group_field_choices_sort" ON "field_group_field_choices" ("field_id", "sort_order");

-- Backfill: migrate os fields planos existentes do JSONB `fields` de
-- field_type_groups para field_group_fields. Gera IDs estáveis (UUID).
-- Não backfill layouts nem choices (não existiam no modelo anterior).
INSERT INTO "field_group_fields" (
  "id",
  "field_group_id",
  "parent_field_id",
  "layout_id",
  "name",
  "field_name",
  "type",
  "category",
  "config",
  "validation",
  "conditional_logic",
  "sort_order",
  "is_required",
  "instructions",
  "placeholder",
  "wrapper_width",
  "wrapper_class",
  "field_visibility",
  "created_at",
  "updated_at"
)
SELECT
  gen_random_uuid(),
  g."id" AS field_group_id,
  NULL AS parent_field_id,
  NULL AS layout_id,
  COALESCE(NULLIF(f.field->>'label', ''), f.field->>'fieldName') AS name,
  COALESCE(NULLIF(f.field->>'fieldKey', ''), f.field->>'fieldName') AS field_name,
  COALESCE(f.field->>'fieldType', f.field->>'type', 'text') AS type,
  NULL AS category,
  COALESCE(f.field->'config', '{}'::jsonb) AS config,
  COALESCE(f.field->'validation', '{}'::jsonb) AS validation,
  COALESCE(f.field->'conditional_logic', f.field->'conditionalLogic', '[]'::jsonb) AS conditional_logic,
  COALESCE((f.field->>'sortOrder')::int, 0) AS sort_order,
  COALESCE((f.field->>'required')::boolean, false) AS is_required,
  f.field->>'instructions' AS instructions,
  NULL AS placeholder,
  NULL AS wrapper_width,
  NULL AS wrapper_class,
  'visible' AS field_visibility,
  g."created_at" AS created_at,
  g."updated_at" AS updated_at
FROM "field_type_groups" g,
  LATERAL jsonb_array_elements(g."fields") WITH ORDINALITY AS f(field, ord)
WHERE jsonb_typeof(g."fields") = 'array';

-- Corte limpo: remove a coluna JSONB legacy `fields` da tabela field_type_groups.
-- Nenhum caminho de leitura depende mais dela. Não há retrocompatibilidade.
ALTER TABLE "field_type_groups" DROP COLUMN IF EXISTS "fields";
