# Plano futuro — Remoção do sistema de Blocks e renderização automática de fields de plugins

Status: planejamento futuro. Nenhuma implementação deste plano foi feita.

## Objetivo

Remover completamente o sistema paralelo de Blocks, sem portabilidade para o modelo antigo, e consolidar a modelagem de conteúdo em Field Groups. Separadamente, plugins poderão registrar qualquer tipo de field com componente Admin, schema serializável e validação de valor. O CMS fará o registro, a descoberta, o carregamento automático do componente no editor, a validação e a persistência sem manter um renderer fixo ou um `switch` específico para cada tipo criado por terceiros. O theme receberá o valor resolvido em `page.fields` e será responsável por interpretá-lo e renderizá-lo.

Um editor semelhante ao Gutenberg será apenas um caso de uso. Um plugin também poderá criar fields de mapa, gráfico, Mermaid, formulário, tabela, seletor avançado, mídia composta ou qualquer outro componente que respeite o contrato. Todos usarão Field Groups, não uma nova tabela ou um novo registry de Blocks.

## Fora do escopo

Este plano não permite que um plugin substitua o editor visual inteiro de conteúdo (`ContentEditPage`). O plugin fornecerá componentes de fields individuais; o formulário principal, o salvamento, as permissões e as regras de associação continuarão sob responsabilidade do CMS.

Também não será criado um entrypoint de plugin para o runtime público do theme. O componente Admin do plugin não será reutilizado automaticamente no frontend. O theme receberá dados em `page.fields` e implementará seu próprio interpretador/renderizador.

## Regras obrigatórias de implementação

Estas regras são mandatórias e têm precedência sobre qualquer decisão de implementação não especificada abaixo:

1. Aproveitar a estrutura atual do projeto. A implementação deverá estender `FieldTypeDefinition`, `PluginAPI.registerFieldType`, `field_type_extensions`, `component-registry`, `field-registry`, `DynamicFields`, `Field Group Builder` e `page.fields` sempre que esses pontos já atenderem ao fluxo.
2. Não criar registries paralelos, loaders paralelos, APIs duplicadas, tabelas alternativas ou um segundo modelo de Field Groups para resolver a extensibilidade.
3. Não recriar no plugin ou no CMS uma segunda versão das funcionalidades já existentes de seleção, localização, persistência, revisão, publicação, tradução, colaboração e SSR.
4. Adaptar interfaces existentes quando necessário, preservando seus consumidores. Toda alteração em uma API, tipo, registry ou componente compartilhado deverá localizar seus callers, atualizar os consumidores e adicionar regressão antes da remoção do formato antigo.
5. A renderização automática deverá ser uma evolução do `DynamicFields` e do carregamento atual de bundles Admin, não um novo editor ou uma nova árvore de componentes fora desse fluxo.
6. A descoberta deverá usar o registro existente em `field_type_extensions` e os endpoints existentes de Field Groups. Não será criada uma API exclusiva para cada plugin ou para cada tipo de componente.
7. A validação deverá ser adicionada ao pipeline atual de criação/atualização de conteúdo e às suas transações. Não será criado um serviço paralelo de persistência ou validação.
8. A auditoria de callers e adaptação de estruturas existentes aplica-se somente à implementação de fields de plugins e à proteção de funcionalidades que não pertencem a Blocks.
9. Para Blocks, o procedimento é remoção direta: localizar referências para apagá-las, remover seus consumidores e não criar adaptação de compatibilidade. Se uma estrutura também tiver consumidores que não pertencem a Blocks, esses consumidores deverão ser movidos/adaptados apenas para continuarem funcionando sem Blocks. Isso se aplica especialmente ao `CollaborativeEditor`, aos utilitários de `field-type-merger` e aos registries compartilhados.
10. O resultado final deverá ter uma única fonte de verdade para fields: tipos core e tipos de plugins devem passar pelo mesmo fluxo de Field Groups, `DynamicFields`, validação, persistência e `page.fields`.

