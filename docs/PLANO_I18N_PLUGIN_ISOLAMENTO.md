# Plano de Implementação — Isolamento de i18n de Plugins + Cache Redis

**Status:** pendente de aprovação  
**Branch:** `release/v2.6.2` (commit `99be989` já subido)

---

## 1. Diagnóstico dos vazamentos conceituais

Após investigar o código, o sistema de tradução atual vaza a fronteira arquitetural definida:

| Problema | Onde acontece | Impacto |
|----------|---------------|---------|
| **P1** Traduções de plugin entregues no site público/SSR | `i18n-service.ts:302` `getPublicNamespaces()` adiciona `plugin.<slug>` aos namespaces públicos, que alimentam `loadTranslationCatalog()` usado em `page-data.ts:1013` e na API pública `/api/v1/i18n/translations/:locale` | Strings de plugin vazam para o site público |
| **P2** Admin carrega tradução de TODOS os plugins ativos na inicialização | `component-registry.tsx:260-269` loop `registerNamespace(i18nNamespace)` para todo plugin habilitado | Força carregamento de catálogos de plugins que o usuário nem acessa |
| **P3** `PluginPageRouter` registra namespace sob demanda (correto) | `PluginPageRouter.tsx:71` | Funciona, mas conflita com P2 porque o component-registry já carregou tudo antes |

### O que está correto e deve ser preservado

- Traduções de plugin **continuam sendo importadas no banco** (`locale_strings`, namespace `plugin.<slug>`) ao ativar/desativar/desinstalar plugin (`plugins.ts:435-438, 489-492, 597-600`). Isso é armazenamento, não consumo.
- O cache Redis de i18n **já existe** em `middleware/i18n-cache.ts` (L1 memória + L2 Redis com pub/sub invalidation), usado por `loadCatalogWithMeta` via `cacheGet`/`cacheSet` + `i18nCacheKey(locale, namespaces)`.
- `registerNamespace`/`getRegisteredNamespaces`/`fetchCatalog` expostos no `OkCMSAdminSDK` (`admin/src/main.tsx:36-49`) para plugins consumirem sob demanda.

---

## 2. Princípios arquiteturais alvo

| Escopo | Traduções CMS (`cms`) | Traduções plugin (`plugin.<slug>`) |
|--------|----------------------|------------------------------------|
| UI admin — telas padrão do CMS | ✅ Disponível | ❌ Não carregado |
| UI admin — tela de gestão do plugin (`/plugins/:slug/*`) | ✅ Disponível | ✅ Apenas do plugin acessado, sob demanda |
| Site público / SSR | ✅ Disponível | ❌ Nunca |
| API pública `GET /i18n/translations/:locale` | ✅ `cms` (e tema, se aplicável) | ❌ Nunca exposto para plugins |
| Armazenamento | Banco (`locale_strings`) | Banco (`locale_strings`) |
| Cache | Redis L2 + memória L1 | Redis L2 + memória L1 (sob demanda) |

---

## 3. Camada de cache Redis (já existente, a ser aproveitada)

O projeto já implementa em `packages/cms/src/server/middleware/i18n-cache.ts`:

- `cacheGet(key)` — lê L1 (memória) e L2 (Redis se `REDIS_URL` configurado)
- `cacheSet(key, value, locale)` — grava L1 e L2 com TTL (`OKCMS_I18N_CACHE_TTL_SECONDS`, default 300s)
- `invalidateI18nCache(locale?)` — limpa L1 e publica invalidação via Redis pub/sub (`okcms:i18n:invalidated`) para todas as instâncias
- `i18nCacheKey(locale, namespaces?)` — gera chave determinística por locale + namespaces

O `loadCatalogWithMeta` (`i18n-service.ts:202-269`) já consome `cacheGet`/`cacheSet`. Isso significa que, **quando o admin solicita o catálogo de um namespace de plugin sob demanda**, o Redis já entra automaticamente: a primeira requisição popula o banco → cache; requisições subsequentes leem do cache.

O plano não cria novo cache Redis; ele **garante que o fluxo sob demanda de plugins aproveite o cache existente** e que a invalidação funcione quando traduções de plugin são alteradas (via `upsertStrings` → `invalidateI18nCache(locale)` já acontece em `i18n-service.ts:459, 491, 541`).

---

## 4. Plano de implementação por arquivo

### Fase 1 — Backend: isolar namespaces públicos de plugins

**Arquivo:** `packages/cms/src/server/modules/i18n-service.ts`

- `getPublicNamespaces(themeName)`: remover a inclusão de namespaces de plugins (`namespaces.add(configured \|\| namespaceForPlugin(plugin.slug))`). Retornar apenas `['cms', namespaceDoTema]` (ou apenas `['cms']` após remoção do tema, já feita no commit anterior).
- `loadTranslationCatalog(locale, themeName)`: mantém assinatura para não quebrar chamadores (`page-data.ts`, `i18n.ts`), mas não inclui mais plugins.
- `loadCatalogWithMeta`: continua usando `cacheGet`/`cacheSet` + `i18nCacheKey` (cache Redis já aplicado).

**Arquivo:** `packages/cms/src/server/modules/plugins.ts`

- Manter `importNamespaceFromDirectory` e `cleanupNamespace` de plugins ao ativar/desativar/desinstalar (armazenamento no banco continua correto).
- Não incluir namespaces de plugin na resposta pública de catálogo.

