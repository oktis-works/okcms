# Design — Field Group Builder completo (inspirado no ACF Free + PRO)

**Projeto:** OKCMS (`okcms`)
**Branch:** `release/v2.4.0`
**Versão alvo:** `2.4.0` (minor — nova funcionalidade)
**Data:** 2026-12-15
**Autor:** agente OpenCode (ponytail)

---

## 1. Intent e por que

Evoluir o Field Group Builder existente (página `/admin/field-groups`) para um construtor completo de Field Groups, inspirado na experiência, organização, funcionalidades e comportamento do Advanced Custom Fields (ACF Free + PRO), respeitando a arquitetura, tecnologias, padrões e convenções já existentes no projeto.

O sistema atual já tem:
- Listagem de grupos (`/admin/field-groups`) com busca, filtro, paginação, duplicação e exclusão.
- Backend Hono com `GET/POST/PUT/DELETE /api/v1/field-groups` e registro de tipos (`field_type_extensions`).
- Tabela `field_type_groups` com `fields` como JSONB array **plano** (sem subfields, sem hierarquia, sem ordenação arrastável, `sortOrder` por índice do array).
- Location rules básicas (grupos AND / regras OR).

Falta: página individual por grupo, editor por abas (Fields/Settings/Location Rules), 35 tipos de campo com configurações específicas, subfields aninhados (Group, Repeater, Flexible Content), layout choices ordenados, conditional logic, settings, drag and drop persistente e transacional por escopo com IDs estáveis, location rules expandidas, testes.

---

## 2. Goals, non-goals, anti-goals

### Goals
- Página `/admin/field-groups` funcional (já existe, mantida e expandida).
- Página individual `/admin/field-groups/[uuid]` com editor por abas (Fields, Settings, Location Rules).
- 35 tipos de campo organizados em 6 categorias (Basic, Choice, Content, jQuery, Relational, Layout).
- Cada tipo com configurações específicas + configurações comuns (General, Validation, Presentation, Conditional Logic).
- Group, Repeater, Flexible Content e Clone suportam subfields; subfields com configuração independente.
- Conditional Logic funcional (AND/OR, operadores: eq, neq, contains, does not contain, gt, lt, empty, not empty).
- Location Rules funcional (regras de exibição do grupo, interpretadas pelo mecanismo existente).
- Settings do grupo (General, Presentation, adicionais).
- Drag and drop completo e persistente: fields principais, subfields, layouts, choices; reordenação por escopo com `sort_order` recalculado automaticamente; IDs estáveis (UUID), nunca o índice como ID; movimentação entre contêineres compatíveis; validação de ciclo/hierarquia; transação atômica com rollback; frontend + backend.
- Modelo de dados normalizado (novas tabelas) com migração que preserva os groups existentes.
- Testes para operações críticas (CRUD, subfields, DnD, reindexação, persistência, hierarquia, conditional logic, location rules).
- Versão bump 2.3.1 → 2.4.0 com `sync-version`, CHANGELOG, graphify atualizado, branch `release/v2.4.0`, PR (não push direto em `main`).

### Non-goals (nesta etapa)
- Options Pages, Custom Post Types, Custom Taxonomies como recursos autônomos.
- Exportação/importação JSON Sync, REST API de fields, ACF Blocks.
- Autosave (avaliar compatibilidade, não implementar se não existir).
- Renderização frontend dos valores dos fields (fora do escopo do admin).

### Anti-goals (o que NÃO fazer)
- Não criar estrutura paralela sem aproveitar o existente.
- Não remover funcionalidades existentes sem justificativa técnica.
- Não usar índice de ordenação como identificador de field.
- Não misturar fields principais com subfields na mesma sequência de ordenação.
- Não misturar definição de Repeater/Flexible Content com dados de runtime.
- Não confiar exclusivamente em validação visual (frontend); backend é autoridade final.
- Não adicionar dependências se o projeto já tiver biblioteca capaz (única nova: `@dnd-kit` para DnD).

---

## 3. Constraints

- Tecnologias existentes: Bun, React 19, TanStack Query, React Hook Form, Zod, Hono, Drizzle ORM, PostgreSQL, shadcn/ui (Radix), Tailwind, lucide-react, Vitest, oxlint, TypeScript.
- Não quebrar APIs existentes (`/api/v1/field-groups`, `/api/v1/field-groups/types/list`, `/api/v1/field-groups/resolve/:contentId`).
- Preservar dados existentes dos field groups já cadastrados (backfill na migração).
- Commits em inglês; comentários de código em inglês; user-facing copy via i18n (`t()` keys).
- Não push direto para `main`; PR na branch `release/v2.4.0`.
- `verify-release.sh` deve passar antes do merge (server up, tabelas criadas, dev sem erros).
- graphify atualizado após mudanças (`graphify update .`).

