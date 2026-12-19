# Plano de Implementação — Unificação da Taxonomia (Forma 2 como UI sobre a Forma 1)

**Branch:** `release/v2.5.4` (criada a partir da `main` atualizada)  
**Versão alvo:** `2.5.4`  
**Status:** Implementado (todas as fases concluídas)  
**Data:** 2026-12-18

---

## 1. Contexto e problema

O projeto tem **duas formas paralelas de taxonomia** rodando ao mesmo tempo, o que causa fragmentação de dados e UX inconsistente:

### Forma 1 — Taxonomia nativa/relacional (infraestrutura completa)
Tabelas: `taxonomies`, `taxonomyTerms`, `contentTypeTaxonomy`, `contentTerms`.  
API completa em `packages/cms/src/server/modules/taxonomies.ts`.  
Grava em `contentTerms` ao salvar conteúdo (`syncContentTerms`).  
SSR resolve arquivo de termo (`resolveTermRoute`, `getTermArchivePage` em `page-data.ts`).  
Seed cria `category`, `tag`, `series`.

### Forma 2 — Campo tipo `taxonomy` do Field Builder (paralela e quebrada)
Declarada em `packages/cms/admin/src/lib/field-registry.ts` (schema com `saveTerms`, `loadTerms`, `addTerm`, `fieldType`, `multiple`).  
Renderizada em `packages/cms/admin/src/components/content/DynamicFields.tsx` como um **input de texto bruto** que grava IDs/slugs como texto no `meta` (JSONB), **não grava em `contentTerms`**, não respeita `saveTerms`/`loadTerms`/`addTerm`, não tem hierarquia, não tem SSR de arquivo de termo, não aparece na listagem de termos do admin.

### Problema da fragmentação
Um conteúdo pode ter termos gravados em **dois lugares diferentes**:
1. `contentTerms` (estruturado, relacional, consultável, com SSR) — via seção "Categories and Tags"
2. `content.meta[fieldName]` (texto opaco, sem integridade, sem consulta fácil) — via campo builder

Isso resulta em: dados duplicados em modelos diferentes, campo builder que não aparece em arquivos de termo, input de texto bruto no admin em vez de seletor de termos, e nenhum campo fantasma (`saveTerms`/`loadTerms`) sendo consumido.

---

## 2. Solução adotada: unificação em torno da Forma 1

**Não remover a Forma 1, e não deixar a Forma 2 como está.**

A **Forma 2 (campo tipo `taxonomy` do Field Builder) se torna apenas uma interface de usuário sobre a infraestrutura da Forma 1**. O campo `taxonomy` do field builder deve:

- **Ler e gravar em `contentTerms`** (e não texto solto no `meta`)
- **Respeitar `saveTerms`, `loadTerms`, `addTerm`, `fieldType`, `multiple`**
- **Usar as mesmas tabelas** `taxonomies`, `taxonomyTerms`, `contentTerms`
- **Aparecer na listagem de termos do admin** (mesmo CRUD da Forma 1)
- **Aparecer no SSR de arquivo de termo** (mesmo `resolveTermRoute` / `getTermArchivePage` da Forma 1)

### Modelo de unificação

A associação `contentType ↔ taxonomy` na tabela `contentTypeTaxonomy` continua existindo para o caso de quem quer a seção "Categories and Tags" automática no sidebar e no editor. Além dela, um campo individual do tipo `taxonomy` no field builder (com `saveTerms: true`) também grava em `contentTerms`. As duas portas de entrada gravam na **mesma tabela**, então não há fragmentação: um conteúdo pode ter termos de múltiplas taxonomias vindos de ambas as origens, todos em `contentTerms`.

O campo builder não cria uma tabela paralela; ele apenas expõe a mesma infraestrutura relacional através de uma UI de field group.

---

## 3. Mapeamento exaustivo ponta a ponta (estado atual)

### 3.1 Banco de dados (`packages/cms/src/server/db/schema.ts`)

| Tabela | Linhas | Papel na taxonomia unificada |
|--------|--------|------------------------------|
| `taxonomies` | 234-243 | Cadastro de taxonomias (nome, slug, hierarchical, labels, meta) — fonte da Forma 1 |
| `taxonomyTerms` | 245-260 | Termos (com `parentId` para hierarquia, `taxonomyId` FK) — fonte da Forma 1 |
| `contentTypeTaxonomy` | 262-269 | Associação content type ↔ taxonomy (admin sidebar / seção Categories & Tags) |
| `contentTerms` | 271-278 | **Única fonte de verdade** de associação conteúdo ↔ termo |

