# Field Group Portability Gaps — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fechar os gaps de portabilidade da release 2.4.0: fazer com que campos criados/ editados no admin (tabelas normalizadas `field_group_fields`, `field_group_field_layouts`, `field_group_field_choices`) apareçam tanto no editor de conteúdos (`DynamicFields` + endpoint `resolve`) quanto no tema SSR (`page-data.ts` + `field-type-merger`), removendo o JSONB legado `fields` como fonte da verdade.

**Architecture:** Abordagem B (migração completa do caminho de leitura). Gravação continua apenas nas tabelas normalizadas (já feito na 2.4.0). Leitura é unificada: endpoint `resolve`, SSR e `field-type-merger` consomem as tabelas normalizadas. `DynamicFields` renderiza subfields, layouts e choices aninhados. Sem dual-gravação permanente.

**Tech Stack:** Bun, React 19, TanStack Query, Hono, Drizzle ORM, PostgreSQL, shadcn/ui (Radix), Tailwind, lucide-react, Vitest, oxlint, TypeScript.

**Spec:** `docs/superpowers/specs/2026-12-15-field-group-builder-portability-gaps-design.md`

## Global Constraints

- Não quebrar APIs existentes (`/api/v1/field-groups`, `/api/v1/field-groups/resolve/:contentId`).
- `verify-release.sh` deve passar antes do merge (server up, tabelas criadas, dev sem erros).
- Commits em inglês; comentários de código em inglês; user-facing copy via i18n (`t()` keys).
- Não push direto para `main`; PR na branch `release/v2.4.0`.
- `graphify update .` executado após mudanças.
- O caminho SSR deve funcionar sem usuário autenticado (contexto público).
- Não deixar dual-gravação permanente (fonte única da verdade: tabelas normalizadas).

## Review Focus

1. **Endpoint `resolve` retorna estrutura aninhada:** campos com `subfields`, `layouts`, `choices` como arrays ordenados por `sort_order` (não apenas planos).
2. **`DynamicFields` renderiza subfields e layouts:** Group/Repeater mostram subfields aninhados; Flexible Content mostra seleção de layout com fields próprios.
3. **Choices ordenadas no editor e no tema:** Select/Checkbox/Radio/ButtonGroup exibem choices na ordem de `sort_order`.
4. **SSR lê das tabelas normalizadas:** `page.fields[groupKey][fieldName]` preenchido a partir de `field_group_fields` etc., não do JSONB `fields`.
5. **Dados existentes sobrevivem à migration 0004:** groups criados antes da 2.4.0 continuam visíveis no tema e no editor.

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `packages/cms/src/server/modules/field-groups.ts` | Modify | Endpoint `resolve` monta árvore das tabelas normalizadas (fields, subfields, layouts, choices). |
| `packages/cms/src/server/page-data.ts` | Modify | `resolveFieldTypeGroupsForContent()` lê das tabelas normalizadas em vez de `group.fields` JSONB. |
| `packages/cms/src/server/utils/field-type-merger.ts` | Modify | `resolveFieldValue()` itera sobre subfields/layouts/choices resolvidos pelo SSR, não `config.subFields`/`config.layouts`/`config.options.choices`. |
| `packages/cms/admin/src/components/content/DynamicFields.tsx` | Modify | Interface `FieldDefinition` estendida com `choices` (array), `subfields` (array), `layouts` (array). Renderiza aninhados. |
| `packages/cms/admin/src/lib/field-types.ts` | Create | Tipos compartilhados para a árvore resolvida (FieldNode resolvido, FieldChoice, FieldLayout com filhos). |
| `packages/cms/admin/src/components/content/DynamicFields.test.tsx` | Create | Testes de renderização: subfields, layouts, choices, conditional logic, ordenação. |
| `packages/cms/src/server/utils/field-type-merger.test.ts` | Create | Testes de `mergeFieldTypeGroupsWithValues` e `resolveFieldValue` com subfields, layouts, choices. |
| `packages/cms/src/server/modules/field-groups.test.ts` | Create | Testes do endpoint `resolve`: estrutura aninhada, ordenação, location rules. |
| `packages/cms/drizzle/0004_field_group_fields.sql` | Modify (opcional) | Garantir que backfill também popularia layouts/choices se existirem no JSONB legado (não existem na 2.4.0, mas deixar pronto). |
| `docs/superpowers/specs/2026-12-15-field-group-builder-portability-gaps-design.md` | Modify | Já criado; manter sincronizado com decisões de implementação. |

---

## Tasks

### Task 1: Endpoint `resolve` monta árvore das tabelas normalizadas

