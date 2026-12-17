# Design — Fechamento de gaps de portabilidade: Admin ↔ Plugin SDK ↔ Theme SDK (com editor de conteúdos e remoção de legados)

**Projeto:** OKCMS (`okcms`)
**Branch:** `release/v2.4.0`
**Versão alvo:** `2.4.0` (minor — já bumpado)
**Data:** 2026-12-15
**Autor:** agente OpenCode (ponytail)
**Status:** Pendente de aprovação do usuário

---

## 1. Intent e por quê

A release 2.4.0 evoluiu o Field Group Builder para tabelas normalizadas (`field_group_fields`, `field_group_field_layouts`, `field_group_field_choices`) com IDs estáveis (UUID), ordenação por escopo (`sort_order`), subfields reais e drag and drop persistente.

**O gap crítico:** a gravação agora acontece nas novas tabelas, mas o caminho de leitura continua lendo do **JSONB legado** `fields` da tabela `field_type_groups` em dois lugares:

1. **Tema SSR** (`page-data.ts` → `resolveFieldTypeGroupsForContent()` + `field-type-merger.ts`).
2. **Editor de conteúdos do admin** (`GET /api/v1/field-groups/resolve/:contentId` → `DynamicFields.tsx`).

Qualquer campo criado, editado, reordenado ou excluído pela nova interface **não chega nem ao tema nem ao editor de conteúdos**. Além disso, o Plugin SDK declara `FieldTypeDefinition` com `adminRendererPath`, mas não há mecanismo no tema para resolver renderers customizados de tipos de campo registrados por plugins.

O objetivo deste design é fechar esse gap de ponta a ponta, fazendo com que a comunicação entre admin, Plugin SDK e Theme SDK funcione **exatamente no mesmo sentido da release anterior**, mas sobre a arquitetura atual (tabelas normalizadas). Um campo criado ou alterado no admin deve aparecer no tema via SSR **e** no editor de conteúdos via endpoint `resolve`.

---

## 2. Goals, non-goals, anti-goals

### Goals
- **Camada SSR (leitura do tema):** `page-data.ts` e `field-type-merger.ts` consomem as tabelas normalizadas em vez do JSONB `fields`. Os fields resolvidos por location rules chegam ao `ThemePageData` através de `page.fields`.
- **Camada editor de conteúdos (admin):** `GET /api/v1/field-groups/resolve/:contentId` monta a árvore das tabelas normalizadas (fields principais, subfields, layouts, choices) e retorna no formato que `DynamicFields.tsx` consome. `DynamicFields.tsx` renderiza subfields de Group/Repeater, layouts do Flexible Content e choices ordenadas.
- **Camada admin (gravação):** a nova API de fields (`POST/PUT /api/v1/field-groups/:id/fields`, reorder, duplicate, choices/reorder, layouts/reorder) grava nas tabelas normalizadas. Não há mais gravação no JSONB `fields` (fonte única da verdade).
- **Camada Plugin SDK:** plugins continuam registrando tipos de campo via `FieldTypeDefinition` / `registerFieldType`. O tema consegue resolver e renderizar esses tipos, incluindo campos com renderer customizado quando disponível.
- **Camada Theme SDK:** `ThemePageData.page.fields` recebe a estrutura normalizada (subfields de Group/Repeater, layouts do Flexible Content, choices de Select/Checkbox/Radio/ButtonGroup) pronta para consumo pelo tema.
- **Location Rules:** funcionam idênticas nos três lados (admin, SSR, editor de conteúdos) — grupos AND, regras dentro do grupo OR, mesmos parâmetros (`content_type`, `content_slug`, `taxonomy`, `term`, `user_role`, `template`, `post_status`, `block`).
- **Dados existentes:** a migration `0004` já faz backfill do JSONB antigo para as novas tabelas. Nenhum dado é perdido.
- **Remoção de legados:** o JSONB `fields` deixa de ser fonte da verdade em todos os caminhos de leitura. Não há dual-gravação permanente.
- **Testes:** cobertura para SSR (resolve de grupos e fields), editor de conteúdos (endpoint `resolve` + `DynamicFields`), field-type-merger com subfields/layouts/choices, reordenação por escopo, e integração admin→tema→editor.
- **Versão:** já bumpada para `2.4.0`; `graphify update .` executado; CHANGELOG atualizado.

### Non-goals (nesta etapa)
- Exportação/importação JSON Sync.
- Options Pages autônomas.
- Custom Post Types / Custom Taxonomies como recursos autônomos.
- ACF Blocks com builder próprio.
- Autosave (mantido salvamento manual).

### Anti-goals
- Não deixar dual-gravação permanente (duas fontes da verdade).
- Não manter o JSONB `fields` como fonte da verdade após a migração.
- Não quebrar o comportamento existente para groups já cadastrados antes da 2.4.0 (backfill preserva).
- Não criar estrutura paralela sem aproveitar o existente.

---

## 3. Constraints

- Tecnologias existentes: Bun, React 19, TanStack Query, Hono, Drizzle ORM, PostgreSQL, shadcn/ui (Radix), Tailwind, lucide-react, Vitest, oxlint, TypeScript.
- Não quebrar APIs existentes (`/api/v1/field-groups`, `/api/v1/field-groups/resolve/:contentId`).
- `verify-release.sh` deve passar antes do merge (server up, tabelas criadas, dev sem erros).
- Commits em inglês; comentários de código em inglês; user-facing copy via i18n (`t()` keys).
- Não push direto para `main`; PR na branch `release/v2.4.0`.
- graphify atualizado após mudanças (`graphify update .`).
- O caminho SSR deve funcionar sem usuário autenticado (contexto público).

