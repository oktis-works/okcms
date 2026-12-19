# Plano de Implementação — Sistema de i18n Definitivo do CMS

**Status:** Implementado na versão 2.7.0 (branch release/v2.7.0)  
**Alvo:** `packages/cms` (server Hono + admin React)  
**Versão alvo:** Próxima minor/major (breaking na camada de locale)  
**Autor:** Engenharia de plataforma

---

## 1. Escopo e Não-escopo

### 1.1 Dentro do escopo
- Substituição do JSON estático `packages/cms/src/server/i18n/locales/en.json` por banco de dados relacional como source of truth.
- Formato de mensagem ICU MessageFormat via `format.js`.
- Endpoint HTTP `GET /api/v1/i18n/translations/:locale` servido por Hono.
- Cache em memória no servidor com invalidação por `updated_at`.
- Wrapper de cliente no admin React compatível com assinatura `t(key, params?)` existente.
- Extensibilidade completa para themes e plugins via namespaces isolados (`theme.<slug>`, `plugin.<slug>`).
- CLI para extração de chaves (`i18n:extract`), validação (`i18n:validate`), geração de tipos TS (`i18n:types`), importação/exportação (`i18n:import`, `i18n:export`).
- Script de migração do `en.json` atual para o banco (zero perda de dados, zero chaves órfãs).
- Integração com TMS open source (Weblate) via import/export XLIFF/JSON.
- Documentação de uso para devs de themes e plugins.
- Atualização do `CHANGELOG.md`.

### 1.2 Fora do escopo (nesta fase)
- Editor visual de traduções dentro do admin (painel próprio de i18n).
- Detecção automática de locale do navegador no SSR de temas públicos (mantido `Accept-Language` manual).
- Tradução automática por máquina (MT) integrada no servidor (deixa para o TMS).
- **Tradução de conteúdo editorial (posts, páginas, produtos, etc.)**: este plano trata exclusivamente de traduções de **interface de usuário** (`t('chave')` para botões, labels, mensagens do admin e temas). A tradução de conteúdo é de responsabilidade do consumidor do CMS (usuário final que cria o conteúdo). Endpoints existentes de `/i18n/content/*` não são alterados nem cobertos por este plano.

### 1.3 Análise de gaps críticos identificados (complementar antes de executar)
Os seguintes itens foram detectados como ausentes ou insuficientes no plano original e **devem ser considerados obrigatórios** antes da implementação:

- **Cache distribuído**: Redis já existe na stack (`docker-compose.yml`). O plano só menciona cache em memória; precisa de invalidação distribuída via Redis pub/sub quando múltiplas instâncias do servidor rodam.
- **Fallback chain configurável**: `pt-BR → pt → en` está hardcoded no texto, mas não há tabela ou configuração que defina a cadeia de fallback por locale.
- **Temas públicos (SSR)**: o plano foca exclusivamente no admin SPA. Temas públicos renderizados no servidor também precisam consumir `locale_strings` via SSR, não só via endpoint HTTP do admin.
- **Ciclo de vida de tema/plugin**: não há procedimento para limpar strings órfãs quando um tema ou plugin é desinstalado/desativado.
- **TMS Weblate webhook**: apenas mencionado como opcional; falta definir endpoint, autenticação, payload, e estratégia de resolução de conflito quando a mesma string é editada tanto no CMS quanto no Weblate.
- **Validação de sintaxe ICU**: não há validação de que strings importadas (XLIFF/JSON) têm ICU válido. Uma string mal formada quebra a renderização em runtime.
- **Segurança**: falta autenticação/autorização para endpoints de importação/exportação de traduções, rate limit específico, e sanitização de valores.
- **Testes**: não há plano de teste para o novo sistema de i18n.
- **Rollback**: não há procedimento de migração reversa (banco → JSON) em caso de falha.
- **Paginação**: catalogos grandes (milhares de chaves) não têm estratégia de carregamento parcial ou lazy loading de namespaces.

---

## 2. Princípios de projeto

1. **Banco como source of truth**: nenhum JSON de locale versionado no repositório para o core, themes ou plugins.
2. **Namespace por entidade**: `cms`, `theme.<slug>`, `plugin.<slug>`. Isolamento total de chaves.
3. **Fallback hierárquico**: `pt-BR` → `pt` → `en` → chave bruta.
4. **ICU MessageFormat**: pluralização, gênero, seleção, número, data, moeda.
5. **Compatibilidade retroativa do `t()`**: mesma assinatura no cliente; muda apenas a origem dos dados.
6. **Zero chaves órfãs**: CLI detecta chaves usadas no código sem tradução e chaves no banco sem uso.
7. **Tipagem estática**: geração de `LocaleKey` TypeScript a partir do banco.

---

## 3. Arquitetura de alto nível (mapa de componentes)

```
┌─────────────────────────────────────────────────────────────┐
│                      ADMIN SPA (React)                      │
│  t('cms.auth.signIn')  t('theme.default.fields.required')   │
│  └─► Wrapper i18n (fetch + cache + format.js ICU)           │
└─────────────────────────────────────────────────────────────┘
                              │ HTTP GET /api/v1/i18n/translations/:locale?namespaces=cms,theme.default
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   SERVER (Hono + Drizzle + Postgres)        │
│  ┌─────────────┐  ┌──────────────────┐  ┌──────────────┐   │
│  │ Route       │  │ Service i18n     │  │ Cache (mem)  │   │
│  │ /i18n/*     │  │ - resolve()      │  │ - TTL +      │   │
│  │             │  │ - flatten()      │  │   invalidation │   │
│  │             │  │ - fallback chain │  └──────────────┘   │
│  └─────────────┘  └──────────────────┘                     │
└─────────────────────────────────────────────────────────────┘
                              │ SQL
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  TABELA locale_strings (id, namespace, key, locale, value)  │
│  unique(namespace, key, locale)                             │
└─────────────────────────────────────────────────────────────┘
                              ▲
                              │ Import/Export XLIFF / JSON
                              │
┌─────────────────────────────────────────────────────────────┐
│                 TMS OPEN SOURCE: Weblate (self-hosted)      │
│  Tradutores humanos │ Memória de tradução │ Glossário       │
└─────────────────────────────────────────────────────────────┘
                              ▲
                              │ CLI bun
                              │ (extract, validate, types, import, export)
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  CODEBASE: admin/src, themes/default/src, plugins/*         │
│  t('namespace.key')  →  extração automática  →  tipo TS     │
└─────────────────────────────────────────────────────────────┘
```

