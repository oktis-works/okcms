# Plano de Implementação — Alinhamento Field Groups + Ocultar Campos Fixos

## Regra de contrato (aprovada)
- Fixo no `ContentPage`: `title`, `slug`, `excerpt`, `body` (TipTap), `featuredImage`, `terms`, `author`, datas, SEO.
- Tudo o resto de apresentação/negócio → `page.fields[chave_do_grupo][nome_do_campo]`.

## Feature adicional solicitada (implementada)
- Na configuração de Field Group: checkboxes para ocultar campos fixos (`excerpt`, `body`, `featuredImage`, `terms`, `author`, datas, `seo`).
- Ocultação extensível por plugins via `GET /api/v1/field-groups/hidden-default-fields` (plugins registram via `configSchema.hidableDefaultFields`).

## Status: TODAS AS FASES IMPLEMENTADAS

### Fase 1 — Ocultar campos fixos nos Field Groups ✅
- [x] 1.1 Coluna `hidden_default_fields` (text[]) em `field_type_groups`
- [x] 1.2 Schemas Zod `fieldGroupCreateSchema` / `fieldGroupUpdateSchema` com `hiddenDefaultFields`
- [x] 1.3 INSERT/UPDATE no módulo `field-groups.ts`
- [x] 1.4 Endpoint `GET /api/v1/field-groups/hidden-default-fields` (extensível por plugins)
- [x] 1.5 `hiddenDefaultFields` na resposta do `resolve` e do `get field group`
- [x] 1.6 Frontend `FieldGroupEditor`: seção com checkboxes + campos de plugin

### Fase 2 — Resolução de field types no servidor ✅
- [x] 2.1 `mergeFieldTypeGroupsWithValuesAsync` + `resolveFieldValueAsync` resolvem image, gallery, relationship, post_object, taxonomy, link
- [x] 2.2 `returnFormat` aplicado; valores inválidos ignorados sem quebrar
- [x] 2.3 Limite de profundidade (MAX_RESOLVE_DEPTH = 5) para relacionamentos
- [x] `page-data.ts` usa a versão async e passa `locale`

### Fase 3 — Editores no Admin ✅
- [x] 3.1 `image` e `gallery` renderizados com `ImageField` / `GalleryField`
- [x] 3.2 `relationship` / `post_object` renderizados com `RelationshipField`
- [x] 3.3 `taxonomy` / `taxonomy_term` renderizados com input de IDs/slugs
- [x] 3.4 `link` renderizado com `LinkField`; `icon_picker` com input de texto
- [x] Esses tipos removidos da tentativa de carga de bundle de plugin (`typesToLoad`)

### Fase 4 — Renderizador TipTap + busca SSR + arquivos ✅
- [x] 4.1 `renderTipTap.tsx` em cada tema (default, blog, ecommerce); converte TipTap JSON → HTML seguro
- [x] 4.2 `buildSearchPage` em `page-data.ts`; `page.search` para `/search?q=...`
- [x] 4.3 `buildArchivePage` agora monta `page.listing` (items + pagination) em vez de `body.posts`

### Fase 5 — Seeds ✅
- [x] 5.1 Field Groups gravados em `content_meta` com chaves: `theme_default_home`, `theme_blog_home`, `theme_blog_post`, `theme_ecommerce_home`, `theme_ecommerce_product`
- [x] 5.2 `body` guarda apenas TipTap; `upsertContent` aceita `meta` gravado em `content_meta`; re-seed preserva `body` já TipTap
- [x] 5.3 View models antigos em `body` não são apagados quando `body` já é documento TipTap
- [x] 5.4 Termo `Best Practices` criado; descrições aplicadas aos termos de série

### Fase 6 — Temas (default, blog, ecommerce) ✅
- [x] 6.1 default: Home lê `page.fields.theme_default_home`; Post/Page renderizam body TipTap; Archive/Search leem `page.listing`
- [x] 6.2 blog: Home lê `page.fields.theme_blog_home`; Post/Page renderizam body; `reading_time` de `fields.theme_blog_post`; Archive/Search usam listing/search
- [x] 6.3 ecommerce: Product lê `page.title`, `page.featuredImage`, `page.terms`, `page.fields.theme_ecommerce_product`; Home/Archive/Search usam card de produto; Page renderiza body
- [x] 6.4 Todos os três temas constroem (`bun run build` OK)

### Fase 7 — Docs, testes, release ✅
- [x] 7.1 Testes do merger (18 pass, 0 fail) — versão síncrona mantida
- [x] 7.2 Build + typecheck dos três temas e do backend (cms) OK
- [x] 7.3 CHANGELOG.md atualizado (versão 2.5.4)
- [x] graphify update . executado

## Status: TODAS AS FASES CONCLUÍDAS E COMITADAS

Branch: `release/v2.5.3` (commit `dc995d1`, pushado para origin)

### Fases 1–7 + integração de mídia + cobertura 100% dos field types + correções de CI — todas ✅

### Correções de CI aplicadas (commit dc995d1)
- Associação label-form control (htmlFor/id) em ImageField, GalleryField, FileField, TaxonomyField, IconPickerField — corrige `getByLabelText` no Testing Library
- Busca de dados de mídia via API (`fetchMediaByIds`) em FileField/GalleryField/ImageField — resolve nomes de arquivos e altText a partir de IDs
- Remoção de imports não usados em GalleryField, MediaPicker, TaxonomyField, IconPickerField
- Remoção de `renderFlexibleContent` não usado no default theme Page.tsx
- Parâmetros `config` não usados renomeados para `_config` em CodeField, TaxonomyField, IconPickerField
- Corrigido operador `??` e `||` misturado sem parênteses em FileField
- typecheck admin + backend OK; builds dos 3 temas OK; lint sem erros (apenas warnings pré-existing)

### Itens do plano que dependem do usuário (não bloqueiam o release)
- [ ] sync-docs e atualização de API.md se necessário (já feito — `sync-docs:check` passa)
- [ ] `./scripts/verify-release.sh` — não rodado localmente (testa projeto scaffoldado, não código-fonte deste repo). CI deve validar após o push das correções acima.
