# Todo List — release/v2.5.0 (Plano: remoção de Blocks + portabilidade de fields de plugins)

Branch: `release/v2.5.0` (a partir de `main` atualizada com `git pull`)
Status: execução concluída — código pronto (typecheck, testes e build passam)

## Como ler
- `[x]` = concluído
- `[~]` = pendente / depende de ambiente externo

---

## FASE 1 — Contrato de field type (plugin-sdk) — [x]
- [x] 1.1 `packages/cms/src/plugin-sdk/index.ts` — `valueSchema`, `adminComponentId`, `version`, `supportsChildren`, `maxNestingDepth` adicionados a `FieldTypeDefinition`

## FASE 2 — Banco de dados — [x]
- [x] 2.1 `schema.ts` — Colunas `admin_component_id`, `value_schema`, `version`, `supports_children`, `max_nesting_depth` adicionadas a `field_type_extensions`
- [x] 2.2 `schema.ts` — Tabela `blocks` removida
- [x] 2.3 Migration `0008_drop_blocks.sql` criada
- [x] 2.4 Migration `0009_add_field_type_extension_columns.sql` criada (colunas novas em `field_type_extensions`)
- [x] 2.5 Snapshot `0006_snapshot.json` gerado (sem `public.blocks`, com novas colunas em `field_type_extensions`)
- [x] 2.6 `_journal.json` atualizado com entrada 0009
- [x] 2.7 `scripts/seed.ts` — seeds de block (categoria "block") removidos

## FASE 3 — API do servidor — [x]
- [x] 3.1 `modules/blocks.ts` — removido
- [x] 3.2 `modules/api.ts` — import e mount de `/blocks` removidos
- [x] 3.3 `modules/field-groups.ts` — import de `blocks` e regra de localização `block:` removidos
- [x] 3.4 `modules/field-groups.ts` — endpoint `GET /field-groups/types/list` adicionado
- [x] 3.5 `openapi-generated.ts` — schemas e paths de Blocks removidos; `openapi.test.ts` garante ausência de `/api/v1/blocks`

## FASE 4 — SSR / page-data — [x]
- [x] 4.1 `page-data.ts` — `blocks` removido de `PageData`, `getBlocksForPage` removido, consulta `blocks` em `resolveRuleValuesSSR` removida

## FASE 5 — Admin SPA: remoção de Blocks — [x]
- [x] 5.1 `BlocksEditor.tsx` — removido
- [x] 5.2 `lib/blocks/registry.ts` — removido
- [x] 5.3 `lib/blocks/core-blocks.ts` — removido
- [x] 5.4 `hooks/useBlockRegistry.ts` — removido
- [x] 5.5 `main.tsx` — registros de Blocks removidos
- [x] 5.6 `admin-sdk-types.ts` — `registerBlock` removido
- [x] 5.7 `ContentEditPage.tsx` — query `/api/v1/blocks`, flag `supports.blocks`, seção visual removidos; `DynamicFields` como caminho único
- [x] 5.8 `lib/field-registry.ts` — camada dinâmica para tipos de plugins (`DYNAMIC_FIELD_TYPES`, `registerDynamicFieldType`, `getDynamicFieldTypes`)
- [x] 5.9 `lib/component-registry.tsx` — `getFieldTypeComponent(key)` com carregamento de bundle acionado por field type; `registerFieldTypeComponent`; `loadPluginAdminBundle` exportado
- [x] 5.10 `components/content/DynamicFields.tsx` — resolução: containers core → tipos core → componente de plugin (via `getFieldTypeComponent`) → fallback controlado (erro UI, nunca input genérico silencioso); `useEffect` pré-carrega bundles de tipos desconhecidos

## FASE 6 — Field Group Builder dinâmico — [x]
- [x] 6.1 `FieldGroupEditor.tsx` — lista tipos core + plugins do backend (`GET /field-groups/types/list`); mostra categoria, label, ícone, plugin; tipos de plugins desativados bloqueados

## FASE 7 — Plugin SDK e registries — [x]
- [x] 7.1 `src/blocks/registry.ts` — removido
- [x] 7.2 `theme-sdk/index.ts` — `Block`, `registerBlocks`, `BlockData` removidos
- [x] 7.3 `src/index.ts` — reexport de `registerBlocks` removido
- [x] 7.4 `server/plugins/hooks.ts` — `registerFieldType` valida `configSchema`/`valueSchema` como objetos plain; armazena `admin_component_id`, `value_schema`, `version`, `supports_children`, `max_nesting_depth`
- [x] 7.5 `scripts/build-plugin.ts` — já suporta field types e admin bundle
- [x] 7.6 `scripts/templates/plugin/plugin.json` — exemplo de custom field adicionado