### Compatibilidade obrigatória durante a adaptação

- Componentes core continuarão funcionando pelo mesmo contrato de `DynamicFields`.
- Plugins sem field types continuarão carregando sem exigir componentes novos.
- Plugins com field types existentes deverão receber uma adaptação compatível do manifesto/registro, com normalização do formato antigo antes da implementação da nova extensibilidade. Essa regra não se aplica a Blocks: Blocks não será adaptado, normalizado ou preservado.
- Bundles Admin que já usam `registerAdminComponents` deverão continuar carregando; o registro de field components deverá ser adicionado ao mecanismo existente, não substituí-lo sem migração.
- O Field Group Builder deverá continuar lendo e editando os 35 tipos core enquanto passa a incluir tipos de plugins.
- `page.fields` permanecerá o contrato público de dados estruturados para themes.
- A remoção de Blocks será uma quebra intencional e isolada, documentada na release incompatível. Nenhuma funcionalidade que não pertença a Blocks poderá ser removida incidentalmente.

### Condição de parada contra escopo aleatório

Durante a implementação, qualquer necessidade de criar uma estrutura nova deverá primeiro provar que a estrutura existente não pode ser adaptada. A decisão deverá ser registrada no plano/ADR, com os consumidores afetados, motivo técnico e impacto. Sem essa justificativa, a implementação deverá reutilizar a estrutura atual.

## Decisão arquitetural

O sistema de Blocks será removido de uma vez em uma release incompatível. Não haverá manutenção de dois modelos paralelos, migração de dados antigos, fallback, modo de compatibilidade, leitura dupla ou período de depreciação.

A remoção de Blocks é independente da portabilidade de fields de plugins. Nenhum dado, componente, renderer, API ou registro antigo de Blocks será convertido para Field Groups. A nova infraestrutura genérica será construída para fields novos e para componentes de plugins, não para preservar o sistema removido.

Depois da remoção, não deverão existir referências ativas a Blocks no runtime, schema atual, API, Admin, themes, SDKs, templates, documentação de uso, traduções ou OpenAPI. Migrações históricas somente poderão permanecer se forem necessárias para preservar a cadeia imutável de migrações do Drizzle; elas não poderão recriar a tabela em uma instalação atual e não serão tratadas como suporte ao legado.

```text
Plugin registra qualquer field type + componente Admin + valueSchema
  -> field_type_extensions
  -> Field Group Builder
  -> usuário associa o Field Group a um content type/localização
  -> ContentEditPage resolve DynamicFields
  -> resolvedor genérico encontra e renderiza o componente do plugin
  -> content.meta / content_meta
  -> SSR resolve page.fields
  -> theme interpreta e renderiza
```

## Mapa detalhado do sistema de Blocks atual

### Banco e migrações

| Local | Uso atual | Ação futura |
|---|---|---|
| `packages/cms/src/server/db/schema.ts:659` | Declara a tabela `blocks`, com `contentId`, `name`, `type`, `content` e `orderPosition` | Remover do schema ativo |
| `packages/cms/drizzle/0002_notifications.sql` | Cria tabela, índices e foreign key de `blocks` | Não editar histórico; criar nova migração destrutiva para remover a tabela |
| `packages/cms/drizzle/meta/0002_snapshot.json` até `0005_snapshot.json` | Snapshots históricos contêm `public.blocks` | Manter histórico imutável; gerar novo snapshot sem a tabela |
| `packages/cms/src/scripts/seed.ts` | Auditar seeds e flags de suporte a Blocks | Remover seeds de Blocks; manter Field Groups |

A remoção da tabela será destrutiva e imediata. Dados antigos de Blocks serão descartados sem tentativa de portabilidade, backfill, exportação automática ou leitura de fallback. A release deverá declarar essa quebra e executar a migração que elimina a tabela; o sistema não poderá continuar funcionando caso dependa dela.

### API do servidor

