# Plano de implementação — Field Group Builder (release/v2.4.0)

Baseado no design doc aprovado. Cada fase deve ser verificada (testes, typecheck, lint, persistência) antes de passar para a próxima.

## Fase 1 — Auditoria e planejamento (CONCLUÍDA)
- [x] Estrutura do projeto mapeada (monorepo Bun, cms/admin React, Hono backend, Drizzle + Postgres)
- [x] Página `/admin/field-groups` analisada (FieldGroupsPage.tsx)
- [x] Rotas, modelos, armazenamento identificados
- [x] Relacionamentos, componentes reutilizáveis, formulários, validação, endpoints identificados
- [x] Limitações do BD/modelo identificadas (fields JSONB plano, sem subfields, sem ordenação arrastável)
- [x] DnD inexistente; sem lib instalada
- [x] Design doc escrito (docs/superpowers/specs/2026-12-15-field-group-builder-acf-design.md)

## Fase 2 — Estrutura de dados
- [ ] Nova migration Drizzle: criar `field_group_fields`, `field_group_field_layouts`, `field_group_field_choices`
- [ ] Backfill: migrar fields existentes do JSONB `fields` de `field_type_groups` para `field_group_fields`
- [ ] Drop da coluna `fields` da tabela `field_type_groups` (corte limpo total, zero retrocompatibilidade)
- [ ] Atualizar `schema.ts` com novas tabelas e relations
- [ ] Tipos TypeScript exportados
- [ ] Verificar `drizzle-kit generate` e aplicar migration

## Fase 3 — Field Group Editor (rotas e abas)
- [ ] Nova rota `/admin/field-groups/:uuid` em `App.tsx`
- [ ] Página individual do grupo com abas Fields / Settings / Location Rules
- [ ] Manter listagem `/admin/field-groups` funcionando
- [ ] Navegação do layout (sidebar) já existe; verificar permissão

## Fase 4 — Field Registry e 35 tipos
- [ ] Arquivo central do registry com os 35 tipos (6 categorias)
- [ ] defaultSettings e settingsSchema (zod) por tipo
- [ ] Seed/atualização de `field_type_extensions` para incluir tipos faltantes (range, button_group, oembed, wysiwyg, google_map, icon_picker, link, user, clone) e realinhar categorias
- [ ] Validação de tipos existentes no backend

## Fase 5 — Subfields e estruturas compostas
- [ ] Group, Repeater, Flexible Content, Clone aceitam subfields
- [ ] Subfields com configuração independente
- **** Flexible Content layouts com subfields próprios
- [ ] Separação definição vs dados (Repeater/Flexible Content)
- [ ] Limite de profundidade de aninhamento

## Fase 6 — Drag and Drop completo
- [ ] Instalar `@dnd-kit`
- [ ] DnD fields principais (mesmo nível)
- [ ] DnD subfields (Group, Repeater, cada layout do Flexible Content)
- [ ] DnD layouts dentro do Flexible Content
- [ ] DnD choices (Select, Checkbox, Radio, Button Group)
- [ ] Movimentação entre contêineres compatíveis
- [ ] Reindexação automática de `sort_order` por escopo
- **** Endpoint de reordenação transacional
- [ ] Validação de ciclo/hierarquia (frontend + backend)
- [ ] Rollback em falha
- [ ] IDs estáveis preservados (não usar índice como ID)

## Fase 7 — Location Rules e Settings
- [ ] Settings: General, Presentation, adicionais
- [ ] Location Rules expandidas (Post, Page, User, Taxonomy, Other)
- [ ] Combinações AND/OR
- [ ] Integração com mecanismo de exibição existente (resolve)

## Fase 8 — Testes e refinamento
- [ ] Testes CRUD groups/fields
- [ ] Testes subfields (criar/editar/excluir/reordenar)
- [ ] Testes DnD (20 operações obrigatórias)
- [ ] Testes conditional logic e location rules
- [ ] Testes persistência (salvar/recarregar/estrutura/ordem/hierarquia)
- [ ] typecheck, lint, testes passando
- [ ] Verificar responsividade e acessibilidade básica

## Fase 9 — Versionamento, graphify e release
- [ ] `graphify update .`
- [ ] `sync-version --write --bump=minor` (2.3.1 → 2.4.0)
- [ ] `bun run build`
- [ ] CHANGELOG.md entry
- [ ] Commit na branch `release/v2.4.0`
- [ ] Push da branch e abertura de PR (não push direto em `main`)
- [ ] `verify-release.sh` antes do merge