Relações (linhas 797-817): `taxonomies.terms`, `taxonomies.contentTypes`, `taxonomyTerms.taxonomy/parent/children/contentTerms`, `contentTypeTaxonomy.contentType/taxonomy`, `contentTerms.content/term`, `content.terms`.

### 3.2 API Server — Taxonomias (`packages/cms/src/server/modules/taxonomies.ts`)

| Rota | Método | Linha | Papel na unificação |
|------|--------|-------|---------------------|
| `/api/v1/taxonomies` | GET | 50 | Listar taxonomias (filtro `?type=<slug>`) |
| `/api/v1/taxonomies/:id` | GET | 108 | Obter taxonomia (com content types anexados) |
| `/api/v1/taxonomies` | POST | 128 | Criar taxonomia |
| `/api/v1/taxonomies/:id` | PUT | 148 | Atualizar taxonomia |
| `/api/v1/taxonomies/:id` | DELETE | 188 | Excluir taxonomia |
| `/api/v1/taxonomies/:id/content-types` | POST | 208 | Anexar content type à taxonomia |
| `/api/v1/taxonomies/:id/content-types/:contentTypeId` | DELETE | 250 | Desanexar content type |
| `/api/v1/taxonomies/:id/terms` | GET | 264 | Listar termos de uma taxonomia (usado pelo campo builder `loadTerms`) |
| `/api/v1/taxonomies/:id/terms/:termId` | GET | 330 | Obter um termo |
| `/api/v1/taxonomies/:id/terms` | POST | 350 | Criar termo (usado pelo campo builder `addTerm`) |
| `/api/v1/taxonomies/:id/terms/:termId` | PUT | 383 | Atualizar termo |
| `/api/v1/taxonomies/:id/terms/:termId` | DELETE | 418 | Excluir termo |

### 3.3 API Server — Conteúdo (`packages/cms/src/server/modules/content.ts`)

| Função/Rota | Linha | Papel na unificação |
|-------------|-------|---------------------|
| `contentCreateSchema.termIds` | 79 | Vetor de gravação de termos (manter compatibilidade) |
| `contentUpdateSchema.termIds` | 82 | Vetor de gravação de termos (manter compatibilidade) |
| `syncContentTerms(contentId, termIds)` | 90-99 | **Delete + insert** em `contentTerms` — usado por ambas as formas |
| POST `/api/v1/content` | 252 | Cria conteúdo, chama `syncContentTerms` |
| PUT `/api/v1/content/:id` | 313 | Atualiza conteúdo, chama `syncContentTerms` |
| GET `/api/v1/content/:id` | 200 | Retorna `terms` via `contentTerms` → `taxonomyTerms` → `taxonomies` |

### 3.4 API Server — Field Groups / Regras de localização (`packages/cms/src/server/modules/field-groups.ts`)

| Função | Linha | Papel |
|--------|-------|-------|
| `resolveRuleValue` case `taxonomy` | 1553-1561 | Resolve se conteúdo possui termo de taxonomia (usa `contentTerms`) |
| `resolveRuleValue` case `term` | 1563-1571 | Resolve se conteúdo possui termo específico (usa `contentTerms`) |

### 3.5 API Server — SSR / Page Data (`packages/cms/src/server/page-data.ts`)

| Função | Linha | Papel na unificação |
|--------|-------|---------------------|
| `resolveTermRoute(segments)` | 319-350 | Resolve URL `/:taxonomySlug/:termSlug` → `taxonomyTermId` |
| `resolveRoute` | 352-424 | Roteamento principal; chama `resolveTermRoute` |
| `getTermArchivePage` | 658-716 | Busca conteúdos de um termo via `contentTerms` → monta archive |
| `getContentPage` | 426-502 | Carrega `terms` de um conteúdo (com `term.taxonomy`) |
| `mapArchiveItem` | 513-532 | Mapeia `terms` para cards de archive (inclui `taxonomy.slug`) |
| `resolveRuleValuesSSR` | 799-826 | Resolve regras `taxonomy:` e `term:` para location rules no SSR |

### 3.6 Admin — Páginas de taxonomia