| Local | Uso atual | Ação futura |
|---|---|---|
| `packages/cms/src/server/modules/blocks.ts` | CRUD e reorder de Blocks | Remover o módulo inteiro |
| `packages/cms/src/server/modules/api.ts` | Monta `blocksRoutes` em `/api/v1/blocks` | Remover import e mount |
| `packages/cms/src/server/openapi-generated.ts` | Contém `BlockQuery`, `BlockRequest`, `BlockUpdateRequest`, `BlockReorderRequest` e paths de Blocks | Remover schemas, paths e tag; ajustar testes |
| `packages/cms/src/server/modules/field-groups.ts` | Consulta `blocks` para regra de localização baseada em nome de Block | Remover a regra e a consulta; manter localização por Field Groups e Content Types |
| `API.md` e `packages/create-okcms/src/templates/*/API.md` | Documentam `/api/v1/blocks` | Remover a seção e sincronizar templates |

### Admin SPA

| Local | Uso atual | Ação futura |
|---|---|---|
| `packages/cms/admin/src/components/blocks/BlocksEditor.tsx` | Editor separado que chama `/api/v1/blocks` | Remover |
| `packages/cms/admin/src/lib/blocks/registry.ts` | Registry Admin de Blocks | Remover |
| `packages/cms/admin/src/lib/blocks/core-blocks.ts` | Registra Blocks core no Admin | Remover |
| `packages/cms/admin/src/hooks/useBlockRegistry.ts` | Hook do registry de Blocks | Remover |
| `packages/cms/admin/src/main.tsx` | Importa Blocks core e expõe `registerBlock` | Remover registros e export |
| `packages/cms/admin/src/admin-sdk-types.ts` | Expõe `registerBlock` para plugins | Remover essa API |
| `packages/cms/admin/src/pages/content/ContentEditPage.tsx` | Busca `/blocks`, calcula `supports.blocks` e renderiza `BlocksEditor` | Remover query, flag, import e seção visual; manter `DynamicFields` como caminho único |
| `packages/cms/admin/src/pages/field-groups/FieldGroupEditor.tsx` | Usa selector e registry estáticos | Integrar field types dinâmicos vindos do backend |
| `packages/cms/admin/src/components/content/DynamicFields.tsx` | Renderiza tipos core e cai em input genérico para tipos desconhecidos | Resolver e renderizar componentes de plugins |
| `packages/cms/admin/src/lib/field-registry.ts` | Registry estático dos tipos core | Manter core e adicionar camada dinâmica |
| `packages/cms/admin/src/lib/component-registry.tsx` | Possui slots `fieldType` e carregamento de bundles Admin | Criar contrato direto `field.type -> component`, sem depender de slot genérico |
| `packages/cms/admin/src/components/blocks/CollaborativeEditor.tsx` | Está em pasta de Blocks, mas é usado para colaboração/rich text | Remover a associação nominal com Blocks e mover/adaptar para pasta neutra se continuar necessário; isso preserva colaboração, não dados ou compatibilidade de Blocks |

### Plugin SDK e registries

| Local | Uso atual | Ação futura |
|---|---|---|
| `packages/cms/src/plugin-sdk/index.ts:39` | `FieldTypeDefinition` possui `adminComponentPath`, `adminRendererPath` e `configSchema` | Separar schema de configuração e schema do valor; definir identificador estável do componente |
| `packages/cms/src/plugin-sdk/index.ts:119` | `PluginAPI.registerFieldType` registra extensões | Manter e ampliar para `valueSchema` |
| `packages/cms/src/server/plugins/hooks.ts:74` | Persiste o registro feito no `onLoad` | Validar contrato, schema e capacidades |
| `packages/cms/src/server/db/schema.ts:458` | `field_type_extensions` armazena metadata e `configSchema` | Adicionar ou redefinir `valueSchema`, versão e identificador do componente |
| `packages/cms/src/blocks/registry.ts` | Possui `BlockRegistry`, `registerPluginBlock`, `registerThemeBlock`, `getBlockRenderer` e `createBlockFromFieldType` | Remover arquivo e exports |
| `packages/cms/src/theme-sdk/index.ts:201` | Expõe `Block`, `registerBlocks` e `BlockData` | Remover APIs de Blocks; manter contrato de `page.fields` |
| `packages/cms/src/index.ts` | Reexporta `registerBlocks` | Remover reexport |
| `packages/cms/src/scripts/build-plugin.ts` | Compila Admin e copia server | Ajustar somente para garantir bundle Admin de plugins com field types; não criar bundle público de theme |
| `packages/cms/src/scripts/templates/plugin/plugin.json` | Declara `fieldTypes` e entrypoints | Atualizar exemplo para custom field e remover exemplos de Blocks |
| `packages/create-okcms/src/templates/base/PLUGIN.md` e cópias | Documentam `registerBlock` | Substituir por tutorial de FieldTypeDefinition e componente de field |