**Files:**
- Modify: `packages/cms/src/server/modules/field-groups.ts`
- Test: Create `packages/cms/src/server/modules/field-groups.test.ts`

**Interfaces:**
- Consumes: `field_group_fields`, `field_group_field_layouts`, `field_group_field_choices` tabelas (Drizzle).
- Produces: função `resolveFieldGroupTree(groupId)` que retorna `{ id, fieldKey, fieldName, fieldType, label, instructions, required, config, validation, conditionalLogic, sortOrder, fieldVisibility, choices[], subfields[], layouts[] }` recursivamente.

- [ ] **Step 1: Write the failing test**

```ts
// field-groups.test.ts
it('resolve returns nested tree from normalized tables', async () => {
  // cria group com field tipo group com subfield, e field tipo flexible_content com layout com field
  // chama o handler de resolve (ou a lógica de montagem da árvore)
  // espera: fields[0].subfields.length === 1, fields[1].layouts[0].fields.length === 1
});
```

Run: `cd packages/cms && bun run test src/server/modules/field-groups.test.ts`
Expected: FAIL (função não existe / endpoint não retorna aninhado).

- [ ] **Step 2: Implement `resolveFieldGroupTree` em `field-groups.ts`**

Função recursiva que, dado um `fieldGroupId`, busca fields principais (`parentFieldId IS NULL AND layoutId IS NULL`) ordenados por `sort_order`, e para cada field busca subfields (`parentFieldId = field.id`), layouts (`parentFieldId = field.id` → depois seus fields via `layoutId`), e choices (`fieldId = field.id`).

- [ ] **Step 3: Run test to verify it passes**

Run: `cd packages/cms && bun run test src/server/modules/field-groups.test.ts`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add packages/cms/src/server/modules/field-groups.ts packages/cms/src/server/modules/field-groups.test.ts
git commit -m "feat(server): resolve endpoint monta árvore das tabelas normalizadas"
```

---

### Task 2: SSR lê das tabelas normalizadas (`page-data.ts`)

**Files:**
- Modify: `packages/cms/src/server/page-data.ts`

**Interfaces:**
- Consumes: `resolveFieldGroupTree` (ou lógica equivalente injetada) das tabelas normalizadas.
- Produces: `resolveFieldTypeGroupsForContent(page)` retorna `FieldTypeGroup[]` com `fields` preenchido a partir das tabelas normalizadas (não `group.fields` JSONB).

- [ ] **Step 1: Write the failing test**

```ts
// page-data.test.ts (ou adicionar ao field-groups.test.ts)
it('resolveFieldTypeGroupsForContent reads normalized tables', async () => {
  // mock db com field_group_fields populado
  // espera: campos vindos das tabelas normalizadas aparecem no resultado
});
```

Run: `cd packages/cms && bun run test src/server/page-data.test.ts`
Expected: FAIL.

- [ ] **Step 2: Implement em `page-data.ts`**

Substituir a leitura de `group.fields` (JSONB) por consulta às tabelas `field_group_fields`, `field_group_field_layouts`, `field_group_field_choices`.

- [ ] **Step 3: Run test to verify it passes**

Run: `cd packages/cms && bun run test src/server/page-data.test.ts`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add packages/cms/src/server/page-data.ts
git commit -m "feat(ssr): page-data lê field groups das tabelas normalizadas"
```

---

### Task 3: `field-type-merger` consome estruturas resolvidas

**Files:**
- Modify: `packages/cms/src/server/utils/field-type-merger.ts`
- Test: Create `packages/cms/src/server/utils/field-type-merger.test.ts`

**Interfaces:**
- Consumes: `groups` com `fields` já contendo `subfields`, `layouts`, `choices` (resolvidos pelo SSR).
- Produces: `mergeFieldTypeGroupsWithValues(groups, meta)` e `resolveFieldValue(field, value)` que iteram sobre `field.subFields`, `field.layouts` (array com `fields`), `field.choices` em vez de `config.subFields`, `config.layouts`, `config.options.choices`.

- [ ] **Step 1: Write the failing test**

```ts
// field-type-merger.test.ts
it('resolveFieldValue handles subfields from normalized structure', async () => {
  // field tipo group com subfields array resolvido
  // espera: resultado contém cada subfield resolvido
});

it('resolveFieldValue handles layouts from normalized structure', async () => {
  // field tipo flexible_content com layouts array (cada um com fields)
  // espera: resultado contém layouts com seus fields resolvidos
});

it('resolveFieldValue handles choices from normalized structure', async () => {
  // field tipo select com choices array
  // espera: choices aparecem ordenadas
});
```