---

## 4. Camada de dados — schema Drizzle

Arquivo: `packages/cms/src/server/db/schema/i18n.ts` (novo)

```ts
import { pgTable, uuid, text, timestamp, index, unique } from 'drizzle-orm/pg-core';

export const localeStrings = pgTable(
  'locale_strings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    namespace: text('namespace').notNull(), // 'cms' | 'theme.<slug>' | 'plugin.<slug>'
    key: text('key').notNull(),             // camelCase, ex: 'auth.signIn'
    locale: text('locale').notNull(),       // BCP 47: 'en', 'pt-BR', 'pt'
    value: text('value').notNull(),         // ICU MessageFormat
    description: text('description'),       // Contexto para o tradutor (ex: "Botão de submit do formulário de login")
    context: text('context'),               // Contexto adicional (ex: "admin", "public-site", "email")
    plural_rule: text('plural_rule'),       // Regra de plural ICU aplicada (ex: 'one', 'other', 'zero')
    is_obsolete: boolean('is_obsolete').default(false).notNull(), // Marca como obsoleta (não remove, mantém histórico)
    checksum: text('checksum').notNull(),   // Hash SHA-256 do valor para detecção de alteração sem ler todo o texto
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    updatedBy: uuid('updated_by'),          // ref opcional a users.id
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique('locale_strings_namespace_key_locale_unique').on(t.namespace, t.key, t.locale),
    index('locale_strings_namespace_idx').on(t.namespace),
    index('locale_strings_locale_idx').on(t.locale),
    index('locale_strings_obsolete_idx').on(t.is_obsolete),
    index('locale_strings_namespace_locale_idx').on(t.namespace, t.locale),
  ]
);

// Tabela de cadeia de fallback por locale
export const localeFallback = pgTable(
  'locale_fallback',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    locale: text('locale').notNull(),       // Ex: 'pt-BR'
    fallback_locale: text('fallback_locale').notNull(), // Ex: 'pt', depois 'en'
    priority: integer('priority').notNull(), // Ordem de tentativa (1 = primeiro fallback)
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('locale_fallback_locale_idx').on(t.locale),
    unique('locale_fallback_locale_priority_unique').on(t.locale, t.priority),
  ]
);

// Default fallback chains (seed)
// pt-BR -> pt -> en
// es-ES -> es -> en
// fr-FR -> fr -> en
// de-DE -> de -> en
// ... etc
```

### Dados de seed (migração do `en.json`)
- Script `packages/cms/src/scripts/migrate-i18n-json-to-db.ts`.
- Lê `packages/cms/src/server/i18n/locales/en.json`.
- Flatten recursivo (igual ao servidor atual).
- Insere cada par chave=valor com namespace `cms`, locale `en`.
- Remove o arquivo `en.json` do core após migração bem-sucedida.
- Chaves poluídas (Português, `""` vazias, URLs/e-mails como chave) são **descartadas** na migração, não importadas.

---

## 5. Camada de servidor — rotas Hono

Arquivo: `packages/cms/src/server/modules/i18n.ts` (evoluir)

### Rotas existentes a manter
- `GET /i18n/locales` — lista de locales configurados.
- `GET /i18n/locales/admin` — admin.
- `GET /i18n/locales/:code` — detalhe.
- `PUT /i18n/locales/:code` — atualizar metadados.

### Nova rota principal
- `GET /i18n/translations/:locale`
  - Query param opcional `namespaces` (CSV, ex: `cms,theme.default`).
  - Se omitido, retorna todos os namespaces carregados.
  - Resposta: `{ data: Record<string, string>, locale: string }` (flattenado com ponto).
  - Fallback chain implementado no service: tenta `pt-BR`, depois `pt`, depois `en`, depois chave bruta.

### Service de i18n (nova pasta)
`packages/cms/src/server/modules/i18n-service.ts`
- `loadCatalog(locale: string, namespaces?: string[]): Promise<Record<string, string>>`
- `resolveKey(namespace, key, locale): string | null`
- `flattenCatalog(rows): Record<string, string>`
- `getFallbackChain(locale): string[]`

### Cache
- **Cache L1 (memória no servidor)**: `Map<string, { data, fetchedAt, ttl }>` por instância. TTL: 5 minutos (configurável via `OKCMS_I18N_CACHE_TTL_SECONDS`).
- **Cache L2 (Redis distribuído)**: usa o Redis já presente na stack (`docker-compose.yml`). Chave: `okcms:i18n:{locale}:{namespaces_hash}`. Invalidação via Redis pub/sub (`okcms:i18n:invalidated:{locale}`) quando qualquer instância atualiza traduções.
- **Cache L3 (cliente/admin)**: `sessionStorage` por locale (chave `okcms:i18n:<locale>`). Expiração baseada no `updated_at` retornado pelo servidor.
- Invalidação: qualquer `PUT /i18n/locales/*`, `i18n:import`, ou webhook do Weblate limpa o cache do locale afetado em L1 e publica invalidação em L2.
- Variável de ambiente `OKCMS_I18N_DISABLE_CACHE` para desabilitar em dev.
- Variável de ambiente `OKCMS_I18N_CACHE_TTL_SECONDS` (default: `300`).