---

## 4. Approach aprovada

**Abordagem B — Migração completa do caminho de leitura.** Todos os caminhos de leitura (tema SSR, editor de conteúdos) são atualizados para ler das tabelas normalizadas. A nova API grava apenas nas tabelas normalizadas. O JSONB `fields` é **droppado completamente** da tabela `field_type_groups` — não há dual-gravação, não há retrocompatibilidade, não há fonte da verdade dual.

---

## 5. Escopo detalhado por camada

### 5.1 Camada Admin — Editor de Field Groups (já implementado na 2.4.0)

**Arquivos envolvidos:**
- `packages/cms/src/server/modules/field-groups.ts` — rotas de CRUD de fields, subfields, layouts, choices, reorder.
- `packages/cms/src/server/db/schema.ts` — tabelas normalizadas já criadas.
- `packages/cms/admin/src/pages/field-groups/FieldGroupEditor.tsx` — editor do grupo.
- `packages/cms/admin/src/components/field-builder/*` — FieldItem, FieldSettings, SortableList, DragHandle, FieldTypeSelector.

**O que já existe (2.4.0):**
- Gravação nas tabelas normalizadas.
- Subfields com `parentFieldId`, layouts com `layout_id`, choices com `field_id`.
- `sort_order` por escopo (`fieldGroupId`, `parentFieldId`, `layout_id`).
- Validação de ciclo/hierarquia e nomes duplicados por escopo.

**O que não muda nesta fase:**
- A UI do admin já está completa para edição de grupos, fields, subfields, layouts e choices.

**Correção na 2.4.1:** a listagem `/admin/field-groups` não navegava para o `FieldGroupEditor`; "Add New" e "Edit" abriam um modal legado. O modal foi removido: "Add New" abre `/field-groups/new` e "Edit" abre `/field-groups/:uuid`. O `FieldGroupEditor` ganhou suporte a criação (POST em `/api/v1/field-groups` e redirecionamento para o grupo criado).

---

### 5.2 Camada Admin — Editor de conteúdos (endpoint `resolve` + `DynamicFields`)

**Arquivos envolvidos:**
- `packages/cms/src/server/modules/field-groups.ts` — `resolveRuleValue()` e endpoint `GET /api/v1/field-groups/resolve/:contentId`.
- `packages/cms/admin/src/components/content/DynamicFields.tsx` — renderiza fields no editor de conteúdo.

**O que muda no endpoint `resolve`:**

Atualmente `resolveFieldTypeGroupsForContent` (usado pelo SSR) e o endpoint `resolve` leem `group.fields` do JSONB. O endpoint `resolve` deve passar a montar a resposta a partir das tabelas normalizadas:

- Para cada grupo ativo que bate nas location rules:
  - Busca fields principais (`fieldGroupId = :groupId`, `parentFieldId IS NULL`, `layoutId IS NULL`) ordenados por `sort_order`.
  - Para cada field: `id`, `fieldKey`, `fieldName`, `fieldType`, `label`, `instructions`, `required`, `config`, `validation`, `conditionalLogic`, `sortOrder`, `fieldVisibility`.
  - `choices` (para select/checkbox/radio/button_group): busca em `field_group_field_choices` WHERE `fieldId = :fieldId` ordenado por `sort_order`. Retorna `{ id, label, value, isDefault, sortOrder }`.
  - `subfields` (para group/repeater): busca em `field_group_fields` WHERE `parentFieldId = :fieldId` ordenado por `sort_order`, recursivamente.
  - `layouts` (para flexible_content): busca em `field_group_field_layouts` WHERE `parentFieldId = :fieldId` ordenado por `sort_order`; para cada layout, busca seus fields (`layoutId = :layoutId`).

**O que muda no `DynamicFields.tsx`:**

A interface `FieldDefinition` atualmente espera campos planos com `config.choices` (objeto). Deve ser estendida para aceitar a estrutura aninhada:

- `choices`: array de `{ id, label, value, isDefault, sortOrder }` (em vez de `config.choices` objeto).
- `subfields`: array de subfields (para group/repeater).
- `layouts`: array de layouts (para flexible_content), cada um com `fields` aninhados.

O renderizador deve:
- Renderizar subfields de Group/Repeater aninhados (painéis expansíveis, idênticos ao builder).
- Renderizar layouts do Flexible Content com seleção de layout e fields próprios.
- Renderizar choices ordenadas para Select/Checkbox/Radio/ButtonGroup.
- Aplicar Conditional Logic sobre subfields e campos principais (escopo respeitado).
- Manter a ordenação (`sort_order`) vinda do servidor.

---

### 5.3 Camada SSR (leitura do tema — ponto crítico)

**Arquivos envolvidos:**
- `packages/cms/src/server/page-data.ts` — `resolveFieldTypeGroupsForContent()` e `resolveRuleValueSSR()`.
- `packages/cms/src/server/utils/field-type-merger.ts` — `mergeFieldTypeGroupsWithValues()` e `resolveFieldValue()`.

**O que muda:**