### SSR e themes

| Local | Uso atual | Ação futura |
|---|---|---|
| `packages/cms/src/server/page-data.ts` | Importa `blocks`, executa `getBlocksForPage`, expõe `ThemePageData.blocks` e consulta Blocks em location rules | Remover tabela, função, propriedade e consultas; manter `page.fields` |
| `packages/cms/src/server/utils/field-type-merger.ts` | Já resolve Field Groups e combina valores de `content.meta` | Tornar esse o caminho único de fields estruturados |
| `packages/cms/src/theme-sdk/index.ts` | Define `ThemePageData.blocks` e `BlockData` | Remover contrato de Blocks |
| `packages/cms/themes/default/src/App.tsx` | Recebe `blocks` | Remover propriedade |
| `packages/cms/themes/default/src/components/{Home,Post,Page,Archive,Search,NotFound}.tsx` | Recebem `blocks`, usam `BlocksArea`; `Page` também interpreta `body.blocks` | Remover props, imports, chamadas e fallback; usar `page.fields` |
| `packages/cms/themes/default/src/components/BlocksArea.tsx` | Itera Blocks | Remover |
| `packages/cms/themes/default/src/components/BlockRenderer.tsx` | Renderiza por tipo | Remover |
| `packages/cms/themes/default/src/blocks/registry.ts` | Registry de Blocks do theme | Remover |
| `packages/cms/themes/default/src/blocks/core-blocks.tsx` | Registra hero, content, columns, gallery e CTA | Remover |
| `packages/cms/themes/default/src/entry-client.tsx` e `entry-server.tsx` | Importam Blocks core | Remover imports |
| `packages/cms/src/scripts/templates/theme/*` | Scaffold possui `BlockRenderer`, `BlocksArea` e props `blocks` | Remover arquivos, imports e contrato |
| `packages/cms/src/scripts/create-theme.ts` | Copia `BlockRenderer.tsx` e `BlocksArea.tsx` | Remover esses arquivos do scaffold |

### Documentação, testes e artefatos ativos

| Local | Ação futura |
|---|---|
| `README.md` | Remover promessa de Blocks core e apontar Field Groups como extensibilidade |
| `THEME.md` e `packages/create-okcms/src/templates/*/THEME.md` | Remover seções de Blocks e documentar `page.fields` |
| `PLUGIN.md` e cópias dos templates | Remover `registerBlock` e documentar custom fields |
| `FUNCIONALIDADES.md` | Remover Blocks como feature independente |
| `docs/superpowers/specs/2026-12-15-field-group-builder-portability-gaps-design.md` | Marcar a seção 5.13 como superseded após a entrega; preservar o histórico da decisão |
| `docs/adr/` | Criar ADR da remoção do modelo paralelo |
| `CHANGELOG.md` | Documentar breaking change, migração destrutiva e nova extensibilidade |
| Locales Admin/Theme | Remover chaves exclusivas de Blocks após auditoria; preservar chaves de Field Groups e colaboração |
| `packages/cms/src/server/utils/field-type-merger.test.ts` | Manter casos com nomes como `content_blocks` quando forem Field Groups; remover somente testes do sistema Blocks |
| `packages/cms/src/theme-sdk/theme-sdk.test.ts` | Remover testes de `registerBlocks` |
| `packages/cms/src/server/openapi.test.ts` | Garantir ausência de `/api/v1/blocks` |
| `scripts/e2e-browser.mjs` | Remover checks exclusivos de Blocks e manter smoke test de Field Groups |