### Paginação / carregamento parcial
- Endpoint suporta `?limit=` e `?offset=` para catalogos grandes (milhares de chaves).
- Admin carrega namespaces críticos primeiro (`cms`, `theme.active`, `plugin.essential`) e lazy-load namespaces secundários sob demanda.

### Segurança
- Endpoints de importação/exportação (`/i18n/import`, `/i18n/export`) exigem permissão `i18n:write`.
- Rate limit específico para `/i18n/translations/:locale`: 60 req/min por IP (diferente do limite geral de 100).
- Validação de sintaxe ICU em qualquer gravação (`PUT`, `import`, `import` via Weblate). Strings ICU inválidas são rejeitadas com 400.
- Sanitização de valores: não permite execução de código via message format; apenas interpolação de variáveis declaradas.

---

## 6. Camada de cliente — admin React e temas públicos (SSR)

Arquivo: `packages/cms/admin/src/hooks/useTranslation.tsx` (evoluir)

### Wrapper `t()` (admin)
- Assinatura mantida: `t(key: string, params?: Record<string, string | number>): string`.
- Busca translations via `GET /api/v1/i18n/translations/:locale?namespaces=cms` no mount e troca de locale.
- Cache local: `sessionStorage` por locale (chave `okcms:i18n:<locale>`). Expiração baseada no `updated_at` retornado pelo servidor; se o servidor retornar `updated_at` mais recente que o cache, invalida e recarrega.
- Interpolação ICU: integra `@formatjs/icu-messageformat` para `{count, plural, ...}`, `{gender, select, ...}`, `{nome}`.
- Fallback: se chave não encontrada, retorna a própria chave (comportamento atual preservado).
- Log de aviso em dev para chaves ausentes.
- Sanitização: valores interpolados são escapados para prevenir XSS via interpolação.

### Registro de namespaces no cliente
- `registerNamespace(namespace: string)`: permite que temas/plugins declarem quais namespaces precisam carregar.
- `loadTranslations(locale, namespaces)`: carrega múltiplos namespaces em uma requisição (ou em paralelo).
- `getNamespacesForRoute(route: string)`: resolve quais namespaces um tema público precisa com base na rota (ex: `/produto` → `theme.default`, `plugin.ecommerce`).

### Temas públicos (SSR)
- Endpoint `/api/v1/i18n/translations/:locale` é consumido pelo servidor durante SSR para pré-carregar traduções no HTML inicial.
- Temas públicos declaram namespaces necessários em `theme.json` ou manifesto (`i18nNamespaces: ['theme.default', 'plugin.seo']`).
- No cliente, hidratação usa as traduções já embutidas no HTML (evita flash de chaves não traduzidas).

---

## 7. Extensibilidade — Themes e Plugins

### 7.1 Manifesto com namespace de i18n

**Theme** (`packages/cms/themes/<slug>/okcms.theme.ts` ou similar):
```ts
export default {
  slug: 'default',
  name: 'Default Theme',
  i18nNamespace: 'theme.default', // obrigatório
  i18nLocaleSource: 'database',    // sempre banco na nova arquitetura
  // ...
};
```

**Plugin** (`packages/cms/plugins/<slug>/okcms.plugin.ts`):
```ts
export default {
  slug: 'seo',
  name: 'SEO Plugin',
  i18nNamespace: 'plugin.seo',
  // ...
};
```

### 7.2 Registro de strings no banco
- Cada tema/plugin fornece um arquivo de seed de strings: `i18n/en.json` (apenas durante desenvolvimento/empacotamento).
- CLI `okcms i18n:import --namespace=theme.default --file=./i18n/en.json` popula o banco.
- No runtime, o servidor carrega automaticamente todas as strings do banco filtradas por namespace.

### 7.3 Isolamento de chaves
- Uma chave `fields.required` em `theme.default` não colide com `fields.required` em `cms` ou `plugin.seo`.
- O cliente resolve `t('theme.default.fields.required')` ou `t('plugin.seo.fields.required')` explicitamente.
- Para facilitar, o wrapper do cliente aceita `t('namespace.key')` ou `t('key')` com namespace padrão resolvido pelo contexto do componente.

### 7.4 Build time vs runtime
- Temas e plugins NÃO embarcam arquivos JSON de locale no build.
- No build de produção, o CLI gera um snapshot de tipos TS (`i18n/keys.generated.ts`) para cada tema/plugin a partir do banco.
- No runtime, o admin solicita apenas os namespaces necessários via query param.

### 7.5 Ciclo de vida e limpeza de strings órfãs
- **Ativação de tema/plugin**: ao ativar, o servidor carrega automaticamente as strings do namespace correspondente do banco.
- **Desativação**: strings permanecem no banco (marcadas como `is_obsolete = true`) para não quebrar elementos de interface existentes que ainda as referenciam.
- **Desinstalação**: CLI `okcms i18n:cleanup --namespace=plugin.<slug>` marca strings como obsoletas e opcionalmente remove após período de carência (ex: 30 dias).
- **Detecção de órfãs**: `i18n:validate` lista strings no banco que não têm nenhuma chamada `t()` correspondente no código de nenhum tema/plugin ativo.
- **Reativação**: strings marcadas como obsoletas são reativadas automaticamente se o tema/plugin for instalado novamente.

---

## 8. TMS Open Source — Weblate (self-hosted)