Run: `cd packages/cms && bun run test src/server/utils/field-type-merger.test.ts`
Expected: FAIL.

- [ ] **Step 2: Implement em `field-type-merger.ts`**

Adaptar `resolveFieldValue` para `group`/`repeater` iterar `field.subFields` (array), para `flexible_content` iterar `field.layouts` (array de `{ id, name, label, fields[] }`), e para choice types usar `field.choices` (array).

- [ ] **Step 3: Run test to verify it passes**

Run: `cd packages/cms && bun run test src/server/utils/field-type-merger.test.ts`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add packages/cms/src/server/utils/field-type-merger.ts packages/cms/src/server/utils/field-type-merger.test.ts
git commit -m "feat(ssr): field-type-merger consome estrutura normalizada"
```

---

### Task 4: `DynamicFields` renderiza estrutura aninhada

**Files:**
- Modify: `packages/cms/admin/src/components/content/DynamicFields.tsx`
- Test: Create `packages/cms/admin/src/components/content/DynamicFields.test.tsx`

**Interfaces:**
- Consumes: `groups` com fields contendo `choices` (array), `subfields` (array), `layouts` (array de `{ id, name, label, fields[] }`).
- Produces: JSX renderizando fields planos, subfields aninhados (Group/Repeater), layouts do Flexible Content, choices ordenadas, conditional logic.

- [ ] **Step 1: Write the failing test**

```tsx
// DynamicFields.test.tsx
it('renders subfields of a group field', () => {
  // render DynamicFields com group contendo subfield
  // espera: subfield aparece na tela
});

it('renders layouts of flexible_content', () => {
  // render com flexible_content contendo layout com field
  // espera: layout aparece com seu field
});

it('renders choices ordered by sortOrder', () => {
  // render com select contendo choices [B, A] por sort_order
  // espera: opções aparecem na ordem B, A
});
```

Run: `cd packages/cms/admin && bun run test src/components/content/DynamicFields.test.tsx`
Expected: FAIL.

- [ ] **Step 2: Implement em `DynamicFields.tsx`**

Estender interface `FieldDefinition` com `choices: Array<{id, label, value, isDefault, sortOrder}>`, `subfields: FieldDefinition[]`, `layouts: Array<{id, name, label, fields[]}>`. Adicionar renderização recursiva para subfields e layouts, e render de choices ordenadas.

- [ ] **Step 3: Run test to verify it passes**

Run: `cd packages/cms/admin && bun run test src/components/content/DynamicFields.test.tsx`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add packages/cms/admin/src/components/content/DynamicFields.tsx packages/cms/admin/src/components/content/DynamicFields.test.tsx
git commit -m "feat(admin): DynamicFields renderiza subfields, layouts e choices aninhados"
```

---

### Task 5: Tipos compartilhados para árvore resolvida

**Files:**
- Create: `packages/cms/admin/src/lib/field-types.ts` (se ainda não existe com essa responsabilidade) — ou reutilizar o existente.
- Modify: `packages/cms/admin/src/lib/field-types.ts` se precisar adicionar tipos de resolução.

**Interfaces:**
- Produces: tipos `ResolvedFieldNode`, `ResolvedFieldChoice`, `ResolvedFieldLayout` usados pelo `DynamicFields` e possivelmente pelo SSR (via tipos compartilhados ou adaptação).

- [ ] **Step 1: Definir tipos**

Criar/atualizar `field-types.ts` com interfaces para a árvore resolvida (fields com `choices[]`, `subfields[]`, `layouts[]`).

- [ ] **Step 2: Commit**

```bash
git add packages/cms/admin/src/lib/field-types.ts
git commit -m "feat(admin): tipos para árvore de field groups resolvida"
```

*(Este task pode ser mesclado com Task 4 se os tipos forem definidos dentro do mesmo arquivo.)*

---

### Task 6: Remoção de legados e validação de não-dupla-gravação

**Files:**
- Modify: `packages/cms/src/server/modules/field-groups.ts` (garantir que `resolve` não lê `group.fields` JSONB).
- Modify: `packages/cms/src/server/page-data.ts` (garantir que não lê `group.fields` JSONB).
- Modify: `packages/cms/src/server/utils/field-type-merger.ts` (garantir que não lê `config.subFields`/`config.layouts`/`config.options.choices`).

**Interfaces:**
- Consumes: nada novo.
- Produces: confirmação de que todos os caminhos de leitura usam apenas tabelas normalizadas.

- [ ] **Step 1: Auditar referências ao JSONB `fields`**