### Fase 2 — Admin: carregar tradução de plugin sob demanda

**Arquivo:** `packages/cms/admin/src/lib/component-registry.tsx`

- Remover o loop (linhas 260-269) que chama `registerNamespace(i18nNamespace)` para **todos** os plugins habilitados na inicialização.
- O component-registry continua carregando componentes admin de plugins (slots), mas **não** registra namespaces de tradução de todos de uma vez.

**Arquivo:** `packages/cms/admin/src/pages/PluginPageRouter.tsx`

- Manter `registerNamespace(manifest?.i18nNamespace \|\| 'plugin.<slug>')` ao navegar para a página do plugin (linha 71). Isso já está correto: só carrega quando o usuário acessa a gestão daquele plugin.
- O `TranslationProvider` já recarrega o catálogo quando um novo namespace é registrado via `subscribeNamespaces` (`translation-context.tsx:184-186`), e esse recarregamento passa pelos namespaces registrados (`fetchCatalog` → API → `loadCatalogWithMeta` → `cacheGet`/`cacheSet` com Redis).

**Arquivo:** `packages/cms/admin/src/main.tsx`

- `OkCMSAdminSDK` continua expondo `registerNamespace`, `getRegisteredNamespaces`, `fetchCatalog` para plugins consumirem sob demanda. Sem alteração.

### Fase 3 — Endpoints públicos: não expor traduções de plugin

**Arquivo:** `packages/cms/src/server/modules/i18n.ts`

- Verificar se `GET /i18n/translations/:locale` com parâmetro `namespaces` permite requisitar namespaces de `plugin.*`. Se permitir, restringir para apenas namespaces públicos válidos (`cms` e tema), rejeitando ou ignorando `plugin.*`.

### Fase 4 — Scripts e gate de release

**Arquivo:** `packages/cms/src/scripts/seed.ts`

- `seedTranslationCatalogs`: continuar importando apenas plugins (não temas). Já está correto após o commit anterior.

**Arquivo:** `scripts/verify-release.sh`

- Já ajustado no commit anterior: não espera mais strings `theme.default`. Verificar se não há referência a `plugin.` no gate de release que possa falhar.

### Fase 5 — Testes e gate de release

- Executar `bun run typecheck`, `bun run --cwd packages/cms build`, testes de i18n.
- Executar `./scripts/verify-release.sh` para confirmar exit code 0.

---

## 5. Fluxo de cache Redis sob demanda (como funciona na prática)

```
Usuário acessa /plugins/seo/*
  └─> PluginPageRouter chama registerNamespace('plugin.seo')
        └─> TranslationProvider detecta novo namespace via subscribeNamespaces
              └─> loadTranslations('pt-BR', ['cms', 'plugin.seo'])
                    └─> fetchCatalog('pt-BR', ['cms','plugin.seo'])
                          └─> GET /api/v1/i18n/translations/pt-BR?namespaces=cms,plugin.seo
                                └─> loadCatalogWithMeta('pt-BR', ['cms','plugin.seo'])
                                      └─> cacheKey = 'okcms:i18n:pt-BR:cms,plugin.seo'
                                            ├─> cacheGet(cacheKey) → L1 memória
                                            │   └─> hit? retorna do cache (sem Redis)
                                            └─> miss? → busca no banco (locale_strings)
                                                  └─> cacheSet(cacheKey, resultado, 'pt-BR')
                                                        ├─> grava L1 (memória, TTL OKCMS_I18N_CACHE_TTL_SECONDS)
                                                        └─> grava L2 (Redis, EX TTL)
```

Quando traduções de plugin são atualizadas via API (`PUT /i18n/strings` etc. → `upsertStrings` → `invalidateI18nCache(locale)`), a invalidação é publicada via Redis pub/sub e todas as instâncias limpam L1 e L2.

---

## 6. Critérios de aceitação

1. `GET /api/v1/i18n/translations/en?namespaces=cms` retorna apenas strings `cms.`
2. Navegar para `/plugins/seo/*` no admin carrega strings `plugin.seo.*` via `registerNamespace` sob demanda.
3. Navegar para qualquer outra página do admin (dashboard, conteúdos, settings, etc.) **não** carrega strings `plugin.`
4. SSR do site público não inclui strings `plugin.` no catálogo (não há `plugin.` em `getPublicNamespaces`).
5. Traduções de plugin continuam sendo importadas no banco ao ativar o plugin (armazenamento mantido).
6. Traduções de plugin sob demanda aproveitam o cache Redis existente (L1 + L2 via `i18n-cache.ts`).
7. `verify-release.sh` passa (exit code 0).

---

## 7. Fases de execução (após aprovação)

| Fase | Ação | Risco |
|------|------|-------|
| 1 | `i18n-service.ts`: `getPublicNamespaces` não inclui plugins | Baixo — afeta apenas SSR/público |
| 2 | `component-registry.tsx`: não registra namespaces de todos plugins | Médio — telas de plugin dependem de `PluginPageRouter` |
| 3 | `PluginPageRouter.tsx`: mantém registro sob demanda (verificar cobertura) | Baixo |
| 4 | `i18n.ts`: restringir namespaces públicos nos endpoints | Baixo |
| 5 | `verify-release.sh` + testes + build | Médio |

---

**Não executei nada ainda.** Este documento é apenas o plano para aprovação. Quando aprovado, executo fase por fase com commit em cada fase e rodando o gate de release ao final.