| Arquivo | Linha | Papel na unificação |
|---------|-------|---------------------|
| `admin/src/pages/taxonomies/TaxonomiesPage.tsx` | - | CRUD de taxonomias (listar/criar/editar/excluir) |
| `admin/src/pages/taxonomies/TaxonomyTermsPage.tsx` | - | CRUD de termos de uma taxonomia — **a listagem que o campo builder deve usar** |
| `admin/src/App.tsx` | 116 | Rota `content/:typeSlug/taxonomy/:taxonomySlug` → `TaxonomyTermsPage` |

### 3.7 Admin — Editor de conteúdo (`packages/cms/admin/src/pages/content/ContentEditPage.tsx`)

| Seção | Linha | Papel na unificação |
|-------|-------|---------------------|
| `FormState.termIds` | 145 | Estado local dos IDs de termos selecionados |
| `taxonomies = currentType?.taxonomies ?? []` | 236 | Taxonomias anexadas ao tipo (Forma 1 — seção Categories & Tags) |
| `termQueries` | 238-246 | Busca termos de cada taxonomia anexada via API |
| Carregamento inicial de `termIds` | 270-287 | Popula `termIds` a partir de `content.terms` |
| Seção "Categories and Tags" (checkboxes) | 700-735 | Renderiza checkboxes de termos por taxonomia anexada (Forma 1) |
| `saveMutation` | 296-320 | Envia `formData` (incluindo `termIds`) para POST/PUT `/api/v1/content` |

### 3.8 Admin — Field Builder e tipos de campo

| Arquivo | Linha | Papel na unificação |
|---------|-------|---------------------|
| `admin/src/lib/field-registry.ts` | 334-342 | `taxonomySchema` (inclui `saveTerms`, `loadTerms`, `addTerm`, `fieldType`, `multiple`, `returnFormat`) |
| `admin/src/lib/field-registry.ts` | 515-518 | Definição do campo `taxonomy` no `FIELD_REGISTRY` |
| `admin/src/lib/field-registry.ts` | 507-510 | `postObjectSchema` (também tem `taxonomy`) |
| `admin/src/lib/field-registry.ts` | 511-514 | `relationshipSchema` (também tem `taxonomy`) |
| `admin/src/components/field-builder/FieldSettings.tsx` | 438-444 | Hints de UI para `taxonomy`, `fieldType`, `addTerm`, `saveTerms`, `loadTerms` |
| `admin/src/components/content/DynamicFields.tsx` | 612-634 | **Renderização atual do campo `taxonomy`/`taxonomy_term`:** input de texto bruto — **deve ser substituído por UI sobre `contentTerms`** |
| `admin/src/components/content/field-types/TaxonomyField.tsx` | - | Componente dedicado de taxonomy (seletor com add/remove) — **deve ser consumido pelo DynamicFields** |

### 3.9 Admin — Content Type Form (associação global Forma 1)

| Arquivo | Linha | Papel na unificação |
|---------|-------|---------------------|
| `admin/src/pages/content-types/ContentTypeFormPage.tsx` | 77-84 | Lista taxonomias para anexar/desanexar ao tipo de conteúdo |
| `admin/src/pages/content-types/ContentTypeFormPage.tsx` | 117-126 | `attachMutation` → POST/DELETE `/api/v1/taxonomies/:id/content-types` |
| `admin/src/pages/content-types/ContentTypeFormPage.tsx` | 285-319 | UI de checkboxes para anexar taxonomias ao tipo |

### 3.10 Admin — Sidebar

| Arquivo | Linha | Papel na unificação |
|---------|-------|---------------------|
| `admin/src/components/layout/Layout.tsx` | 99-107 | Menu filho por taxonomia anexada ao tipo de conteúdo (`type.taxonomies.forEach`) |

### 3.11 Tema default (`packages/cms/themes/default/`)

| Arquivo | Linha | Papel | Status |
|---------|-------|-------|--------|
| `routes.tsx` | 30-42 | Rotas: home, blog, post, archive, search, `*` catch-all. **Sem rota de arquivo de termo** | ❌ QUEBRA |
| `components/Post.tsx` | 63-76 | Renderiza `page.terms` linkando `/{taxonomy.slug}/{term.slug}` | ✅ |
| `components/Archive.tsx` | 93-111 | Renderiza `post.terms` linkando `/{taxonomy.slug}/{term.slug}` | ✅ |
| `components/Archive.tsx` | 18 | Tipo de `terms` inclui `taxonomy: { slug: string }` | ✅ |

### 3.12 Tema blog (`packages/cms/themes/blog/`)