## Extensibilidade genérica e portabilidade de field types de plugins

### Decisão sobre o renderizador automático

O CMS não deverá conhecer antecipadamente todos os componentes que os desenvolvedores de plugins podem criar. O renderizador automático será um mecanismo genérico de resolução, não uma coleção de renderers mantidos no core.

O funcionamento previsto é:

1. o Field Group informa apenas `field.type`, configuração, validação e metadata;
2. o registry de plugins localiza o componente registrado para esse tipo;
3. `DynamicFields` instancia o componente com `value`, `config`, `onChange`, estado de validação e metadata;
4. o componente do plugin controla somente a edição daquele valor;
5. o CMS persiste o resultado e continua controlando o formulário principal.

Assim, adicionar um novo componente não exige alterar o CMS, criar um `case` novo no `DynamicFields` ou publicar uma nova versão do Admin para cada plugin. O core mantém somente o contrato, o carregador, o registry e o fallback de segurança.

### 1. Contrato serializável de schema

Uma instância de Zod não atravessa instalação/banco/plugin. O plugin poderá usar Zod no desenvolvimento, mas deverá publicar JSON Schema ou formato declarativo equivalente.

O contrato deverá separar:

- `configSchema`: configurações do field;
- `valueSchema`: valor produzido pelo field;
- `adminComponentId`: identificador estável no bundle Admin;
- capacidades como `supportsConditions`, `supportsChildren` e limites de profundidade.

O CMS deverá persistir schema versionado, validar sua estrutura, limitar tamanho/profundidade e não executar código arbitrário durante a validação.

### 2. Field Group Builder dinâmico

O selector deverá unir tipos core e tipos retornados por `GET /api/v1/field-groups/types/list`, mostrando categoria, label, ícone e estado do plugin. Deverá usar `defaultSettings`/`configSchema`, persistir tipo e configuração normalizada e bloquear tipos de plugins desativados.

O backend continuará validando que todo tipo usado no Field Group existe em `field_type_extensions`.

### 3. Carregamento automático de qualquer componente Admin de field

Plugins que registram qualquer field type deverão ter o bundle Admin carregado mesmo sem sidebar, dashboard widget ou outro slot. O carregamento será acionado pelo registro do field, e não pela existência de uma página ou widget do plugin.

O contrato obrigatório será baseado no mecanismo de registro de componentes Admin já existente e usará uma chave estável composta pelo plugin e pelo tipo:

```ts
registerFieldTypeComponent('meu-plugin:mermaid', MermaidFieldComponent);
```

O CMS deverá descobrir o plugin pelo `pluginName`, carregar o bundle uma vez através do carregador Admin existente, resolver qualquer componente pela chave `pluginSlug:fieldType` e expô-lo ao `DynamicFields`. Bundle ausente deverá produzir erro controlado, bloquear a edição daquele field e preservar o valor salvo; não poderá cair silenciosamente em um input genérico. O mesmo mecanismo deverá servir para um field simples ou para um editor complexo de estruturas semelhantes a Blocks.

O componente receberá contrato estável com `value`, `config`, `validation`, metadata do field, `required`, `disabled`, `error` e `onChange`.

### 4. `DynamicFields` usando qualquer componente de plugin

A ordem de resolução será:

1. containers core (`group`, `repeater`, `flexible_content`);
2. renderer core quando o tipo for um tipo nativo;
3. renderer dinâmico do plugin pelo `field.type`;
4. fallback controlado.