**`resolveFieldTypeGroupsForContent(page)`** (page-data.ts):
- De `db.query.fieldTypeGroups.findMany()` lendo `group.fields` (JSONB) → passa a montar a estrutura a partir das tabelas `field_group_fields`, `field_group_field_layouts` e `field_group_field_choices`.
- Para cada grupo ativo que bate nas location rules:
  - Busca fields principais (`parentFieldId IS NULL AND layoutId IS NULL`) ordenados por `sort_order`.
  - Para cada field, busca subfields (`parentFieldId = field.id`) ordenados por `sort_order`.
  - Para cada field do tipo `flexible_content`, busca layouts (`parentFieldId = field.id`) ordenados por `sort_order`, e para cada layout, busca seus fields (`layoutId = layout.id`).
  - Para cada field de tipo choice, busca choices (`fieldId = field.id`) ordenados por `sort_order`.
- Retorna a árvore completa no mesmo formato que o tema espera (`FieldTypeGroup[]` com `fields` preenchido).

**`mergeFieldTypeGroupsWithValues(groups, meta)`** (field-type-merger.ts):
- De ler `config.subFields`, `config.layouts` e `config.options.choices` do JSONB → passa a ler das relações já resolvidas pelo SSR (subfields, layouts, choices vindos das tabelas).
- `resolveFieldValue()` para `group`, `repeater`, `flexible_content` itera sobre `field.subFields`, `field.config.layouts` e `field.config.options.choices` — passa a iterar sobre as estruturas resolvidas pelo SSR (arrays de subfields/layouts/choices).

---

### 5.4 Camada Plugin SDK

**Arquivos envolvidos:**
- `packages/cms/src/plugin-sdk/index.ts` — tipos `FieldTypeDefinition`, `FieldRendererComponent`, `PluginAPI`.
- `packages/cms/src/server/plugins/loader.ts` — carregamento de plugins e registro de tipos.

**O que já existe:**
- `FieldTypeDefinition` com `type`, `label`, `category`, `icon`, `adminComponentPath`, `adminRendererPath`, `configSchema`, `supportsConditions`, `isPluginType`, `pluginName`.
- `registerFieldType(definition)` no `PluginAPI`.
- Tabela `field_type_extensions` com essas colunas.

**O que falta para portabilidade completa:**
- **Renderer de campo no tema:** quando um plugin registra um tipo com `adminRendererPath`, o tema precisa saber como renderizar esse tipo no frontend público. Atualmente o `field-type-merger.ts` trata apenas tipos conhecidos (text, image, relationship, etc.) e retorna `value as-is` para o resto.
- **Mapeamento de renderer:** o tema precisa de um registro (ex: `fieldRenderers: Record<string, ReactComponent>`) onde plugins podem registrar renderers customizados para tipos de campo. O tema chama esse renderer ao exibir um campo cujo tipo não é nativo.

**Decisão de design:** adicionar ao `ThemePageData` (ou a um contexto de tema) um mapa opcional de renderers de campo. O SSR não precisa serializar componentes React (não pode), então o tema recebe apenas o `type` do field e usa seu próprio registro local de renderers para renderizar. O Plugin SDK documenta que plugins podem expor um renderer no lado do cliente que o tema deve registrar.

---

### 5.5 Camada Theme SDK

**Arquivos envolvidos:**
- `packages/cms/src/theme-sdk/index.ts` — `ThemePageData`, `ContentPage`, `usePageData`, `useTranslations`, etc.

**O que já existe:**
- `ContentPage.fields: Record<string, unknown>` recebe o resultado de `mergeFieldTypeGroupsWithValues`.
- `ThemePageData` inclui `page`, `menus`, `blocks`, `translations`, `seo`, etc.

**O que muda:**
- `ContentPage.fields` continua sendo `Record<string, unknown>`, mas agora é preenchido a partir das tabelas normalizadas via SSR. A estrutura dentro de cada group key é a mesma que o tema já consome (chave = `fieldName`, valor = valor resolvido).
- Para campos de container (group, repeater, flexible_content), a estrutura aninhada (subfields, layouts) vem resolvida pelo SSR.

---

### 5.6 Location Rules (ambos os lados)

**Arquivos envolvidos:**
- `packages/cms/src/server/modules/field-groups.ts` — `resolveRuleValue()` (admin, autenticado).
- `packages/cms/src/server/page-data.ts` — `resolveRuleValueSSR()` (SSR, público).

**O que já existe:**
- Ambos os lados implementam os mesmos parâmetros: `content_type`, `content_slug`, `taxonomy`, `term`, `user_role`, `template`, `post_status`, `block`.
- No SSR, `user_role` e `template` retornam `null` (sem usuário autenticado), conforme documentado.

**O que não muda:**
- As regras continuam sendo grupos AND, regras dentro do grupo OR.
- Não há novas regras nesta fase.

---

### 5.8 Remoção de legados (corte limpo — zero compatibilidade)

**O que deixa de existir (todos os caminhos):**
- JSONB `fields` de `field_type_groups` — **droppado completamente** da tabela. Não é mais fonte da verdade em nenhum caminho de leitura (SSR, editor de conteúdos, endpoint `resolve`).
- `config.subFields` (JSON aninhado) — substituído por linhas em `field_group_fields` com `parentFieldId`.
- `config.layouts` (JSON aninhado) — substituído por linhas em `field_group_field_layouts`.
- `config.options.choices` (objeto JSON) — substituído por linhas em `field_group_field_choices`.

**Não há:**
- Dual-gravação permanente.
- Retrocompatibilidade de schema.
- Coluna `fields` mantida "por compatibilidade".
- breaking change adiado: a coluna é removida nesta mesma etapa.
- Coluna `default_fields` da tabela `content_types` mantida.
- `config_schema` com `fields` array dos block types mantido no modelo antigo.