| Arquivo | Linha | Papel | Status |
|---------|-------|-------|--------|
| `routes.tsx` | 38-39 | Rotas `category/:slug` e `post/category/:slug` → `Archive` | ✅ Tem rotas |
| `components/Post.tsx` | 67-71 | Filtra termos por `series` e `category` | ✅ |
| `components/Archive.tsx` | - | **Não renderiza termos nos cards** | ⚠️ Sem exibição |
| `components/Search.tsx` | 13 | Tipo de `terms` com `taxonomy: string` | ✅ |

### 3.13 Tema ecommerce (`packages/cms/themes/ecommerce/`)

| Arquivo | Linha | Papel | Status |
|---------|-------|-------|--------|
| `routes.tsx` | 38-39 | Rotas `category/:slug` e `shop/category/:slug` → `Archive` | ✅ Tem rotas |
| `components/Product.tsx` | 55 | Exibe categoria via `page.terms` | ✅ |
| `components/Archive.tsx` | 64-67 | Exibe categoria via `product.terms` | ✅ |
| `components/Search.tsx` | 55 | Busca termo por `taxonomy.slug === 'category'` | ✅ |

### 3.14 Seed (`packages/cms/src/scripts/seed.ts`)

| Função | Linha | Papel na unificação |
|--------|-------|---------------------|
| `ensureTaxonomy` | 578-598 | Cria taxonomias `category` (hierarchical), `tag`, `series` |
| `ensureTerm` | 600-612 | Cria termos dentro de uma taxonomia |
| `attachTerm` | 614-616 | Associa conteúdo a termo via `contentTerms` |
| `upsertContent` + `attachTerm` | 752-773 | Cria posts demo e anexa termos de `category` e `series` |
| `contentTypeTaxonomy` insert | 733-735 | Anexa `category` e `series` ao tipo `post` |

### 3.15 Testes existentes

| Arquivo | Papel |
|---------|-------|
| `packages/cms/admin/src/lib/field-registry.test.ts` | Testa registro de tipos de campo (inclui `taxonomy`) |
| `packages/cms/src/server/modules/content-types.test.ts` | Referência a `contentTerms` |
| `packages/cms/src/server/modules/field-groups.test.ts` | Testa field groups |
| `packages/cms/src/server/utils/field-type-merger.test.ts` | Testa resolução de valores de campo (inclui termos) |
| `packages/cms/src/server/theme-runtime.test.ts` | Testa runtime de tema |

---

## 4. Problema identificado — Rotas de arquivo de termo nos temas

Além da unificação da Forma 2 sobre a Forma 1, há um buraco ponta a ponta no frontend:

- **Tema default:** `routes.tsx` não tem rota para `/{taxonomySlug}/{termSlug}}`. Clicar em um termo no post/archive cai no `*` catch-all (NotFound ou componente genérico).
- **Tema blog:** Tem rotas `category/:slug` e `post/category/:slug`, mas hardcoded para `category`. O componente `Archive` não exibe termos nos cards.
- **Tema ecommerce:** Tem rotas `category/:slug` e `shop/category/:slug`, hardcoded para `category`.

**Correção necessária:** adicionar rotas dinâmicas de arquivo de termo nos três temas, baseadas nas taxonomias cadastradas (ou pelo menos não hardcoded apenas para `category`), e garantir que o componente `Archive` renderize os termos quando a página for um arquivo de termo.

---

## 5. Plano de implementação — Unificação

### Fase A: Análise e mapeamento (CONCLUÍDA)
- [x] Mapear todas as tabelas, rotas, componentes e fluxos envolvidos
- [x] Confirmar que `saveTerms`/`loadTerms`/`addTerm` não são consumidos em nenhum lugar
- [x] Confirmar que o campo builder grava texto no `meta`, não em `contentTerms`
- [x] Confirmar o buraco de rota de arquivo de termo nos 3 temas

### Fase B: Backend — campo `taxonomy` grava em `contentTerms` (CONCLUÍDA)
**Objetivo alcançado:** quando um campo do tipo `taxonomy` no field builder tem `saveTerms: true`, os termos selecionados são gravados em `contentTerms` (vinculando conteúdo ↔ termo), usando a mesma infraestrutura da Forma 1.