### 8.1 Por que Weblate
- Open source (GPL), auto-hospedável com Docker.
- Suporta XLIFF, JSON, gettext, Android XML, iOS strings.
- Memória de tradução, glossário, verificações de qualidade, fluxo de revisão.
- API REST para importação/exportação automatizada.
- Múltiplos projetos e componentes (mapeia 1:1 com namespaces do CMS).

### 8.2 Integração com o CMS
- **Exportar do CMS para o Weblate**: CLI `okcms i18n:export --format=xliff --output=./i18n-export/` gera arquivos XLIFF por namespace/locale.
- **Importar do Weblate para o CMS**: CLI `okcms i18n:import --format=xliff --input=./i18n-import/` lê XLIFF traduzido e faz upsert na tabela `locale_strings`.
- **Mapeamento de componentes Weblate**: cada namespace do CMS (`cms`, `theme.default`, `plugin.seo`) mapeia 1:1 para um componente no Weblate.
- **Webhook (opcional, recomendado)**: Weblate notifica o CMS via `POST /api/v1/i18n/webhooks/weblate`.
  - Autenticação: header `X-Webhook-Token` com token compartilhado (configurado em `WEBLATE_WEBHOOK_TOKEN`).
  - Payload: `{ namespace, locale, timestamp, changed_keys: string[] }`.
  - Ação: atualiza `locale_strings` para as chaves alteradas, invalida cache L1/L2 do locale afetado.
  - Estratégia de conflito: se uma string foi editada no CMS depois da última exportação para Weblate, o webhook do Weblate **não sobrescreve** automaticamente; cria uma tarefa de revisão manual (`i18n:review-conflicts`).
- **Sincronização automática**: opcional via `OKCMS_WEBLATE_AUTO_SYNC=true`. Quando ativo, o CMS exporta para Weblate após `i18n:extract` e importa após webhook de revisão concluída.

### 8.3 Fluxo de trabalho
1. Dev adiciona nova chave no código via `t('cms.nova.chave')`.
2. CLI `okcms i18n:extract` detecta a chave e registra no banco com valor em `en` (ou placeholder).
3. CLI `okcms i18n:export --format=xliff` gera arquivo para o Weblate.
4. Tradutor traduz no Weblate.
5. CLI `okcms i18n:import` traz traduções de volta para o banco.
6. Admin consome automaticamente (cache invalidado).

---

## 9. CLI de i18n (Bun)

Arquivo: `packages/cms/src/scripts/i18n-cli.ts` (ou integrar ao `okcms` existente)

### Comandos
| Comando | Descrição |
|---------|-----------|
| `i18n:extract` | Escaneia `admin/src`, `themes/*/src`, `plugins/*/src` por `t(` e `t\`` e propõe chaves faltantes no banco. |
| `i18n:validate` | Verifica chaves no banco sem uso no código e chaves usadas no código sem tradução. Reporta inconsistências. |
| `i18n:types` | Gera `packages/cms/admin/src/i18n/keys.generated.ts` com tipo `LocaleKey` e `t<Key>(params)`. |
| `i18n:import` | Importa JSON/XLIFF para `locale_strings` (upsert por namespace+key+locale). |
| `i18n:export` | Exporta `locale_strings` para JSON/XLIFF por namespace/locale. |
| `i18n:migrate-json` | Executa migração única do `en.json` para o banco (desativa o JSON após sucesso). |

### Detecção de chamadas `t()`
- Regex: `/t\(['"]([^'"]+)['"]\)/g` e `/t\`([^`]+)\``/g.
- Ignora strings de API, URLs, etc.
- Agrupa por namespace inferido do caminho do arquivo (ex: `themes/default/src` → `theme.default`).
- Suporte a `t<Key>(params)` com tipo TypeScript: extrai chaves de tipagem gerada se existir.

### Exemplos de uso do CLI
```bash
# Extrair chaves novas do código e registrar no banco (locale en)
bun run i18n:extract --locale=en --dry-run

# Validar consistência banco vs código
bun run i18n:validate --namespace=cms

# Gerar tipos TypeScript para autocomplete
bun run i18n:types --output=packages/cms/admin/src/i18n/keys.generated.ts

# Exportar para Weblate (XLIFF)
bun run i18n:export --format=xliff --namespace=cms --locale=pt-BR --output=./i18n-export/

# Importar traduções do Weblate
bun run i18n:import --format=xliff --input=./i18n-import/ --namespace=cms --locale=pt-BR

# Migrar en.json para o banco
bun run i18n:migrate-json

# Limpar strings órfãs de um plugin desinstalado
bun run i18n:cleanup --namespace=plugin.antigo --grace-period-days=30

# Detectar conflitos entre CMS e Weblate
bun run i18n:review-conflicts --locale=pt-BR
```

### Validação de sintaxe ICU
- Todo comando de gravação (`import`, `extract`, `migrate-json`) valida a sintaxe ICU usando `@formatjs/icu-messageformat`.
- Strings ICU inválidas são rejeitadas com erro detalhado (linha, coluna, motivo).
- Modo `--allow-invalid-icu` disponível para migrações de legado (marca como `is_obsolete = true` em vez de falhar).

---

## 10. Migração do `en.json` atual

Passos do script `migrate-i18n-json-to-db.ts`:

1. Ler `packages/cms/src/server/i18n/locales/en.json`.
2. Flatten recursivo (mesma lógica do servidor atual: `path = prefix ? prefix + '.' + key : key`).
3. Para cada chave plana:
   - Se a chave for vazia `""` → descartar (lixo estrutural).
   - Se a chave ou valor contiver português (`[áàâãéêíóôõúüç]`) → descartar (não é fonte em inglês válida).
   - Se a chave for fragmento de URL/e-mail (`admin@okcms`, `https://meusite`, `seu@email`, etc.) → descartar.
   - Caso contrário, inserir com namespace `cms`, locale `en`, valor original.