Não haverá um renderer fixo para cada tipo possível. `onChange` deverá aceitar valores escalares, objetos e arrays completos, preservar paths aninhados e manter a estrutura de grupos, repeaters e layouts. O componente poderá implementar sua própria interface interna, inclusive uma experiência de blocos, sem criar um sistema paralelo no CMS.

### 5. Validação do valor no backend

Create/update de conteúdo deverá resolver os Field Groups aplicáveis e validar cada valor por `valueSchema`. A validação deverá percorrer subfields, rows e layouts, aplicar `isRequired`, retornar HTTP 400 com paths determinísticos e ocorrer antes da transação.

Essa autoridade deverá ser usada em create, update, bulk quando aplicável, revisions e publish. A validação visual do Admin será somente UX.

### 6. Persistência, SSR e theme

Valores válidos continuarão em `content.meta`/`content_meta`. O SSR continuará usando `resolveFieldTypeGroupsForContent`, `mergeFieldTypeGroupsWithValues` e `page.fields`.

O theme não receberá o componente Admin do plugin. Para um field tipo editor de blocos, poderá interpretar `page.fields.<group>.<field>` e implementar seu próprio mapa de renderers. Isso não recria o registry de Blocks removido.

## Ordem de execução futura

1. Congelar `FieldTypeDefinition`, `valueSchema` e o contrato do componente.
2. Implementar registro e validação do schema serializável.
3. Adicionar tipos de plugins ao Field Group Builder.
4. Carregar bundles Admin para field types e criar o registry de componentes.
5. Integrar `DynamicFields` com componentes customizados.
6. Implementar validação backend de valores, inclusive estruturas aninhadas.
7. Criar plugin de referência com field escalar, objeto, array, componente visual especializado e editor semelhante a blocos como apenas um caso de uso.
8. Remover editor/API/registries/tabela/props/imports/documentação de Blocks sem criar camada de compatibilidade.
9. Criar migração destrutiva e regenerar schema/snapshots.
10. Atualizar OpenAPI, scaffolds, ADR, CHANGELOG e guias.
11. Executar graphify, typecheck, testes, build e `scripts/verify-release.sh`.

## Critérios de aceitação

- Nenhuma rota `/api/v1/blocks` existe.
- Nenhuma tabela ativa `blocks` existe após a migração.
- Nenhum módulo ativo importa ou exporta `blocks`, `BlockRenderer` ou `BlocksEditor`.
- OpenAPI não possui paths, schemas ou tag de Blocks.
- Field Group Builder lista tipos de plugins.
- Qualquer plugin de referência registra um field type e seu componente Admin é carregado automaticamente pelo mesmo mecanismo genérico.
- O componente edita valores escalares, objetos, arrays e estruturas semelhantes a blocos.
- Adicionar um novo tipo de componente não exige alterar o core nem criar um renderer fixo no CMS.
- Backend rejeita valores inválidos pelo `valueSchema`.
- Valores válidos chegam a `content.meta`, `content_meta` e `page.fields`.
- Theme interpreta os dados sem depender do sistema removido.
- Plugins sem fields continuam funcionando.
- Templates permanecem sincronizados e toda a suíte de release passa.

## Riscos e decisões antes da execução

- A remoção de `blocks` é destrutiva e não preserva dados antigos; a release deve declarar formalmente esse descarte.
- JSON Schema Draft 2020-12 será o contrato oficial serializável de valores e configurações; plugins poderão gerar esse documento a partir de Zod durante o build, mas o CMS não receberá instâncias executáveis de Zod.
- O bundle Admin deve ser carregado por field type, não apenas por slots tradicionais.
- Identificadores de componentes não podem depender de caminhos arbitrários vindos do cliente.
- Plugin desativado não pode impedir a abertura de conteúdo criado por outros fields; fallback e política de recuperação devem existir somente para fields de plugins, nunca para Blocks removidos.
- Fields complexos e colaboração em tempo real precisam de critérios próprios.
- A remoção deve ocorrer em release incompatível, com migration guide e verificação completa.