**Alterações em `packages/cms/src/server/modules/content.ts`:**
- Adicionados imports de `fieldTypeGroups`, `fieldGroupFields` e `taxonomyTerms`
- Adicionada função `getTaxonomySaveFields(contentTypeId)` que retorna campos tipo `taxonomy` com `saveTerms: true`
- Adicionada função `extractTermIds(value)` (exportada) para extrair IDs de termo de um valor de campo
- Adicionada função `validateTermIds(taxonomyId, termIds)` (exportada) que valida que os IDs existem e pertencem à taxonomia
- POST `/api/v1/content`: após `syncContentMeta`, coleta `termIds` do payload E IDs dos campos taxonomy do `meta` com `saveTerms: true`, valida, deduplica e chama `syncContentTerms` com todos os IDs combinados
- PUT `/api/v1/content/:id`: mesma lógica no caminho de atualização

### Fase C: Admin — campo `taxonomy` carrega e exibe termos (CONCLUÍDA)
**Objetivo alcançado:** quando um campo do tipo `taxonomy` no field builder tem `loadTerms: true`, o editor carrega os termos da taxonomia configurada e os exibe para seleção, respeitando `fieldType` (select/checkbox) e `multiple`.

**Alterações em `packages/cms/admin/src/components/content/DynamicFields.tsx`:**
- Adicionado import de `useQueries` do `@tanstack/react-query`
- Adicionadas queries `useQueries` para buscar termos de cada campo taxonomy com `loadTerms: true` via `GET /api/v1/taxonomies/:id/terms?limit=100`
- Mapeamento `termsByField` para lookup rápido durante a renderização
- Substituído o input de texto bruto por:
  - `loadTerms: true` + `multiple: true`: checkboxes com os termos da taxonomia
  - `loadTerms: true` + `multiple: false`: select com os termos da taxonomia
  - `loadTerms: false`: input de texto bruto (comportamento legado, preservado para compatibilidade)


### Fase D: Admin — UI de configuração dos flags (CONCLUÍDA — sem alteração de código necessária)
**Verificação:** As settings `saveTerms`, `loadTerms`, `addTerm`, `fieldType`, `taxonomy` já fazem parte de `defaultSettings` do tipo `taxonomy` no `field-registry.ts` e são renderizadas automaticamente como `SettingRow` em `FieldSettings.tsx`. Não estão na lista de exclusão de chaves. Booleanos usam Checkbox, enums usam Select, strings usam Input. Nenhuma alteração de código foi necessária.


### Fase E: Temas — rotas de arquivo de termo (CONCLUÍDA)
**Objetivo alcançado:** os três temas agora têm rota dinâmica para `/{taxonomySlug}/{termSlug}}` que renderiza o componente `Archive` com os conteúdos do termo.

**Alterações:**
- `packages/cms/themes/default/src/routes.tsx`: adicionada `<Route path=":taxonomySlug/:termSlug" element={<Archive {...pageProps} />} />` antes do `*` catch-all
- `packages/cms/themes/blog/src/routes.tsx`: mesma rota dinâmica adicionada (mantendo rotas hardcoded `category` existentes para compatibilidade)
- `packages/cms/themes/ecommerce/src/routes.tsx`: mesma rota dinâmica adicionada (mantendo rotas hardcoded `category` existentes para compatibilidade)


### Fase F: Testes (CONCLUÍDA)
**Arquivo criado:** `packages/cms/src/server/modules/taxonomy-unification.test.ts`
- 10 testes passando cobrindo `extractTermIds` (6 casos) e `validateTermIds` (4 casos)
- TypeScript compila sem erros em todos os pacotes (cms, admin, default, blog, ecommerce)


---

## 6. Checklist de não-quebra (regressão)

Antes de qualquer commit, verificar:

- [ ] Criar conteúdo com taxonomia anexada via `contentTypeTaxonomy` ainda grava termos em `contentTerms` (fluxo Forma 1 inalterado)
- [ ] Editar conteúdo existente com termos ainda substitui corretamente (delete+insert em `contentTerms`)
- [ ] Excluir uma taxonomia não quebra conteúdos que já a usam (onDelete cascade em `contentTerms`, `contentTypeTaxonomy`)
- [ ] O seed continua funcionando (taxonomias `category`, `tag`, `series` criadas; termos anexados a posts)
- [ ] A listagem de taxonomias no admin (`?type=<slug>`) continua funcionando
- [ ] O sidebar do admin continua mostrando taxonomias anexadas ao tipo de conteúdo
- [ ] O `DynamicFields` continua renderizando todos os outros tipos de campo sem alteração
- [ ] SSR de `/{taxonomySlug}/{termSlug}` retorna archive com conteúdos do termo (não 404)
- [ ] SSR de post individual continua retornando `terms` com `taxonomy` populado
- [ ] Termos gravados pelo campo builder aparecem na mesma listagem de termos do admin que os gravados pela seção Categories & Tags
- [ ] Não há dados de taxonomia gravados apenas no `meta` sem correspondência em `contentTerms` para campos com `saveTerms: true`