4. Validar que todas as 871 chaves usadas no código estejam presentes.
5. Renomear `en.json` para `en.json.migrated` (backup) e remover do ativo.
6. Atualizar `CHANGELOG.md`.

---

## 11. Formato de mensagem ICU — exemplos

```ts
// Chave: cms.auth.welcome
// Valor EN: "Welcome, {name}!"
// Valor PT-BR: "Bem-vindo, {name}!"
t('cms.auth.welcome', { name: 'Judah' })

// Chave: cms.content.noItems
// Valor EN: "No {name, plural, =0 {items} one {# item} other {# items}} yet"
t('cms.content.noItems', { name: 'posts', count: 5 })

// Chave: cms.auth.profile
// Valor EN: "{gender, select, male {His profile} female {Her profile} other {Their profile}}"
t('cms.auth.profile', { gender: 'female' })
```

---

## 12. Riscos e mitigações

| Risco | Mitigação |
|-------|-----------|
| Mais complexo que JSON estático | Custo pago uma vez; CLI automatiza extração, tipos e migração. |
| Performance de consulta ao banco | Cache em memória no servidor com TTL e invalidação por `updated_at`; cache no cliente via `sessionStorage`. |
| Quebrar `t()` existente | Assinatura `t(key, params?)` mantida; apenas a origem dos dados muda. |
| Chaves órfãs após migração | CLI `i18n:validate` detecta e reporta antes do deploy. |
| Colisão de chaves entre tema/plugin/core | Namespaces únicos (`cms`, `theme.<slug>`, `plugin.<slug>`) com constraint `unique(namespace, key, locale)`. |
| TMS Weblate não sincronizado automaticamente | Fluxo manual via CLI `export`/`import`; webhook opcional para automação futura. |
| Perda de tradução de locale não-`en` | Migração só importa `en`; locales `pt-BR`, `es-ES` etc. devem ser reimportados via Weblate/XLIFF. |
| Build quebra por falta de tipos | `i18n:types` gera tipos obrigatórios no CI antes do build. |
| Cache servindo tradução desatualizada | Invalidação imediata em `PUT`/`import`; TTL curto como rede. |
| Conflito CMS × Weblate (mesma string editada em ambos) | Webhook não sobrescreve automaticamente; cria tarefa de revisão manual via `i18n:review-conflicts`. |
| String ICU mal formada quebra renderização | Validação de sintaxe em toda gravação; `--allow-invalid-icu` para legado marca como obsoleta em vez de falhar. |
| Strings órfãs após desinstalação de tema/plugin | `i18n:cleanup --namespace=<slug>` marca como `is_obsolete = true` com período de carência. |
| Cache desincronizado entre múltiplas instâncias | Redis pub/sub para invalidação distribuída (L2). |
| Fallback chain hardcoded | Tabela `locale_fallback` configurável por locale via seed e admin. |
| Tema público sem traduções no SSR | Endpoint `/i18n/translations/:locale` consumido durante SSR; namespaces declarados no manifesto do tema. |

---

## 13. Segurança

| Item | Especificação |
|------|---------------|
| Autenticação de import/export | Endpoints `/i18n/import` e `/i18n/export` exigem permissão `i18n:write` (admin). |
| Webhook Weblate | Header `X-Webhook-Token` obrigatório; token configurado em `WEBLATE_WEBHOOK_TOKEN`. |
| Rate limit i18n | `/i18n/translations/:locale`: 60 req/min por IP. |
| Sanitização ICU | Validação de sintaxe em toda gravação; rejeita strings ICU inválidas com 400. |
| Escapamento de interpolação | Valores interpolados via `t()` são escapados para prevenir XSS. |
| Acesso público | `GET /i18n/translations/:locale` permanece público (necessário para temas públicos e admin), mas com rate limit. |

## 14. Testes

| Teste | Escopo | Arquivo sugerido |
|-------|--------|------------------|
| Cache invalidação | Verificar que `PUT`/`import` invalida L1 e L2 | `packages/cms/src/server/modules/i18n-service.test.ts` |
| Fallback chain | Verificar que `pt-BR` cai para `pt` e depois `en` | `packages/cms/src/server/modules/i18n-service.test.ts` |
| Namespace isolamento | Verificar que `theme.default.key` não colide com `cms.key` | `packages/cms/src/server/modules/i18n-service.test.ts` |
| ICU validação | Verificar que strings ICU inválidas são rejeitadas | `packages/cms/src/scripts/i18n-cli.test.ts` |
| Migração JSON → DB | Verificar que chaves poluídas são descartadas | `packages/cms/src/scripts/migrate-i18n-json-to-db.test.ts` |
| Tipos TypeScript | Verificar que `t<Key>` gera erro para chave inexistente | `packages/cms/admin/src/i18n/keys.generated.test.ts` |
| SSR temas públicos | Verificar que temas pré-carregam traduções no HTML | `packages/cms/themes/default/src/__tests__/i18n.ssr.test.tsx` |

## 15. Rollback e migração reversa

### Rollback do banco para JSON
Se a migração precisar ser desfeita:

1. Exportar `locale_strings` do banco para JSON: `bun run i18n:export --format=json --namespace=cms --locale=en --output=./en.rollback.json`.
2. Restaurar `en.json` no core a partir do arquivo exportado.
3. Voltar o endpoint `/i18n/translations/:locale` para ler do JSON (código anterior mantido em branch de rollback).
4. Limpar tabela `locale_strings` e `locale_fallback`.