Buscar todas as referências a `group.fields`, `config.subFields`, `config.layouts`, `config.options.choices` nos caminhos de leitura. Confirmar que não existem mais.

- [ ] **Step 2: Commit**

```bash
git add <arquivos ajustados>
git commit -m "chore: remover leitura do JSONB legado fields como fonte da verdade"
```

---

### Task 7: Plugin SDK — documentar renderers de campo client-side

**Files:**
- Modify: `packages/cms/src/plugin-sdk/index.ts`

**Interfaces:**
- Produces: documentação (comentários/JSDoc) no `FieldTypeDefinition` e `PluginAPI` sobre como plugins expõem renderers de campo client-side que o tema registra localmente.

- [ ] **Step 1: Adicionar JSDoc/documentation**

Documentar que `adminRendererPath` é para o admin, e que o tema deve manter um registro local `fieldRenderers: Record<string, ReactComponent>` para tipos customizados.

- [ ] **Step 2: Commit**

```bash
git add packages/cms/src/plugin-sdk/index.ts
git commit -m "docs(plugin-sdk): documentar renderers de campo client-side"
```

---

### Task 8: Verificação final (typecheck, lint, testes, graphify, CHANGELOG)

**Files:**
- Modify: `CHANGELOG.md` (adicionar entrada sobre fechamento de gaps de portabilidade).

- [ ] **Step 1: Rodar typecheck**

Run: `cd packages/cms && bun run typecheck` e `cd packages/cms/admin && bun run typecheck`
Expected: PASS.

- [ ] **Step 2: Rodar lint**

Run: `cd packages/cms/admin && bun run lint` e `cd packages/cms && bun run lint`
Expected: PASS (zero warnings/errors novos).

- [ ] **Step 3: Rodar todos os testes**

Run: `cd packages/cms && bun run test` e `cd packages/cms/admin && bun run test`
Expected: PASS (incluindo os 4 novos arquivos de teste).

- [ ] **Step 4: Rodar graphify**

Run: `cd /home/judah/projetos/proposal-cms-dev && graphify update .`
Expected: grafo atualizado.

- [ ] **Step 5: Atualizar CHANGELOG.md**

Adicionar entrada na versão 2.4.0 sobre fechamento de gaps de portabilidade (editor de conteúdos, SSR, remoção de legados).

- [ ] **Step 6: Commit final**

```bash
git add CHANGELOG.md <arquivos restantes>
git commit -m "chore: fechar gaps de portabilidade e atualizar CHANGELOG"
```

---

## Self-Review

**Spec coverage:** Cada requisito do design doc (seções 5.1 a 5.8 e critérios 1-17) tem pelo menos uma task correspondente:
- Editor de conteúdos → Tasks 1, 4
- SSR → Tasks 2, 3
- Plugin SDK → Task 7
- Theme SDK → Tasks 2, 3 (via `page.fields`)
- Location Rules → já existentes, cobertos pelos testes de Tasks 1 e 2
- Remoção de legados → Task 6
- Testes → Tasks 1, 2, 3, 4
- Verificação final → Task 8

**Step scan:** Cada step é uma ação única com resultado verificável (teste que falha → passa, comando com saída esperada, commit). Nenhum step carrega mais do que uma ação.

**Type consistency:** Os tipos de `field-types.ts` (Task 5) são consumidos por `DynamicFields.tsx` (Task 4) e referenciados nos testes. O `resolveFieldGroupTree` (Task 1) produz a estrutura consumida por `page-data.ts` (Task 2) e `field-type-merger.ts` (Task 3).

**Review Focus:** As 5 classes de falha listadas têm testes dedicados (Tasks 1, 2, 3, 4).

**Proportion:** O plano tem 8 tasks com steps granulares; é proporcional ao spec (não é um transcrição do código).

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-12-15-field-group-portability-gaps.md`. Please review the plan. Does it capture what you want?

**For this plan I recommend Native execution**, because the tasks are tightly coupled through shared interfaces (the resolved tree shape flows from Task 1 → Task 2 → Task 3 → Task 4), and a single implementer can keep those interfaces consistent across the chain without context-switching overhead. A whole-branch review at the end will catch any interface drift.

Which execution approach should we use?

- **Subagent-driven** - fresh subagent per task + fresh reviewer, whole-branch review at end. Most thorough.
- **Native** - I implement every task myself in this session, one fresh reviewer on the whole branch at the end. Cheapest and fastest.

**If Subagent-driven chosen:** I will use `superpowers:subagent-driven-development`.
**If Native chosen:** I will use `superpowers:executing-plans`.