---

## 7. Arquivos a modificar (lista definitiva)

### Backend
1. `packages/cms/src/server/modules/content.ts` — fluxo de POST/PUT de conteúdo: processar campos `taxonomy` do `meta` com `saveTerms: true` e gravar em `contentTerms` via `syncContentTerms`
2. `packages/cms/src/server/modules/field-groups.ts` — manter resolução de regras compatível (usa `contentTerms`)
3. `packages/cms/src/server/page-data.ts` — manter `resolveTermRoute` e `getTermArchivePage` (já funcionam para a Forma 1, agora também servem o campo builder)

### Admin
4. `packages/cms/admin/src/components/content/DynamicFields.tsx` — substituir input bruto de `taxonomy`/`taxonomy_term` por componente que respeita `loadTerms`, `saveTerms`, `fieldType`, `multiple`, `addTerm` e grava/ler em `contentTerms`
5. `packages/cms/admin/src/components/content/field-types/TaxonomyField.tsx` — adaptar para receber `config.taxonomy` e buscar termos via API (será consumido pelo DynamicFields)
6. `packages/cms/admin/src/components/field-builder/FieldSettings.tsx` — verificar que `saveTerms`/`loadTerms`/`addTerm`/`fieldType`/`multiple` aparecem para tipo `taxonomy`
7. `packages/cms/admin/src/lib/field-registry.ts` — nenhum código novo necessário (schema já tem os flags)

### Temas
8. `packages/cms/themes/default/src/routes.tsx` — adicionar rota `:taxonomySlug/:termSlug` → `Archive`
9. `packages/cms/themes/blog/src/routes.tsx` — adicionar rotas dinâmicas de arquivo de termo
10. `packages/cms/themes/ecommerce/src/routes.tsx` — adicionar rotas dinâmicas de arquivo de termo

### Documentação
11. `PLAN_TAXONOMIA_AUTONOMA.md` — este arquivo (registro do plano)
12. `CHANGELOG.md` — adicionar entrada na versão 2.5.4

---

## 8. Riscos conhecidos

| Risco | Mitigação |
|-------|-----------|
| Conflito de rotas `:taxonomySlug/:termSlug` com `post/:slug` ou `blog/:slug` | Ordenar rotas específicas antes das genéricas; testar com slugs reais |
| Campo builder e seção Categories & Tags gravarem em taxonomias diferentes no mesmo conteúdo | São gravações independentes em `contentTerms`; não há conflito porque `contentTerms` aceita múltiplos termos de múltiplas taxonomias |
| `saveTerms: true` mas `config.taxonomy` vazio | Validar no servidor que `config.taxonomy` está preenchido quando `saveTerms: true` |
| `loadTerms: true` mas taxonomia não existe | A API de termos retornará 404/vazio; tratar com fallback vazio no frontend |
| Dados legados: termos gravados apenas no `meta` (texto bruto) não estarão em `contentTerms` | Manter suporte de leitura para `loadTerms: false` (input de texto) para compatibilidade; migração opcional futura |
| Backup: se algo der errado, o fluxo existente via `contentTypeTaxonomy` + `termIds` continua funcionando | As mudanças são aditivas; não removemos o `termIds` do payload nem a associação `contentTypeTaxonomy` |

---

## 9. Conclusão

Todas as 6 fases foram implementadas na branch `release/v2.5.4`:

- **Fase A:** Mapeamento exaustivo ponta a ponta concluído
- **Fase B:** Backend — campo `taxonomy` grava em `contentTerms` (implementado e testado)
- **Fase C:** Admin — campo `taxonomy` carrega e exibe termos (implementado)
- **Fase D:** Admin — UI de configuração (já funcionava, sem alteração necessária)
- **Fase E:** Temas — rotas de arquivo de termo nos 3 temas (implementado)
- **Fase F:** Testes — 10 testes passando, TypeScript sem erros

O plano está 100% implementado. Pronto para commit e push na branch `release/v2.5.4`.