---

## 4. Abordagens consideradas

| Abordagem | Descrição | Trade-off | Decisão |
|-----------|-----------|-----------|---------|
| **A — Modelo normalizado + @dnd-kit (escolhida)** | Novas tabelas `field_group_fields`, `field_group_field_layouts`, `field_group_field_choices`; IDs estáveis (UUID); `sort_order` por escopo; DnD com `@dnd-kit`; endpoints de reordenação transacionais; migração backfilla fields planos existentes. | Mais tabelas e migração, mas integridade referencial, reordenação atômica, subfields reais e choices ordenadas. | **Escolhida** — única que atende todos os critérios obrigatórios. |
| B — Manter JSONB `fields` com estrutura aninhada | Sem novas tabelas; tudo dentro do array JSON com `sortOrder` recursivo. | Migração mínima, mas consulta individual frágil, reordenação por escopo não atômica, sem integridade referencial. | Rejeitada. |
| C — Dual storage | Duplica dados entre JSONB e tabelas novas. | Risco de inconsistência. | Rejeitada. |

---

## 5. Partes do como (decididas)

### 5.1 Modelo de dados (fase 2)

Novas tabelas (Drizzle, PostgreSQL, UUID):

- `field_group_fields` — campo/subfield/choice:
  - `id` uuid PK defaultRandom (estável, nunca muda)
  - `field_group_id` uuid FK → field_type_groups.id (cascade)
  - `parent_field_id` uuid FK → field_group_fields.id (cascade), null para campos principais
  - `layout_id` uuid FK → field_group_field_layouts.id (cascade), null quando não é subfield de layout
  - `name` varchar(255) — label do campo
  - `field_name` varchar(255) — nome gerado a partir do label, único no escopo
  - `type` varchar(100) — tipo do field (texto, select, group, etc.)
  - `category` varchar(50)
  - `config` jsonb default {}
  - `validation` jsonb default {}
  - `conditional_logic` jsonb default []
  - `sort_order` integer default 0
  - `is_required` boolean default false
  - `instructions` text
  - `placeholder` text
  - `wrapper_width` varchar(20)
  - `wrapper_class` varchar(255)
  - `field_visibility` varchar(20) default 'visible'
  - `created_at`, `updated_at`
- `field_group_field_layouts` — layouts do Flexible Content:
  - `id` uuid PK
  - `field_group_id` uuid FK
  - `parent_field_id` uuid FK → o field do tipo flexible_content
  - `name` varchar(255)
  - `label` varchar(255)
  - `display` varchar(50)
  - `min` integer
  - `max` integer
  - `sort_order` integer default 0
  - `created_at`, `updated_at`
- `field_group_field_choices` — opções de Select/Checkbox/Radio/ButtonGroup:
  - `id` uuid PK
  - `field_id` uuid FK → field_group_fields.id (cascade)
  - `label` varchar(255)
  - `value` text
  - `is_default` boolean default false
  - `sort_order` integer default 0
  - `created_at`, `updated_at`

Índices: `field_group_id`, `parent_field_id`, `layout_id`, `sort_order` (composto por escopo), `field_name` (único por escopo).

Migração: cria as 3 tabelas, backfilla os fields atuais do JSONB `fields` de `field_type_groups` para `field_group_fields` (mantendo `sortOrder` como `sort_order`, gerando UUIDs estáveis), preservando os groups existentes. A coluna `fields` de `field_type_groups` é mantida para retrocompatibilidade leitura, mas a fonte da verdade passa a ser `field_group_fields` (ou removida após validação — decisão: manter para não quebrar `resolve` existente, mas novos endpoints gravam na nova estrutura; `GET /:id` retorna mesclado).

Relations Drizzle atualizadas em `schema.ts`.

### 5.2 Field Registry (fase 4)

Arquivo central `packages/cms/admin/src/lib/field-registry.ts` (ou equivalente no servidor para validação) exportando `FIELD_REGISTRY: Record<string, FieldDefinition>` com os 35 tipos, cada um declarando: id, label, category, description, icon, defaultSettings, settingsSchema (zod), supportsChildren, maxNestingDepth, editComponent, renderComponent, dataReturnFormat.

