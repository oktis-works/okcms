# ADR-0006: Remoção do sistema paralelo de Blocks

**Status:** Aceito  
**Data:** 2026-12-17  
**Release:** v2.5.0 (incompatível)

## Contexto

O CMS mantinha um sistema paralelo de Blocks (tabela `blocks`, rotas `/api/v1/blocks`, registry de Blocks, editor Admin `BlocksEditor`, componentes de tema `BlocksArea`/`BlockRenderer`, SDK `registerBlock`) que coexistia com o modelo de Field Groups. Isso resultava em duas fontes de verdade para modelagem de conteúdo, duplicação de conceitos de seleção, localização, persistência e renderização, e complexidade desnecessária para desenvolvedores de plugins e temas.

## Decisão

Remover completamente o sistema de Blocks em uma release incompatível (v2.5.0), sem portabilidade de dados antigos, sem fallback, sem modo de compatibilidade e sem leitura dupla. Consolidar toda a modelagem de conteúdo em Field Groups, com fluxo único:

`Field Groups → DynamicFields → validação (valueSchema) → persistência (content.meta/content_meta) → page.fields`

Plugins poderão registrar qualquer field type (componente Admin, `configSchema` serializável, `valueSchema` serializável) via `field_type_extensions`, e o CMS fará o registro, descoberta, carregamento automático do componente Admin, validação e persistência sem manter um renderer fixo ou `switch` específico por tipo.

## O que foi removido

- Tabela `blocks` do schema ativo (migração destrutiva `0008_drop_blocks.sql`)
- Módulo `packages/cms/src/server/modules/blocks.ts` (CRUD + reorder)
- Rotas `/api/v1/blocks` (import e mount em `api.ts`)
- Schemas e paths de Blocks no OpenAPI (`openapi-generated.ts`)
- Consulta a `blocks` na regra de localização de Field Groups (`field-groups.ts`)
- `blocks` de `PageData`/`ThemePageData`, `getBlocksForPage`, consulta em `resolveRuleValuesSSR` (`page-data.ts`)
- Admin: `BlocksEditor.tsx`, `blocks/registry.ts`, `blocks/core-blocks.ts`, `useBlockRegistry.ts`, registros em `main.tsx`, `registerBlock` em `admin-sdk-types.ts`, query e flag `supports.blocks` e seção visual em `ContentEditPage.tsx`
- `packages/cms/src/blocks/registry.ts` (`BlockRegistry`, `registerPluginBlock`, `registerThemeBlock`, `getBlockRenderer`, `createBlockFromFieldType`)
- `Block`, `registerBlocks`, `BlockData` do `theme-sdk/index.ts`; reexport em `src/index.ts`
- Tema default: `BlocksArea.tsx`, `BlockRenderer.tsx`, `blocks/registry.ts`, `blocks/core-blocks.tsx`, imports em `entry-client.tsx`/`entry-server.tsx`, props `blocks` em todos os templates
- Scaffold `create-theme.ts` e templates de tema (`BlockRenderer.tsx`, `BlocksArea.tsx`, contrato `blocks`)

## O que foi preservado (não pertence a Blocks)

- `CollaborativeEditor`: movido de `components/blocks/` para `components/collaboration/` (colaboração/rich text, não dados de Blocks)
- `field-type-merger`: caminho único de Field Groups, mantido
- Field Groups, `DynamicFields`, `field-registry`, `component-registry`, `page.fields` — continuam como contrato único
- `registerFieldRenderer` no theme-sdk para renderização client-side de tipos customizados

## Impacto

- Dados antigos de Blocks são descartados (remoção destrutiva). Não há migração, backfill ou exportação automati­ca.
- Qualquer tema ou plugin que dependa de `blocks`, `BlockRenderer`, `BlocksEditor` ou `registerBlock` quebrará nessa release.
- Plugins sem field types continuam carregando normalmente.
- Plugins com field types existentes recebem adaptação compativel no manifesto/registro (`valueSchema`, `adminComponentId`).

## Alternativas consideradas

1. Manter dois modelos paralelos com depreciação — rejeitado (duplicação de manutenção, confusão para desenvolvedores).
2. Migrar dados antigos de Blocks para Field Groups — rejeitado (o plano proíbe portabilidade; os modelos são semanticamente diferentes).
3. Manter modo de compatibilidade — rejeitado (o plano exige remoção direta e isolada).

## Riscos

- Quebra intencional e isolada: a release deve declarar formalmente o descarte de dados antigos de Blocks.
- Nenhuma funcionalidade não pertencente a Blocks pode ser removida incidentalmente (especialmente `CollaborativeEditor` e `field-type-merger`).