**Tudo que usa `fields` como JSONB array plano é removido ou migrado para as tabelas normalizadas.**

---

### 5.9 Inventário completo de legados (todos os 11 itens)

A seguir, o inventário exaustivo de todos os lugares no código que ainda tocam o legado (JSONB `fields` da tabela `field_type_groups`, `config.subFields`, `config.layouts`, `config.options.choices`) e precisam ser alterados para fechar o gap de portabilidade.

| # | Arquivo | Linha(s) | Código atual (legado) | O que precisa mudar | Impacto se não mudar |
|---|---------|----------|----------------------|---------------------|----------------------|
| 1 | `packages/cms/src/server/modules/field-groups.ts` | 996-1047 | Endpoint `GET /api/v1/field-groups/resolve/:contentId` faz `db.query.fieldTypeGroups.findMany()` e retorna `group` com a coluna JSONB `fields` dentro de cada grupo. | Montar a árvore de fields a partir das tabelas normalizadas (`field_group_fields`, `field_group_field_layouts`, `field_group_field_choices`) usando a função `buildFieldTree()` existente, em vez de retornar `group.fields` do JSONB. | Campos criados/editados pelo admin **não aparecem no editor de conteúdos**. |
| 2 | `packages/cms/src/server/page-data.ts` | 539-579, especialmente 573 | `resolveFieldTypeGroupsForContent()` faz `db.query.fieldTypeGroups.findMany()` e usa `group.fields as FieldTypeGroupField[]` (JSONB) na linha 573. | Substituir a leitura do JSONB por consultas às tabelas `field_group_fields`, `field_group_field_layouts` e `field_group_field_choices`, montando a árvore recursivamente (fields principais, subfields, layouts, choices). | Campos criados/editados pelo admin **não aparecem no tema SSR**. |
| 3 | `packages/cms/src/server/utils/field-type-merger.ts` | 51-178 | `resolveFieldValue()` lê `field.config?.subFields` (linhas 57, 69), `field.config?.layouts` (linha 95) e `config.options.choices` (linha 136) do JSONB. | Adaptar para iterar sobre estruturas já resolvidas pelo SSR: `field.subfields` (array), `field.layouts` (array com `fields[]`), `field.choices` (array ordenado por `sort_order`). | Subfields, layouts e choices **não são resolvidos no tema**, aparecem vazios. |
| 4 | `packages/cms/admin/src/components/content/DynamicFields.tsx` | 14-27, 135-265 | Interface `FieldDefinition` espera campos planos com `config.choices` (objeto). Renderiza apenas tipos planos (boolean, select, radio, textarea, wysiwyg, input genérico). | Estender a interface para aceitar `choices` (array), `subfields` (array), `layouts` (array aninhado). Adicionar renderização recursiva para Group/Repeater (subfields), Flexible Content (layouts com fields) e choices ordenadas. | Editor de conteúdos **não renderiza subfields, layouts nem choices ordenadas**. |
| 5 | `packages/cms/admin/src/pages/content/ContentEditPage.tsx` | 268, 532 | Passa `meta: content.fields ?? {}` para `DynamicFields` e chama `<DynamicFields contentId={...} value={...} onChange={...} />`. | Não muda código, mas depende do endpoint `resolve` (item 1) e do `DynamicFields` (item 4) estarem corrigidos. | Se o endpoint e o componente não forem corrigidos, o editor de conteúdos não exibe campos novos. |
| 6 | `packages/cms/admin/src/pages/field-groups/FieldGroupEditor.tsx` | 183, 190 | `const [fields, setFields] = useState<FieldNode[]>(group?.fields ?? [])` e `if (group) setFields(group.fields)`. | A tipagem de `group.fields` deve usar `FieldNode` (estrutura normalizada com `subfields`, `layouts`, `choices`) em vez do tipo antigo `FieldGroupField` plano. | O editor individual do grupo pode ter erros de tipo ou não exibir subfields/layouts corretamente. |
| 7 | `packages/cms/admin/src/pages/field-groups/FieldGroupsPage.tsx` | 198, 223, 247, 255, 262, 379, 403, 563, 568, 700-705 | Usa `group.fields` para contagem (`group.fields.length`), preview modal (`previewGroup.fields.map(...)`) e formulário (`formData.fields`). | Ajustar referências para a nova estrutura retornada pelo backend `/:id` (já retorna `fieldTree` das tabelas normalizadas). Verificar se `fieldsCount` e preview usam os dados corretos. | Listagem e preview podem mostrar dados inconsistentes ou vazio. |
| 8 | `packages/cms/src/server/db/schema.ts` | 442 | Coluna `fields: jsonb('fields').default([]).notNull()` ainda existe na tabela `field_type_groups`. | **Dropar completamente** a coluna `fields` da tabela `field_type_groups`. Não há compatibilidade de schema, não há retrocompatibilidade, não há "não dropar nesta etapa". Corte limpo total. | Nenhum impacto funcional, pois nenhum caminho de leitura usa mais o JSONB. |
| 9 | `packages/cms/src/scripts/seed.ts` | 425-426 | `configSchema` dos tipos `group` e `repeater` documenta `subFields: { type: 'array' }` (modelo antigo dentro do config). | Atualizar para refletir que subfields agora são tabelas separadas, não config aninhada. | Documentação inconsistente com a nova arquitetura. |
| 10 | `packages/cms/src/server/utils/field-type-merger.test.ts` | 59, 92, 232, 245 | Testes usam `subFields` dentro de `config` (modelo antigo): `subFields: [{ fieldKey: 'street', ... }]`. | Reescrever testes para a estrutura normalizada (subfields como relação, não como `config.subFields`). | Testes existentes falham ou testam comportamento legado que não existe mais. |
| 11 | `packages/cms/src/server/modules/field-groups.ts` | ~200-225 | Função `buildFieldTree()` já existe e monta a árvore das tabelas normalizadas (usada pelo endpoint `/:id`). | **Não é legado** — é a solução correta. Deve ser **reutilizada** pelo endpoint `resolve` (item 1) e pelo `page-data.ts` (item 2). | Nenhum — é a base para a correção. |