### Ponto de não retorno
Após a Fase 3 (cliente ICU) ser implantada em produção, o rollback requer reverter também o cliente admin, pois `t()` passa a depender do formato ICU e do banco.

## 16. Variáveis de ambiente

| Variável | Padrão | Descrição |
|----------|--------|-----------|
| `OKCMS_I18N_CACHE_TTL_SECONDS` | `300` | TTL do cache L1 em segundos. |
| `OKCMS_I18N_DISABLE_CACHE` | `false` | Desabilita cache L1 (útil em dev). |
| `WEBLATE_WEBHOOK_TOKEN` | — | Token compartilhado para webhook do Weblate. |
| `OKCMS_WEBLATE_AUTO_SYNC` | `false` | Habilita sincronização automática com Weblate. |
| `OKCMS_I18N_NAMESPACES_PRELOAD` | `cms` | Namespaces pré-carregados no mount do admin (CSV). |

## 17. Fases de execução

### Fase 1 — Banco e service (sem quebrar cliente)
- Criar schema `locale_strings` via Drizzle migration.
- Criar service `i18n-service.ts` com cache.
- Manter endpoint `/i18n/translations/:locale` lendo do banco em vez do JSON.
- Manter `t()` do cliente inalterado (busca do endpoint).

### Fase 2 — Migração do JSON
- Executar `i18n:migrate-json`.
- Validar 871 chaves usadas.
- Remover `en.json` ativo.

### Fase 3 — Cliente ICU e namespaces
- Integrar `@formatjs/icu-messageformat` no wrapper `t()`.
- Adicionar `registerNamespace` e carregamento por namespaces.
- Atualizar admin para passar `namespaces` na chamada de translations.

### Fase 4 — Temas e plugins
- Adicionar `i18nNamespace` ao manifesto de theme/plugin.
- CLI `i18n:import` para popular strings de tema/plugin.
- Isolar consultas por namespace.

### Fase 5 — TMS e CLI completo
- Subir Weblate (Docker).
- CLI `i18n:extract`, `i18n:validate`, `i18n:types`, `i18n:export`, `i18n:import`.
- CI: rodar `i18n:validate` e `i18n:types` antes do build.
- Documentar fluxo para devs de themes/plugins.

### Fase 6 — Limpeza final
- Remover todo código de leitura de JSON de locale no servidor.
- Atualizar `CHANGELOG.md`.
- Remover `i18n/locales/` do repositório (ou manter apenas exemplos de seed).
- Limpar chaves poluídas em templates de tema e plugin (`packages/cms/src/scripts/templates/theme/locales/en.json`, `packages/cms/src/scripts/templates/plugin/locales/en.json`).

---

## 18. Checklist de implementação detalhado (por arquivo)

| Arquivo | Ação | Status |
|---------|------|--------|
| `packages/cms/src/server/db/schema/i18n.ts` | Criar tabelas `locale_strings` e `locale_fallback` | Concluído |
| `packages/cms/src/server/modules/i18n-service.ts` | Criar service com cache L1/L2, fallback chain, validação ICU | Concluído |
| `packages/cms/src/server/modules/i18n.ts` | Atualizar rotas, adicionar paginação, rate limit, auth para import/export | Concluído |
| `packages/cms/admin/src/hooks/useTranslation.tsx` | Integrar `@formatjs/icu-messageformat`, `sessionStorage`, `registerNamespace`, sanitização | Concluído |
| `packages/cms/src/scripts/migrate-i18n-json-to-db.ts` | Script de migração com descarte de chaves poluídas | Concluído |
| `packages/cms/src/scripts/i18n-cli.ts` | CLI com `extract`, `validate`, `types`, `import`, `export`, `migrate-json`, `cleanup`, `review-conflicts` | Concluído |
| `packages/cms/src/server/middleware/i18n-cache.ts` | Middleware de invalidação de cache via Redis pub/sub | Concluído |
| `docker-compose.weblate.yml` | Serviço Weblate self-hosted | Concluído |
| `docs/i18n-for-theme-plugin-devs.md` | Documentação para devs de temas/plugins | Concluído |
| `CHANGELOG.md` | Entrada sobre substituição do JSON por banco | Concluído |

---

## 19. Referências cruzadas com auditoria do sistema

Este plano aborda diretamente os seguintes riscos identificados na auditoria do OkCMS:

- **i18n JSON estático sem cache/fallback/ICU** → Fases 1-2, seções 4-5, seção 12 (risco R04).
- **Extensibilidade de themes/plugins sem isolamento** → Seção 7, seção 12 (risco de colisão de chaves).
- **Performance de consulta ao banco** → Cache L1/L2 (seção 5), seção 12.

Itens de segurança fora do escopo deste plano (endereçados separadamente):
- CSP `unsafe-inline`/`unsafe-eval` → correção em `packages/cms/src/server/index.ts`.
- Plugins sem sandbox → correção em `packages/cms/src/server/modules/plugins.ts`.
- Audit middleware consumindo `c.req.json()` → correção em `packages/cms/src/server/middleware/audit.ts`.
- Segredos de teste no `.env` → correção em `.env` e `.env.example`.

---

Plano completo e amarrado. Cada fase é reversível e não bloqueia a anterior.

1. `packages/cms/src/server/db/schema/i18n.ts`
2. `packages/cms/src/server/modules/i18n-service.ts`
3. `packages/cms/src/server/modules/i18n.ts` (rotas atualizadas)
4. `packages/cms/admin/src/hooks/useTranslation.tsx` (evoluído)
5. `packages/cms/admin/src/i18n/keys.generated.ts` (gerado pelo CLI)
6. `packages/cms/src/scripts/migrate-i18n-json-to-db.ts`
7. `packages/cms/src/scripts/i18n-cli.ts`
8. `packages/cms/src/server/middleware/i18n-cache.ts`
9. `docker-compose.weblate.yml` (TMS open source)
10. `docs/i18n-for-theme-plugin-devs.md`
11. Entrada no `CHANGELOG.md`