Categorias: Basic, Choice, Content, jQuery, Relational, Layout.

Tipos (35):
- Basic: text, textarea, number, range, email, url, password
- Choice: select, checkbox, radio, button_group, true_false
- Content: image, file, oembed, wysiwyg, gallery
- jQuery: color_picker, date_picker, date_time_picker, time_picker, google_map, icon_picker
- Relational: link, page_link, post_object, relationship, taxonomy, user
- Layout: accordion, tab, group, repeater, flexible_content, clone

### 5.3 Frontend (fases 3, 4, 5, 6, 7)

- Nova rota `/admin/field-groups/:uuid` (editor individual) em `App.tsx`, mantendo `/admin/field-groups` (listagem).
- Editor por abas (Radix Tabs): Fields, Settings, Location Rules.
- Field Builder: lista de painéis expansíveis (Accordion) por field, com header (nome, tipo, field_name, ordem, expandir/recolher, duplicar, excluir, drag handle) e corpo com configurações por seções (General, Validation, Presentation, Conditional Logic, específicas do tipo).
- Field Type Selector: modal/dialog com busca, categorias, nome, descrição, ícone, seleção rápida.
- Subfield Builder: idêntico ao principal, dentro de Group/Repeater/Flexible Content.
- Choice Editor: adicionar/editar/remover/ordenar opções (DnD).
- Conditional Logic Builder: ativar/desativar, grupos de regras, condições, AND/OR, operadores.
- Location Rules Builder: reutilizar/expandir o existente.
- Settings: General (Active, Description, Title, Show in REST API), Presentation (Position, Style, Label Placement, Instruction Placement, Order No, Hide on Screen), adicionais.
- Drag handle específico (não o painel inteiro), cursor, placeholder, indicação de destino, auto-scroll, touch, teclado.
- Indicador de alterações não salvas (dirty state), salvamento manual, toast de sucesso/erro, confirmação ao sair com alterações não salvas.
- Validação de nomes duplicados no mesmo escopo (frontend + backend).

### 5.4 API de reordenação (fase 6)

Endpoints novos (ou estendidos):
- `POST /api/v1/field-groups/:id/reorder` — recebe `{ scope: { fieldGroupId, parentFieldId?, layoutId? }, orderedIds: string[] }`; valida autorização, propriedade, compatibilidade, ausência de ciclo; recalcula `sort_order` em transação; retorna sequência atualizada.
- `POST /api/v1/field-groups/:id/fields` — criar field (com subfields/layout/choices).
- `PUT /api/v1/field-groups/fields/:fieldId` — atualizar field.
- `DELETE /api/v1/field-groups/fields/:fieldId` — excluir field (cascata subfields/choices).
- `POST /api/v1/field-groups/fields/:fieldId/duplicate` — duplicar field (com subfields).
- `POST /api/v1/field-groups/:id/choices/reorder` — reordenar choices.

Todos dentro de transação Drizzle (`db.transaction`).

### 5.5 Testes (fase 8)

Vitest no admin (componentes) + testes de integração no servidor (rotas). Cobrir: CRUD groups, CRUD fields, subfields (criar/editar/excluir/reordenar), DnD fields principais, DnD subfields, DnD layouts, DnD choices, inserção entre elementos, início/final, entre contêineres, reindexação após add/excluir/duplicar, persistência após recarregar, preservação de IDs/configs, bloqueio de movimentos inválidos, prevenção de ciclos, rollback, consistência aninhada, separação definição/dados (Repeater/Flexible Content), conditional logic, location rules.

---

## 6. O que fica para o builder (detalhes de implementação a preencher durante a execução)

- Caminhos exatos dos arquivos de componentes (seguir estrutura `src/pages/field-groups/` e `src/components/`).
- Nomes exatos das translation keys novas (adicionar a `en.json` e espelhar em `pt-BR.json`; outros locais mantêm estrutura).
- Componentes shadcn já existentes a reutilizar (card, dialog, select, tabs, accordion, table, badge, switch, checkbox, input, textarea, label, separator, sheet, toast).
- Endpoints exatos e schemas de validação (zod) no servidor.
- Nome das migrations (drizzle) e ordem.

---

## 7. Critérios de aceitação (obrigatórios)

Os 26 critérios da seção 18 do prompt devem ser atendidos. Cada um será verificado com teste ou inspeção antes de considerar a fase completa.

---

**Aprovação:** este design doc é o contrato. O próximo passo é o plano de implementação (fases) e então a execução na branch `release/v2.4.0`.