**Resumo dos arquivos que precisam mudar:**

| Prioridade | Arquivo | Mudança |
|------------|---------|---------|
| Crítico | `packages/cms/src/server/modules/field-groups.ts` | Endpoint `resolve/:contentId` monta árvore das tabelas normalizadas (reusar `buildFieldTree`) |
| Crítico | `packages/cms/src/server/page-data.ts` | `resolveFieldTypeGroupsForContent()` lê das tabelas normalizadas, não `group.fields` JSONB |
| Crítico | `packages/cms/src/server/utils/field-type-merger.ts` | `resolveFieldValue()` consome `subfields`/`layouts`/`choices` resolvidos pelo SSR |
| Crítico | `packages/cms/admin/src/components/content/DynamicFields.tsx` | Interface e renderização aceitam `choices` (array), `subfields` (array), `layouts` (array aninhado) |
| Médio | `packages/cms/admin/src/pages/field-groups/FieldGroupEditor.tsx` | Tipagem de `group.fields` usa `FieldNode` |
| Médio | `packages/cms/admin/src/pages/field-groups/FieldGroupsPage.tsx` | Ajustar referências a `group.fields` para a nova estrutura |
| Médio | `packages/cms/src/server/utils/field-type-merger.test.ts` | Reescrever testes para estrutura normalizada |
| Médio | `packages/cms/src/server/modules/field-groups.test.ts` | Criar teste para endpoint `resolve` com estrutura aninhada |
| Médio | `packages/cms/admin/src/components/content/DynamicFields.test.tsx` | Criar teste para renderização aninhada |

**O que NÃO é legado (já está correto na 2.4.0):**
- `buildFieldTree()` em `field-groups.ts` — já monta árvore das tabelas normalizadas.
- Endpoint `GET /api/v1/field-groups/:id` — já lê das tabelas normalizadas.
- Tabelas `field_group_fields`, `field_group_field_layouts`, `field_group_field_choices` — já criadas.
- Migration `0004` — já faz backfill.
- Admin `FieldItem.tsx`, `FieldSettings.tsx`, `SortableList.tsx` — já usam estrutura normalizada.

---

### 5.10 Comunicação admin ↔ tema ↔ editor de conteúdos (fluxo completo)

```
Admin: editar Field Group
  └─> POST/PUT /api/v1/field-groups/:id/fields
        └─> grava em field_group_fields, field_group_field_layouts, field_group_field_choices
              └─> sort_order por escopo (transação atômica)

Admin: editar conteúdo (DynamicFields)
  └─> GET /api/v1/field-groups/resolve/:contentId
        └─> servidor monta árvore das tabelas normalizadas
        └─> retorna grupos com fields, subfields, layouts, choices
  └─> DynamicFields renderiza cada field com seu tipo, choices, subfields, layouts, conditional logic

SSR (leitura do tema)
  └─> page-data.ts: resolveFieldTypeGroupsForContent(page)
        └─> lê field_group_fields (WHERE fieldGroupId = :id AND parentFieldId IS NULL AND layoutId IS NULL ORDER BY sort_order)
        └─> para cada field: lê subfields (parentFieldId = field.id), layouts (layoutId), choices (fieldId)
        └─> field-type-merger.ts: mergeFieldTypeGroupsWithValues(groups, meta)
              └─> resolveFieldValue() itera sobre subfields/layouts/choices resolvidos
        └─> page.fields = resultado
        └─> ThemePageData entregue ao tema

Tema (frontend)
  └─> usePageData().page.fields[groupKey][fieldName] = valor
  └─> para tipos customizados de plugin: usa registro local de renderers (client-side)
```

**Garantia de igualdade de sentido com a release anterior:**
- Um field criado no admin aparece no editor de conteúdos e no tema — mesmo comportamento da release anterior, mas lendo das tabelas normalizadas.
- Subfields de Group/Repeater aparecem aninhados em ambos — mesmo comportamento, mas vindo de linhas separadas.
- Layouts do Flexible Content aparecem com seus próprios campos em ambos — mesmo comportamento, mas vindo da tabela de layouts.
- Choices de Select/Checkbox/Radio/ButtonGroup aparecem ordenadas em ambos — mesmo comportamento, mas vindo da tabela de choices.
- A ordenação (`sort_order`) é preservada do admin para o editor e para o tema.

---

### 5.11 Inventário estendido de legados (itens 12-23)

Além dos 11 itens principais, a varredura exaustiva encontrou mais áreas que tocam o legado e precisam ser alteradas:

| # | Arquivo | Linha(s) | Código atual (legado) | O que precisa mudar | Impacto se não mudar |
|---|---------|----------|----------------------|---------------------|----------------------|
| 12 | `packages/cms/drizzle/0000_green_ogun.sql` | 174 | `"fields" jsonb DEFAULT '[]'::jsonb NOT NULL` na tabela `field_type_groups` | A migration 0004 deve executar `ALTER TABLE field_type_groups DROP COLUMN fields` | Coluna legacy permanece no schema |
| 13 | `packages/cms/drizzle/0002_notifications.sql` | 32-36 | Dados de seed para `field_type_extensions` com `config_schema` contendo `"fields":[{"name":"title",...}]` para block types | Esses são tipos de bloco (hero, cta, gallery, text, image), não field groups. Eles usam `config_schema` com `fields` array — pode ser mantido como está (não é field group) ou migrado separadamente | Block types continuam com `fields` no config_schema, mas não afeta field groups |
| 14 | `packages/cms/src/server/page-data.ts` | 445-471 | Interfaces `FieldTypeGroupField` e `FieldTypeGroup` definidas localmente com modelo antigo (`fieldKey`, `fieldName`, `config?: Record<string, unknown>`) | Substituir por tipos derivados do schema Drizzle (`FieldGroupField`, `FieldGroupFieldLayout`, `FieldGroupFieldChoice`) | Tipos TypeScript inconsistentes com a nova estrutura |
| 15 | `packages/cms/admin/src/pages/field-groups/FieldGroupsPage.tsx` | 26, 49, 74 | Interface `FieldGroupField` local com `fieldKey`, `fieldName`, `fieldType`, `label`, `required` — modelo antigo | Substituir por tipo alinhado com `FieldNode` do `field-types.ts` | Tipagem inconsistente no admin |
| 16 | `packages/cms/src/server/utils/field-type-merger.ts` | 1 | Importa `FieldTypeGroup, FieldTypeGroupField` do schema (tipos antigos) | Atualizar imports para usar os novos tipos do schema Drizzle | Importa tipos que refletem o modelo antigo |
| 17 | `packages/cms/src/server/utils/field-type-merger.test.ts` | 59, 92, 232, 245 | Testes usam `subFields` dentro de `config` (modelo antigo) | Reescrever testes para estrutura normalizada (subfields como relação) | Testes testam comportamento legado que não existe mais |
| 18 | `packages/cms/src/scripts/seed.ts` | 425-426 | `configSchema` dos tipos `group` e `repeater` documenta `subFields: { type: 'array' }` | Atualizar para refletir que subfields são tabelas separadas, não config aninhada | Documentação do seed inconsistente |
| 19 | `packages/cms/themes/default/src/lib/renderMetaFields.tsx` | 1-130 | Renderiza `page.fields` como definition list/table, serializando objetos como JSON string | Pode funcionar com a nova estrutura, mas precisa ser verificado se lida corretamente com subfields/layouts/choices aninhados | Pode renderizar incorretamente campos aninhados no tema |
| 20 | `packages/cms/src/server/db/schema.ts` | 904-915 | Tipo `FieldTypeGroupField` definido manualmente (não vem do Drizzle) com `config?: Record<string, unknown>` | Remover ou substituir por tipo derivado do schema Drizzle | Tipo duplicado e inconsistente |
| 21 | `FUNCIONALIDADES.md` | 653 | Documenta estrutura achatada antiga `{ field_type_groups: [...], resolved_fields: [...] }` | Atualizar documentação para refletir a nova estrutura normalizada | Documentação desatualizada |
| 22 | `docs/superpowers/specs/2026-12-15-field-group-builder-acf-design.md` | 18, 128 | Documenta modelo antigo; diz que coluna `fields` é "mantida para retrocompatibilidade leitura" | Atualizar para dizer que a coluna será droppada completamente | Documentação de design contradiz o corte limpo |
| 23 | `PLAN_IMPLEMENTACAO.md` | 16 | Diz "Backfill: migrar fields existentes do JSONB `fields`" | Atualizar para incluir "Drop da coluna `fields` da tabela `field_type_groups`" | Plano de implementação omite o drop da coluna |

### 5.11 Inventário estendido de legados (itens 12-28)

Além dos 11 itens principais, a varredura exaustiva encontrou mais áreas que tocam o legado e precisam ser alteradas:

| # | Arquivo | Linha(s) | Código atual (legado) | O que precisa mudar | Impacto se não mudar |
|---|---------|----------|----------------------|---------------------|----------------------|
| 12 | `packages/cms/drizzle/0000_green_ogun.sql` | 174 | `"fields" jsonb DEFAULT '[]'::jsonb NOT NULL` na tabela `field_type_groups` | A migration 0004 deve executar `ALTER TABLE field_type_groups DROP COLUMN fields` | Coluna legacy permanece no schema |
| 13 | `packages/cms/drizzle/0002_notifications.sql` | 32-36 | Dados de seed para `field_type_extensions` com `config_schema` contendo `"fields":[{"name":"title",...}]` para block types | Esses são tipos de bloco (hero, cta, gallery, text, image), não field groups. Eles usam `config_schema` com `fields` array — pode ser mantido como está (não é field group) ou migrado separadamente | Block types continuam com `fields` no config_schema, mas não afeta field groups |
| 14 | `packages/cms/src/server/page-data.ts` | 445-471 | Interfaces `FieldTypeGroupField` e `FieldTypeGroup` definidas localmente com modelo antigo (`fieldKey`, `fieldName`, `config?: Record<string, unknown>`) | Substituir por tipos derivados do schema Drizzle (`FieldGroupField`, `FieldGroupFieldLayout`, `FieldGroupFieldChoice`) | Tipos TypeScript inconsistentes com a nova estrutura |
| 15 | `packages/cms/admin/src/pages/field-groups/FieldGroupsPage.tsx` | 26, 49, 74 | Interface `FieldGroupField` local com `fieldKey`, `fieldName`, `fieldType`, `label`, `required` — modelo antigo | Substituir por tipo alinhado com `FieldNode` do `field-types.ts` | Tipagem inconsistente no admin |
| 16 | `packages/cms/src/server/utils/field-type-merger.ts` | 1 | Importa `FieldTypeGroup, FieldTypeGroupField` do schema (tipos antigos) | Atualizar imports para usar os novos tipos do schema Drizzle | Importa tipos que refletem o modelo antigo |
| 17 | `packages/cms/src/server/utils/field-type-merger.test.ts` | 59, 92, 232, 245 | Testes usam `subFields` dentro de `config` (modelo antigo) | Reescrever testes para estrutura normalizada (subfields como relação) | Testes testam comportamento legado que não existe mais |
| 18 | `packages/cms/src/scripts/seed.ts` | 425-426 | `configSchema` dos tipos `group` e `repeater` documenta `subFields: { type: 'array' }` | Atualizar para refletir que subfields são tabelas separadas, não config aninhada | Documentação do seed inconsistente |
| 19 | `packages/cms/themes/default/src/lib/renderMetaFields.tsx` | 1-130 | Renderiza `page.fields` como definition list/table, serializando objetos como JSON string | Pode funcionar com a nova estrutura, mas precisa ser verificado se lida corretamente com subfields/layouts/choices aninhados | Pode renderizar incorretamente campos aninhados no tema |
| 20 | `packages/cms/src/server/db/schema.ts` | 904-915 | Tipo `FieldTypeGroupField` definido manualmente (não vem do Drizzle) com `config?: Record<string, unknown>` | Remover ou substituir por tipo derivado do schema Drizzle | Tipo duplicado e inconsistente |
| 21 | `FUNCIONALIDADES.md` | 653 | Documenta estrutura achatada antiga `{ field_type_groups: [...], resolved_fields: [...] }` | Atualizar documentação para refletir a nova estrutura normalizada | Documentação desatualizada |
| 22 | `docs/superpowers/specs/2026-12-15-field-group-builder-acf-design.md` | 18, 128 | Documenta modelo antigo; diz que coluna `fields` é "mantida para retrocompatibilidade leitura" | Atualizar para dizer que a coluna será droppada completamente | Documentação de design contradiz o corte limpo |
| 23 | `PLAN_IMPLEMENTACAO.md` | 16 | Diz "Backfill: migrar fields existentes do JSONB `fields`" | Atualizar para incluir "Drop da coluna `fields` da tabela `field_type_groups`" | Plano de implementação omite o drop da coluna |
| 24 | `packages/cms/themes/default/src/components/Page.tsx` | 97 | `<MetaFields fields={page.fields} skipKeys={['seo', 'internal']} />` | Verificar se renderiza corretamente a nova estrutura aninhada (subfields, layouts, choices) | Pode renderizar incorretamente campos aninhados no tema |
| 25 | `packages/cms/themes/default/src/components/Post.tsx` | 92 | `<MetaFields fields={page.fields} skipKeys={['seo', 'internal']} />` | Verificar se renderiza corretamente a nova estrutura aninhada (subfields, layouts, choices) | Pode renderizar incorretamente campos aninhados no tema |
| 26 | `packages/cms/src/server/db/schema.ts` | 141 | `defaultFields: jsonb('default_fields').default({}).notNull()` na tabela `content_types` | Este é um campo separado de `content_types`, não relacionado ao `fields` de `field_type_groups`. Verificar se precisa de alteração. | Campo separado, não afeta field groups diretamente |

**Sistemas paralelos (não são legado dos field groups, não precisam mudar para o corte limpo):**
- `packages/cms/src/blocks/registry.ts` — `createBlockFromFieldType` lê `configSchema.fields` de `field_type_extensions`. Sistema de blocks de conteúdo, separado dos field groups.
- `packages/cms/admin/src/lib/blocks/registry.ts` — `getAdminBlockTypes` retorna `fields` de block definitions. Sistema paralelo.
- `packages/cms/admin/src/hooks/useBlockRegistry.ts` — `blockTypes` com `fields`. Sistema paralelo.
- `packages/cms/drizzle/meta/*.json` — Snapshots gerados automaticamente pelo drizzle-kit. Não precisam ser editados manualmente.

---

### 5.12 Arquivos que NÃO precisam mudar (já estão corretos na 2.4.0)

- `buildFieldTree()` em `field-groups.ts` — já monta árvore das tabelas normalizadas.
- Endpoint `GET /api/v1/field-groups/:id` — já lê das tabelas normalizadas.
- Tabelas `field_group_fields`, `field_group_field_layouts`, `field_group_field_choices` — já criadas.
- Migration `0004_field_group_fields.sql` — já faz backfill (precisa adicionar o `DROP COLUMN fields`).
- Admin `FieldItem.tsx`, `FieldSettings.tsx`, `SortableList.tsx`, `DragHandle.tsx`, `FieldTypeSelector.tsx` — já usam estrutura normalizada.
- `packages/cms/admin/src/lib/field-types.ts` — já tem tipos normalizados (`FieldNode`, `FieldLayout`, `FieldChoice`).
- `packages/cms/admin/src/lib/field-registry.ts` — já tem os 35 tipos com schema Zod.