---

Plano pronto para execução. Cada fase é reversível e não bloqueia a anterior.

---

## 20. Status de implementação (2.7.0) e revisão de impactos

### 20.1 Resultado da execução

Implementado integralmente na branch `release/v2.7.0` (versão 2.7.0 sincronizada
em root, `@oktis-works/okcms`, `@oktis-works/cms-admin` e `create-okcms`).

Arquivos reais (alguns caminhos diferem do rascunho porque o repositório usa um
schema Drizzle único em `packages/cms/src/server/db/schema.ts`):

- `packages/cms/src/server/db/schema.ts`: tabelas `locale_strings`,
  `locale_fallback`, `locale_conflicts` (migration `drizzle/0001_i18n_catalog.sql`,
  incluindo DDL, 871 strings `cms`/`en` e cadeias de fallback padrão).
- `packages/cms/src/server/modules/i18n-service.ts`: load com fallback e cache
  L1/L2, validação/formação ICU, upsert, listagem, fallback chains, limpeza,
  XLIFF 1.2 import/export, extração de chaves, conflitos CMS × Weblate e
  importação de seed files de temas/plugins.
- `packages/cms/src/server/middleware/i18n-cache.ts`: cache em memória + Redis
  L2 + pub/sub `okcms:i18n:invalidated` (TTL `OKCMS_I18N_CACHE_TTL_SECONDS`,
  `OKCMS_I18N_DISABLE_CACHE`, `closeI18nCache()`).
- `packages/cms/src/server/modules/i18n.ts`: rotas de locales existentes +
  `/namespaces`, `/strings`, `/strings/:id`, `/import`, `/export`, `/fallbacks`,
  `/cleanup`, `/conflicts`, `/conflicts/:id/resolve` e
  `/webhooks/weblate` (token `X-Webhook-Token`, conflitos quando o CMS foi
  editado depois do timestamp). `/translations/:locale` agora responde
  `{ data, locale, fallbacks, updatedAt, pagination? }`, com rate limit de 60
  req/min em `middleware/rate-limit.ts`.
- `packages/cms/src/server/modules/i18n-translations.ts`: removido (rota JSON
  duplicada); `/catalogs` foi substituído por `/namespaces`.
- `packages/cms/src/server/modules/api.ts`: monta somente `i18nRoutes`.
- `packages/cms/src/server/middleware/auth.ts`: `/api/v1/i18n/webhooks/weblate`
  adicionado aos caminhos públicos (autenticado pelo próprio token).
- `packages/cms/src/server/modules/plugins.ts`, `themes.ts`, `scripts/activate-plugin.ts`,
  `scripts/deactivate-plugin.ts`, `scripts/seed.ts`: ativação de tema/plugin e
  `db:seed` importam `locales/*.json` para o namespace; desativação e
  desinstalação marcam como obsoletas; `pluginManifestSchema` preserva
  `i18nNamespace`, `locales`, `permissions` e `entrypoints`.
- `packages/cms/admin/src/hooks/translation-context.tsx`: catálogo do endpoint
  com `namespaces`, cache `sessionStorage` por locale, ICU via
  `intl-messageformat`, lookup com fallback para namespace core/sufixo único,
  `registerNamespace`, `getRegisteredNamespaces`, `fetchCatalog` e aviso de
  chave ausente em dev.
- `packages/cms/admin/src/components/providers/LocaleProvider.tsx`: delega `t()`
  ao contexto ICU (sem interpolação duplicada).
- `packages/cms/admin/src/lib/component-registry.tsx`, `pages/PluginPageRouter.tsx`,
  `main.tsx`, `hooks/useTranslation.ts`: registro automático de namespaces de
  plugins ativos e de páginas de plugin; `registerNamespace`, `getRegisteredNamespaces`
  e `fetchCatalog` expostos no `OkCMSAdminSDK`; `LocaleKey` gerado em
  `packages/cms/admin/src/i18n/keys.generated.ts` tipado no hook `t`/`tp`.
- `packages/cms/src/theme-sdk/translate.ts` + `index.ts`: `createTranslator` e
  `formatIcuMessage`; `LocaleProvider` dos temas default/blog/ecommerce e do
  template de tema usa `createTranslator` (lookup chato + ICU + namespace padrão).
- `packages/cms/src/scripts/migrate-i18n-json-to-db.ts`: migração legada com
  descarte de vazios, português e chaves URL/e-mail, validação ICU (opção
  `--allow-invalid-icu` marca obsoletas), backup `.migrated` e `--dry-run`.
- `packages/cms/src/scripts/i18n-cli.ts` + `src/cli/index.ts`: comandos
  `i18n:extract`, `i18n:validate`, `i18n:types`, `i18n:import`, `i18n:export`,
  `i18n:migrate-json`, `i18n:cleanup`, `i18n:review-conflicts`.
- `packages/cms/drizzle/0001_i18n_catalog.sql` + snapshot/journal: migration
  aplicada por `okcms migrate`; `src/server/i18n/locales/en.json` removido do
  pacote ativo (`files` do `package.json` atualizado).
- `docker-compose.weblate.yml`, `.env.example`, `.env.example.hbs`,
  `package.json.hbs`, `README.md.hbs`, `README.md`, `CLI.md`, `API.md`,
  `THEME.md`, `PLUGIN.md`, `docs/i18n-for-theme-plugin-devs.md`, `CHANGELOG.md`.