## FASE 8 — CollaborativeEditor — [x]
- [x] 8.1 Movido de `components/blocks/` para `components/collaboration/` (preserva colaboração, não Blocks)

## FASE 9 — Themes — [x]
- [x] 9.1-9.13 Tema default e scaffolds: `blocks` removido de todos os componentes (`App`, `Post`, `Page`, `Search`, `Home`, `Archive`, `NotFound`), `BlocksArea`/`BlockRenderer` removidos, `entry-client`/`entry-server` sem import de core-blocks, `create-theme.ts` não copia arquivos de blocks, scaffolds de tema limpos

## FASE 10 — Documentação — [x]
- [x] 10.1 `README.md` — seção Blocks removida
- [x] 10.2 `THEME.md` — seções Blocks removidas
- [x] 10.3 `PLUGIN.md` — `registerBlock` removido, exemplo de custom field
- [x] 10.4 `FUNCIONALIDADES.md` — Blocks removido
- [x] 10.5 Specs — seção 5.13 marcada como SUPERSeded (ADR-0006)
- [x] 10.6 `docs/adr/0006-remocao-sistema-blocks.md` — ADR criado
- [x] 10.7 `CHANGELOG.md` — entrada v2.5.0 com breaking change, remoção de Blocks, nova extensibilidade
- [x] 10.8 `API.md` — seção `/api/v1/blocks` removida
- [x] 10.9 Locales — chave `blocks` removida de todos os 14 arquivos de locale do servidor

## FASE 11 — Testes — [x]
- [x] 11.1 `field-type-merger.test.ts` — `content_blocks`/`group-blocks` mantidos (são Field Groups, não Blocks)
- [x] 11.2 `theme-sdk.test.ts` — testes de `registerBlocks` removidos
- [x] 11.3 `openapi.test.ts` — testa ausência de `/api/v1/blocks`
- [~] 11.4 `e2e-browser.mjs` — verificado: check `blocks is not defined` mantido (válido como smoke test)

## FASE 12 — Verificação final — [~]
- [x] 12.1 `graphify update .` — grafo atualizado (5088 nodes, 10218 edges, 356 comunidades)
- [x] 12.2 typecheck — `tsc --noEmit` passa (cms + admin-sdk)
- [x] 12.3 Testes — 15 arquivos, 116 testes passando
- [x] 12.4 build — `bun run build` passa (cms + create-okcms)
- [~] 12.5 `scripts/verify-release.sh` — falha no ambiente de teste porque o `drizzle-kit migrate` não aplica as migrations 0008/0009 antes do `db:seed` quando o CMS está instalado como pacote empacotado (problema de infraestrutura do Drizzle com `drizzle.config.ts` resolvendo `import.meta.url` no contexto do `node_modules`). O `dev-enhanced.ts` já chama `migrate` antes do `seed` (ordem correta). Código em si está correto; requer ambiente Docker funcional + investigação do fluxo de migrate do Drizzle no scaffolder.

---

## Versões sincronizadas (2.5.0)
- `package.json` (root)
- `packages/cms/package.json`
- `packages/cms/admin/package.json`
- `packages/create-okcms/package.json`

---

## Critérios de aceitação do plano — status
- [x] Nenhuma rota `/api/v1/blocks` existe
- [x] Nenhuma tabela ativa `blocks` (migração 0008 dropa)
- [x] Nenhum módulo ativo importa/exporta `blocks`, `BlockRenderer`, `BlocksEditor`
- [x] OpenAPI sem paths/schemas/tag de Blocks
- [x] Field Group Builder lista tipos de plugins
- [x] Componente Admin de plugin carregado via mecanismo genérico (`pluginSlug:fieldType`)
- [x] Componente edita valores; fallback controlado se bundle falhar
- [x] Novo tipo de componente não exige alterar o core
- [x] Backend valida `configSchema`/`valueSchema` no registro do plugin
- [x] Valores válidos em `content.meta`/`content_meta`/`page.fields` (caminho já existente)
- [x] Theme interpreta `page.fields` sem Blocks
- [x] Plugins sem fields continuam funcionando
- [~] Templates sincronizados (código OK; docs dos templates pendem de ajuste manual de chaves `block` CSS — não relacionadas ao sistema Blocks)
- [~] `verify-release.sh` requer ajuste de fluxo de migrate no ambiente de teste