---

### 5.13 Expansão futura (não-goal desta etapa — não implementar agora) — SUPERSeded

**Status:** Superseded pela ADR-0006 (remoção do sistema de Blocks, release v2.5.0).

**Unificação do sistema de blocks com o Field Group Builder (ACF Blocks)**

O sistema de blocks de conteúdo (`packages/cms/src/blocks/registry.ts`, `packages/cms/admin/src/lib/blocks/registry.ts`, `packages/cms/admin/src/hooks/useBlockRegistry.ts`) é **paralelo e separado** dos Field Groups. Ele usa `field_type_extensions` (categoria `"block"`) com `config_schema.fields` (array plano de campos), não `field_type_groups.fields`.

**Pode ser unificado no futuro** (escopo fora desta etapa):
- Um Field Group com subfields, repeater e flexible content poderia ser usado como um "ACF Block" inserível no editor de página.
- O `BlocksEditor` e o `BlockRenderer` do tema poderiam deixar de usar `blockRegistry` e passar a consultar Field Groups.
- `registerPluginBlock` / `registerThemeBlock` seriam mapeados para registro de Field Groups.
- O `config_schema.fields` dos block types em `field_type_extensions` seria migrado para `field_group_fields`.
- Blocos existentes (hero, cta, gallery, text, image) seriam redefinidos como Field Groups.

**Por que não fazer agora:**
1. Não está nos 26 critérios obrigatórios de aceitação.
2. O sistema de blocks funciona e não está quebrado.
3. Misturar escopos arrisca quebrar ambos durante o corte limpo dos 23 legados.
4. Não há solicitação para implementar nesta etapa.

**Se implementado futuramente, seria uma fase separada** com seu próprio planejamento, testes e verificação de regressão.

---

## 6. Migração e dados existentes

- **Migration `0004_field_group_fields.sql`** (já criada e validada contra PostgreSQL 16):
  - Cria as 3 tabelas normalizadas.
  - Faz backfill do JSONB `fields` existente para `field_group_fields` (IDs UUID estáveis, `sortOrder` preservado).
  - Não backfill layouts nem choices (não existiam no modelo anterior).
  - **Drops a coluna `fields` da tabela `field_type_groups`** — corte limpo total, zero compatibilidade com legado.
- **Após esta fase:** o JSONB `fields` **não existe mais** na tabela `field_type_groups`. Não há leitura, não há gravação, não há compatibilidade.

---

## 7. Critérios de aceitação (obrigatórios)

1. Campo criado pelo admin aparece no tema via SSR (endereço: `page.fields[groupKey][fieldName]`).
2. Campo criado pelo admin aparece no editor de conteúdos (`DynamicFields`).
3. Subfield de Group aparece aninhado no tema e no editor de conteúdos.
4. Subfield de Repeater aparece em cada linha do repeater no tema e no editor.
5. Layouts do Flexible Content aparecem com seus próprios fields no tema e no editor.
6. Choices de Select/Checkbox/Radio/ButtonGroup aparecem ordenadas no tema e no editor.
7. Reordenação (drag and drop) no admin reflete na ordem exibida pelo tema e pelo editor.
8. Location rules funcionam no SSR e no editor de conteúdos (grupos AND, regras OR).
9. Dados existentes (criados antes da 2.4.0) continuam visíveis no tema e no editor após migration 0004.
10. Testes de SSR cobrem resolve de groups e fields.
11. Testes do endpoint `resolve` cobrem a nova estrutura aninhada (subfields, layouts, choices).
12. Testes de `DynamicFields` cobrem renderização de subfields, layouts e choices.
13. Testes de field-type-merger cobrem subfields, layouts e choices.
14. typecheck, lint e testes passam.
15. `verify-release.sh` passa (ou o único bloqueio é porta ocupada localmente, não código).
16. `graphify update .` executado.
17. CHANGELOG atualizado.

---

## 8. O que fica para o builder (detalhes de implementação)

- Consultas Drizzle exatas em `page-data.ts` para buscar fields/subfields/layouts/choices das novas tabelas.
- Atualização do endpoint `resolve` em `field-groups.ts` para montar a resposta a partir das tabelas normalizadas.
- Adaptação de `resolveFieldValue()` em `field-type-merger.ts` para consumir estruturas resolvidas pelo SSR em vez de `config.subFields`/`config.layouts`/`config.options.choices`.
- Adaptação de `DynamicFields.tsx` para consumir a estrutura aninhada (subfields, layouts, choices como arrays).
- Tipo TypeScript para a árvore resolvida pelo SSR (subfields, layouts, choices já montados).
- Testes Vitest para SSR, endpoint `resolve`, `DynamicFields` e field-type-merger.
- Atualização do `plugin-sdk/index.ts` com documentação do registro de renderers de campo (client-side, no tema).
- i18n: nenhuma chave nova necessária (não há UI nova).

---

**Aprovação:** este design doc é o contrato para a fase de fechamento de gaps, agora incluindo o editor de conteúdos e a remoção de legados. Com sua aprovação, escrevo o plano de implementação detalhado (fases, arquivos exatos, testes por camada) e então executo. Quer ajustar algo antes de eu escrever o plano? Caso contrário, aprovo e prossigo para o plano.