- Testes: `src/server/modules/i18n-service.test.ts`,
  `src/scripts/migrate-i18n-json-to-db.test.ts`, `src/scripts/i18n-cli.test.ts`,
  `src/theme-sdk/translate.test.ts`, `admin/src/i18n/keys.generated.test.ts`.

### 20.2 Revisão completa da UI admin e funcionalidades impactadas

| Área | Impacto | Tratamento aplicado |
| --- | --- | --- |
| `Header` (seletor de idioma) e todo o texto via `t()`/`tp()` | Troca de origem JSON → banco e formatação ICU (plural/select/variáveis) | `TranslationProvider` busca `/translations/:locale?namespaces=...`, cacheia em `sessionStorage` e formata ICU; `LocaleProvider` reusa o mesmo `t` |
| Troca de idioma (localStorage `okcms_locale`, `html.lang/dir`) | Precisava continuar funcionando sem duplicar estado | `LocaleProvider` sincroniza `hookLocale`, carrega catálogo e mantém `lang`/`dir` RTL |
| Páginas de conteúdo/tipos/mídia/usuários/webhooks/menus/configurações | Dependem de centenas de chaves `cms.*` carregadas dinamicamente | Catálogo `cms` vem do namespace padrão; chaves antigas continuam funcionando; 871 strings migradas para a migration |
| Aba **Settings → i18n** (locales padrão, locales ativos, locale na URL) | Metadados de locale agora invalidam cache ao salvar | `PUT /i18n/locales/:code` chama `invalidateI18nCache(code)`; aba existente segue usando `t('cms.settings.*')` |
| Páginas de plugins (`/admin/plugins/:slug/*`) e slots/sidebar/widgets/meta boxes | Componentes de plugins precisam de traduções isoladas e recarregamento ao registrar namespace | `SlotProvider` registra automaticamente `plugin.<slug>`/`i18nNamespace`; `PluginPageRouter` também registra; `OkCMSAdminSDK` expõe `registerNamespace`; registrar dispara reload do catálogo |
| Bundles admin de plugins (IIFE com `OkCMSAdminSDK` global) | Precisavam de API estável para `t()` e namespaces | `OkCMSAdminSDK` mantém `useTranslation` e ganha `registerNamespace`, `getRegisteredNamespaces`, `fetchCatalog` |
| Páginas com chaves sem prefixo (ex.: `plugin.pageNotFound`, `notifications.*`) | Poderiam deixar de resolver com namespace obrigatório | Lookup do admin tenta chave exata → prefixo `cms.` → sufixo único entre namespaces carregados; tema usa `createTranslator` com `defaultNamespace` opcional |
| Temas públicos (SSR + hidratação) | Precisam receber traduções no HTML inicial e suportar ICU/chaves planas | `buildPageData` → `loadTranslationCatalog` lê banco (core + tema + plugins ativos); `PageData.translations` já vai no payload de hidratação; `LocaleProvider` dos temas/template usa `createTranslator` (corrige lookup plano que antes tentava navegar objeto aninhado) |
| Manifests de tema/plugin e telas de Temas/Plugins | Novos campos `i18nNamespace`/`locales` precisavam sobreviver ao parse/validação | `pluginManifestSchema` atualizado; manifests dos 4 temas e templates de tema/plugin com `i18nNamespace` e prefixos de chave coerentes |
| Ciclo de vida de tema/plugin (ativar/desativar/desinstalar) | Evitar strings órfãs ou exclusão indevida | Ativação importa seed; desativação/desinstalação marcam `is_obsolete`; `i18n:cleanup` permite purga com carência; reativação restaura via upsert |
| API pública/SSR e rate limit | Endpoint público de traduções precisa de limite próprio e cache consistente | `rateLimitMiddleware` aplica bucket de 60 req/min para `/api/v1/i18n/translations`; invalidações publicam em Redis para múltiplas instâncias |
| Segurança de import/export/edição | Escritas exigem permissão e ICU válido | `requirePermission('i18n:write')`; validação ICU em `POST/PUT /strings`, `/import` e webhook; erros retornam 400 com detalhes; admin escapa pela renderização React (sem `dangerouslySetInnerHTML`) |
| CLI/CI e scaffold | Novos comandos precisam estar disponíveis no projeto gerado | Comandos registrados no `okcms`; scripts adicionados ao `package.json.hbs`; documentados em `README.md.hbs`, `CLI.md` e `README.md`; `i18n:validate` retorna exit 1 para falhar CI |
| Cache multi-instância | Instâncias diferentes podem divergir após edição | L1 memória + L2 Redis (`okcms:i18n:*`) + pub/sub `okcms:i18n:invalidated`; `sessionStorage` atualizado quando `updatedAt` muda; TTL de 300s como rede de segurança |

### 20.3 Observações e limites conhecidos

- O seed de `en.json` foi embutido na migration `0001_i18n_catalog.sql`; o
  arquivo JSON do core foi removido do pacote. Instalações novas recebem as
  strings ao rodar `okcms migrate`, e `okcms db:seed` importa os catálogos de
  seed de temas/plugins.
- `i18n:migrate-json` permanece disponível para projetos legados que ainda
  tenham JSON antigo; ele migra a partir de `--file`/caminhos conhecidos.
- `docker-compose.weblate.yml` é um exemplo funcional de self-host (imagem
  `weblate/weblate:latest`); fixe uma tag específica em produção.
- `OKCMS_I18N_NAMESPACES_PRELOAD` é exposto como variável documentada; o admin
  carrega `cms` por padrão e os namespaces de plugins ativos são registrados ao
  buscar a lista de plugins (lazy loading por namespace via `namespaces` CSV).
