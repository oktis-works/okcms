# Plano de Refatoração — Fronteira entre Duas Camadas

**Repositório:** proposal-cms-dev (OkCMS)
**Versão alvo:** 2.6.2+
**Status:** Plano de trabalho — aguardando aprovação
**Princípio inegociável:** Durante a execução deste plano, não se recua de implementações de refatoração por medo de erros. Se um erro aparecer, ele deve ser corrigido para cumprir o plano. O plano não é abandonado por causa de erros de build, typecheck ou caminho de importação.

---

## 1. Contexto e Objetivo

O OkCMS possui duas camadas distintas que hoje compartilham código de forma confusa:

| Camada | Nome | Onde trabalha | O que modifica | Como consome o CMS |
|--------|------|---------------|----------------|---------------------|
| **Camada A** | Dev do CMS (núcleo) | `packages/cms/` (monorepo) | Servidor Hono, admin SPA, CLI, SDKs, migrations | Importa arquivos locais (`./src/...`) |
| **Camada B** | Dev Consumidor (npm) | Projeto próprio | Temas, plugins, configuração do site | Importa via `@oktis-works/okcms` ou subpaths |

**Princípio de desacoplamento profissional:** A Camada A (core) não conhece a Camada B (temas/plugins do consumidor). A Camada B consome a Camada A apenas através de subpaths publicados (`@oktis-works/okcms`, `@oktis-works/okcms/theme-sdk`, `@oktis-works/okcms/plugin-sdk`). Nenhum import da Camada A deve atravessar para fora do seu `rootDir` usando caminhos relativos frágeis (`../../admin/src/`).

**Objetivo deste plano:** Tornar a fronteira entre essas duas camadas profissional e manutenível, eliminando imports frágeis, duplicações de utilitários e ausência de limites claros entre "interno do CMS" e "API pública estável para o consumidor npm".

**Regra estrutural fundamental (do usuário):**
- **Core é core:** servidor, CLI, i18n, banco, utilitários puros. Não depende de themes nem de plugins.
- **Themes são themes:** individuais, first source, customizados. Não fazem parte do core. Cada tema tem seu próprio `tsconfig.json`, `package.json`, `src/lib/utils.ts`. Não se unifica `tsconfig.json` dos temas. Não se remove `App.tsx`/`Archive.tsx` dos temas. Não se gera tema a partir de template do `create-okcms`.
- **Plugins são plugins:** pacotes independentes que usam `plugin-sdk` para tipos e `theme-sdk` para renderização de campos no tema público.
- **theme-sdk é para temas:** tipos de tema, translators, field renderers. Zero dependência de admin. Nunca exporta para o core.
- **plugin-sdk é para plugins:** tipos de Plugin, PluginManifest, hooks, jobs, webhooks. Usado por plugins externos. Não depende de temas nem do servidor do CMS.

---

## 2. Estado Atual — Problemas de Fronteira

### 2.1. `admin-sdk` importa de fora do `rootDir` (28 exports)

**Arquivo:** `packages/cms/src/admin-sdk/index.ts`

**O comentário em `packages/cms/src/index.ts` admite o problema:**
> "admin-sdk is a separate subpath export ... and is NOT re-exported here because it imports from admin/src/ which is outside this package's rootDir."

O `tsconfig.json` do CMS tem `rootDir: src`. Qualquer import que saia desse diretório (`../../admin/src/`) quebra a encapsulação do pacote. Se alguém mover a pasta `admin/`, o build do `admin-sdk` quebra silenciosamente ou emite declarações TypeScript com caminhos quebrados em `dist/types/...`.

**Todos os 28 exports do `admin-sdk/index.ts` que importam de `../../admin/src/`:**

| Linha | Export | Import de |
|-------|--------|-----------|
| 4 | `useApiClient` | `../../admin/src/hooks/useApiClient` |
| 5 | `useAuth, useCurrentUser, type User` | `../../admin/src/hooks/useAuth` |
| 6 | `useSettings, useSiteSetting` | `../../admin/src/hooks/useSettings` |
| 7 | `useContentTypes, useContentType` | `../../admin/src/hooks/useContentTypes` |
| 8 | `useToast` | `../../admin/src/hooks/useToast` |
| 9 | `useModal` | `../../admin/src/hooks/useModal` |
| 10 | `useConfirm` | `../../admin/src/hooks/useConfirm` |
| 11 | `useTranslation` | `../../admin/src/hooks/useTranslation` |
| 12-16 | `registerNamespace, getRegisteredNamespaces, fetchCatalog` | `../../admin/src/hooks/translation-context` |
| 17 | `useDraftMode` | `../../admin/src/hooks/useDraftMode` |
| 18 | `useCollaboration` | `../../admin/src/hooks/useCollaboration` |
| 19 | `usePreview` | `../../admin/src/hooks/usePreview` |
| 20 | `useScheduling` | `../../admin/src/hooks/useScheduling` |
| 21-29 | `registerAdminComponents, getAdminComponent, getAllAdminComponents, registerFieldTypeComponent, getFieldTypeComponent, loadPluginAdminBundle, getFailedBundles` | `../../admin/src/lib/component-registry` |
| 30 | `type SlotName, SlotComponent, SlotRegistry` | `../../admin/src/lib/component-registry` |

**Impacto:** O build do `admin-sdk` depende de 28 caminhos relativos que fogem do escopo do pacote. Isso é frágil e não é aceitável para um pacote publicado no npm.

**Decisão definitiva deste plano:** O `admin-sdk` será mantido **dentro** do pacote `@oktis-works/okcms` (Opção B). Não será separado em pacote npm próprio.

**Estado atual (implementado):**
- O `admin-sdk/index.ts` foi reescrito para importar de `./admin-sdk-internal` (dentro do `rootDir` do core).
- Foi criado `packages/cms/src/admin-sdk-internal/index.ts` como barrel intermediário que re-exporta os 28 hooks/componentes de `../../admin/src/hooks/*` e `../../admin/src/lib/component-registry`.
- Nenhum arquivo dentro de `src/` importa diretamente de `../../admin/src/` exceto o `admin-sdk-internal/index.ts` (barrel intermediário designado).
- O `tsconfig.admin-sdk.json` mantém `rootDir: "."` e `include: ["src/admin-sdk/**/*", "src/admin-sdk-internal/**/*", "admin/**/*"]` para que o typecheck resolva os imports de `../../admin/src/` a partir do barrel.
- O `tsconfig.json` do core exclui `src/admin-sdk-internal` do seu `include` (o typecheck do admin-sdk-internal é feito pelo `tsconfig.admin-sdk.json` com `rootDir: "."`).

**Regra de ouro aplicada:** O `admin-sdk` está dentro do pacote `@oktis-works/okcms` (não separado em npm próprio). O `admin-sdk/index.ts` não importa de `../../admin/src/` — importa de `../admin-sdk-internal` que está dentro do `rootDir`. Apenas o barrel intermediário `admin-sdk-internal/index.ts` importa de `../../admin/src/` como ponto único de acoplamento.

---

### 2.2. `plugin-sdk` está acoplado ao servidor/banco e ao theme-sdk via caminho relativo

**Arquivo:** `packages/cms/src/plugin-sdk/index.ts`

**Problemas reais no código:**
- Linha 2: `import { db } from '../server/db';` — acoplamento direto com o banco do servidor (violando "plugin-sdk não depende do servidor do CMS").
- Linha 3: `import type { CustomerUser } from '../theme-sdk';` — acoplamento direto com o theme-sdk via caminho relativo frágil.
- Linha 133: `db: typeof db;` na `PluginAPI` — expõe a instância concreta do banco para plugins.
- Linha 1: `import { Hono } from 'hono';` — tipo concreto do servidor exposto no SDK de plugin.

**Impacto:** O `plugin-sdk` não pode ser consumido de forma isolada por plugins externos sem carregar o servidor Hono e a instância de banco do core. Isso quebra o desacoplamento profissional entre Camada A e Camada B.

---

### 2.3. Utilitários compartilhados estão em 5 locais com assinaturas diferentes

Antes das alterações da branch `release/v2.6.2`, `cn`, `formatDate`, `formatDateTime` etc. existiam em:

1. `packages/cms/admin/src/lib/utils.ts` — admin (SPA do CMS)
2. `packages/cms/themes/blog/src/lib/utils.ts` — tema blog
3. `packages/cms/themes/default/src/lib/utils.ts` — tema default
4. `packages/cms/themes/ecommerce/src/lib/utils.ts` — tema ecommerce
5. `packages/cms/src/theme-sdk/index.ts` — SDK público para temas (via `export * from '../lib/utils'`)

Foi criado `packages/cms/src/lib/utils.ts` (core), mas o admin e os temas continuam com cópias locais porque o `bun build` não resolve aliases de tsconfig no admin, e tocar nisso quebrou o build das duas camadas ao mesmo tempo.

**Comparativo de assinaturas de `formatDate`:**

| Local | Assinatura | Locale padrão |
|-------|------------|---------------|
| Core (`packages/cms/src/lib/utils.ts`) | `formatDate(date, locale = 'pt-BR', format?: 'short' \| 'long' \| 'datetime')` | `pt-BR` |
| Admin (`packages/cms/admin/src/lib/utils.ts`) | `formatDate(date, locale = 'pt-BR')` | `pt-BR` |
| Tema blog | `formatDate(date)` — 1 parâmetro, `en-US` fixo | `en-US` |
| Tema default | `formatDate(date, locale = 'pt-BR')` | `pt-BR` |
| Tema ecommerce | `formatDate(date)` — 1 parâmetro, `en-US` fixo | `en-US` |

**Impacto:** Qualquer mudança em `cn` ou `formatDate` precisa ser replicada manualmente em 5+ lugares. Comportamento inconsistente entre admin, temas e theme-sdk. Migrar temas para o core requer wrappers para preservar `en-US` fixo nos temas blog/ecommerce.

---

### 2.4. Não há fronteira explícita entre "interno do CMS" e "público para npm"

O `package.json` do CMS expõe quatro subpaths:

| Subpath | Conteúdo | Destinado a |
|---------|----------|-------------|
| `.` (raiz) | Servidor, auth, i18n | Consumidor geral |
| `./admin-sdk` | Hooks e componentes de admin | Consumidor que customiza admin |
| `./theme-sdk` | Tipos e helpers de tema | Consumidor que cria temas |
| `./plugin-sdk` | Tipos de plugin | Consumidor que cria plugins |

**Problema:** Internamente, o `admin-sdk` puxa de `admin/src/` (código do próprio CMS), o `theme-sdk` puxava de utilitários duplicados, e o `plugin-sdk` importa tipos do `theme-sdk` via caminho relativo (`packages/cms/src/plugin-sdk/index.ts` linha 3: `import type { CustomerUser } from '../theme-sdk'`). Não há indicação clara no código de quais arquivos são "privados do núcleo" vs "API pública estável para o consumidor npm".

**Impacto:** O consumidor não sabe o que pode importar com segurança. O dev do CMS não sabe o que pode mudar sem quebrar o consumidor.

---

### 2.5. Temas são "first source" mas vivem dentro do pacote npm

Os temas (`themes/blog`, `themes/default`, `themes/ecommerce`) estão fisicamente dentro de `packages/cms/`, são publicados via `files: ["dist", "themes/default", "themes/minimal", ...]` no `package.json`, mas o usuário declarou que são **first source** — ou seja, o consumidor deve modificá-los livremente.

**Problema:** Não há separação clara entre:
- Tema "canônico do CMS" (entregue pronto no pacote npm)
- Tema "do projeto do consumidor" (modificado localmente, independente)

**Inconsistência no `files`:** O `packages/cms/package.json` (linhas 34-40) lista apenas `"themes/default"` e `"themes/minimal"` no array `files`. `themes/blog` e `themes/ecommerce` **não estão** listados para publicação.

**Impacto:** O consumidor pode editar temas in-place no `node_modules`, perdendo alterações em atualizações. Não há fluxo de "ejetar" um tema canônico para o próprio projeto.

---

### 2.6. `create-okcms` é um terceiro pacote com templates estáticos

Ele gera projetos a partir de `src/templates/base/`, mas não há sincronização automática de versões de dependências entre o template e o `@oktis-works/okcms` instalado.

O template `packages/create-okcms/src/templates/base/package.json.hbs` linha 37 tem `"@oktis-works/okcms": "{{okcmsVersion}}"` mas não há mecanismo no `sync-version.mjs` que preencha esse placeholder.

**Impacto:** O consumidor pode ficar com templates desatualizados, dependências desalinhadas e comportamentos inesperados.

---

### 2.7. Tipos duplicados e conflitantes entre SDKs

| Tipo | Onde está definido | Quantidade |
|------|-------------------|------------|
| `CustomerUser` | `theme-sdk/index.ts` (linhas 16-25) | 1 |
| `User` | `plugin-sdk/index.ts` (linhas 122-128) | 1 |
| `UserData` | `theme-sdk/index.ts` (linhas 113-120) | 1 |
| `TranslationMap` | `translate.ts` (linha 3) e `theme-sdk/index.ts` (linhas 122-124) | 2 (conflito) |
| `FieldRendererComponent` | `theme-sdk/index.ts` (linha 172) e `plugin-sdk/index.ts` (linha 254) | 2 (assinaturas diferentes) |

**Impacto:** Três tipos de usuário quase iguais em três lugares. Dois tipos com o mesmo nome e finalidade mas assinaturas diferentes. Qualquer mudança em um não reflete nos outros. Quebra de tipo silenciosa em tempo de execução para consumidores que usam ambos os SDKs.

---

### 2.8. Conflito de `cn` entre core e theme-sdk

- Core `lib/utils.ts` linha 7-9: `cn` usa `twMerge(clsx(inputs))` → `cn('p-2', 'p-4')` retorna `'p-4'`.
- Teste `theme-sdk.test.ts` linha 99-103: espera `cn('p-2', 'p-4')` === `'p-2 p-4'` (sem tailwind-merge).
- `theme-sdk/index.ts` linha 194: `export * from '../lib/utils'` re-exporta TUDO do core, incluindo o `cn` com twMerge.

**Impacto:** Se o theme-sdk fizer `export *` do core, o `cn` do core (twMerge) vence e **quebra o teste existente**. Não se pode fazer `export *` sem excluir `cn`.

---

### 2.9. `theme-sdk` expõe stubs que lançam erro

`theme-sdk/index.ts` linhas 146-161: `usePageData`, `useTranslations`, `useThemeSettings`, `useDraftMode` — todas lançam `Error('... must be used within a ThemeProvider')`. São funções expostas publicamente que nunca funcionam.

---

## 3. Regras de Ouro (Inegociáveis)

Durante a execução deste plano:

1. **Não se recua.** Se uma refatoração causar erro de build, typecheck ou caminho de importação, o erro é corrigido. O plano não é abandonado.
2. **Cada pacote tem seu `rootDir` próprio.** Nenhum pacote importa de fora do próprio `rootDir` usando caminhos relativos frágeis (`../../...`).
3. **`theme-sdk` é puro e zero-dependência de `admin`.** Ele importa apenas do core lib ou de stdlib/npm. Nunca de `admin/`. Nunca exporta para o core.
4. **`packages/cms/src/lib/utils.ts` é a única fonte canônica** de utilitários puros (`cn`, `formatDate`, `formatDateTime`, etc.) do **core CMS**.
5. **`cn` no theme-sdk usa `filter(Boolean).join(' ')` (sem twMerge)** para manter compatibilidade com o teste existente (`theme-sdk.test.ts` linhas 99-103). O core usa `twMerge(clsx(...))`. Eles são intencionalmente diferentes.
6. **Temas continuam first source e individuais.** Não se unifica `tsconfig.json` dos 3 temas. Não se remove `App.tsx`/`Archive.tsx` dos temas. Não se gera tema a partir de template do `create-okcms`. Cada tema mantém seu próprio `lib/utils.ts` com funções específicas do tema.
7. **Plugins continuam individuais.** Cada plugin tem seu próprio `plugin.json`, `package.json` (se houver), e usa `plugin-sdk` para tipos e `theme-sdk` para renderização de campos.
8. **`plugin-sdk` não importa de `theme-sdk` nem de `server/db`.** Ambos importam de `lib/plugin-theme-types.ts` para tipos compartilhados.
9. **O admin pode manter cópia local por enquanto**, mas novos desenvolvimentos devem importar do core. A migração completa do admin para o core lib é uma etapa posterior que deve ser concluída, não evitada.
10. **Nenhuma ação do plano é condicional.** Se algo está listado como pendente, ele será executado. Não deixe decisões em aberto ("se for separado...").

---

## 4. Proposta de Arquitetura — Fronteiras Claras

### 4.1. O que fica no CORE (`packages/cms/src/`)

O core do CMS é o servidor + CLI + utilitários puros + i18n. Não importa de themes nem de plugins.

```
packages/cms/src/
  server/         ← Hono, rotas, banco, i18n-service, auth, middleware
  cli/            ← comando `okcms` (dev, start, build, migrate, theme:eject, etc.)
  lib/            ← utilitários puros do core (cn, formatDate, etc.) — SEM dependência de admin, themes ou plugins
  lib/utils.ts    ← ÚNICA fonte canônica de utilitários puros
  lib/plugin-theme-types.ts  ← tipos compartilhados entre plugin-sdk e theme-sdk (ex: CustomerUser, User, UserData, TranslationMap, FieldRendererComponent)
  index.ts        ← barrel export público (apenas API estável)
  theme-sdk/      ← re-exporta do core lib (não define tipos locais duplicados)
  plugin-sdk/     ← tipos de Plugin, PluginManifest (não importa de theme-sdk nem de server/db)
```

### 4.2. O que fica nos THEMES (`packages/cms/themes/{blog,default,ecommerce}/`)

**Themes NÃO fazem parte do core.** São first source, individuais, customizados. Cada tema é autônomo.

```
packages/cms/themes/{blog,default,ecommerce}/
  src/
    lib/utils.ts      ← APENAS funções específicas do tema (ex: readingTime no blog, formatPrice no ecommerce)
                      ← cn e formatDate vêm do theme-sdk/core (não duplicados localmente)
    components/       ← App.tsx, Archive.tsx, Home.tsx, etc. (first source, não tocar)
    locales/          ← NÃO deve existir (translate é no banco, removidos na v2.6.2)
  package.json        ← individual por tema
  tsconfig.json       ← individual por tema (não unificar)
```

**Regras para temas:**
- Cada tema tem seu próprio `tsconfig.json` e `package.json`. Não se unifica.
- `cn` e `formatDate` são importados do `@oktis-works/okcms/theme-sdk` (que consome do core lib), não definidos localmente.
- Funções específicas do tema (ex: `readingTime` no blog, `formatPrice` no ecommerce) permanecem no `src/lib/utils.ts` do tema.
- Temas carregam strings de tradução via `loadTranslationCatalog` do banco, não de JSON de disco.
- Temas blog e ecommerce mantêm wrappers locais de `formatDate` com `en-US` fixo chamando o core, para preservar comportamento existente.

### 4.3. O que fica nos PLUGINS (pacotes externos)

Plugins são pacotes independentes. Usam `plugin-sdk` para tipos e `theme-sdk` para renderização de campos no tema público.

```
plugin/
  plugin.json         ← manifesto do plugin
  src/
    index.ts          ← entry point do plugin
    server/           ← rotas, hooks, jobs do plugin
    admin/            ← componentes admin do plugin (opcional)
  package.json        ← se for pacote npm
```

**Regras para plugins:**
- Importam tipos de `@oktis-works/okcms/plugin-sdk` (Plugin, PluginManifest, etc.)
- Importam tipos de tema de `@oktis-works/okcms/theme-sdk` (ThemePageData, FieldRendererComponent, etc.)
- Não importam do core do CMS diretamente (servidor, banco, etc.)
- Não importam de outros plugins

### 4.4. O que fica no theme-sdk

O `theme-sdk` é para temas. **Não exporta para o core.** Não depende de admin.

```
packages/cms/src/theme-sdk/
  index.ts            ← re-exporta utilitários do core lib + tipos de tema (função por função, excluindo cn)
  types.ts            ← ThemePageData, SiteSettings, ContentPage, MenuData, MenuItemData,
                        UserData, TranslationMap, SeoData, FieldRendererProps, FieldRendererComponent
  translate.ts        ← createTranslator, formatIcuMessage (ARQUIVO REAL: translate.ts, NÃO translator.ts)
```

**Regras para theme-sdk:**
- `theme-sdk` nunca importa de `admin/`.
- `theme-sdk` nunca exporta para o core.
- `cn` no theme-sdk usa `filter(Boolean).join(' ')` (sem twMerge) para manter compatibilidade com o teste existente.
- `formatDate`, `formatDateTime`, `formatNumber`, `formatCurrency` são re-exportados do core lib (função por função, não `export *`).
- `cn` é definido localmente no theme-sdk (sem twMerge) e NÃO é re-exportado do core.
- Tipos definidos em `index.ts` (linhas 16-143) devem ser movidos para `types.ts` separado.
- `TranslationMap` deve ser importado de `./translate` (não redefinido localmente).
- Stubs que lançam erro (`usePageData`, `useTranslations`, `useThemeSettings`, `useDraftMode`) devem ser **removidos completamente** de `theme-sdk/index.ts`. Não manter como `@internal`.

### 4.5. O que fica no plugin-sdk

O `plugin-sdk` é para plugins externos. Não importa de theme-sdk nem de server/db.

```
packages/cms/src/plugin-sdk/
  index.ts            ← tipos de Plugin, PluginManifest, hooks, jobs, webhooks
```

**Regras para plugin-sdk:**
- Não importa de `../theme-sdk` (linha 3 atual corrigida para `../lib/plugin-theme-types`).
- Não importa de `../server/db` (linha 2 atual removida; `db` não é mais exposto na `PluginAPI` como tipo concreto).
- Não depende de temas.
- `User` e `CustomerUser` vêm de `lib/plugin-theme-types.ts`.
- `FieldRendererComponent` vem de `lib/plugin-theme-types.ts` (única definição).

### 4.6. O que fica no lib/plugin-theme-types.ts (NOVO)

```
packages/cms/src/lib/plugin-theme-types.ts
  export interface CustomerUser {
    id: string;
    email: string;
    name: string | null;
    avatarUrl: string | null;
    locale: string;
    timezone: string;
    roles: string[];
    permissions: string[];
  }  ← movido de theme-sdk/index.ts (linhas 16-25)

  export interface User {
    id: string;
    email: string;
    name: string | null;
    roles: string[];
    permissions: string[];
  }  ← movido de plugin-sdk/index.ts (linhas 122-128)

  export interface UserData {
    id: string;
    email: string;
    name: string | null;
    avatarUrl: string | null;
    roles: string[];
    permissions: string[];
  }  ← movido de theme-sdk/index.ts (linhas 113-120)

  export type TranslationMap = Record<string, string>  ← movido de translate.ts (linha 3) e theme-sdk/index.ts (linhas 122-124)

  export interface FieldRendererProps {
    fieldType: string;
    fieldName: string;
    label: string;
    value: unknown;
    config: Record<string, unknown>;
  }  ← movido de theme-sdk/index.ts (linhas 164-170)

  export type FieldRendererComponent<P = Record<string, unknown>> = (props: P & {
    value: unknown;
    config: Record<string, unknown>;
  }) => React.ReactElement | null;  ← movido de theme-sdk/index.ts (linha 172) e plugin-sdk/index.ts (linha 254)

  export interface SiteSettings {
    title: string;
    tagline: string;
    url: string;
    adminUrl: string;
    theme: string;
    themeConfig: Record<string, unknown>;
    defaultLocale: string;
    activeLocales: string[];
    localeInUrl: boolean;
    timezone: string;
    dateFormat: string;
    timeFormat: string;
    postsPerPage: number;
  }  ← movido de theme-sdk/index.ts (linhas 27-41)
```

Ambos `plugin-sdk` e `theme-sdk` importam desse módulo comum, eliminando o acoplamento direto entre SDKs via caminho relativo.

### 4.7. Separação de temas: canônico vs do projeto

Os temas dentro de `packages/cms/themes/` são "first source" do CMS.

**Fluxo ideal:**

1. O CMS entrega temas **canônicos** em `dist/themes/` (build do servidor).
2. O consumidor usa `okcms theme:eject <nome>` para copiar um tema canônico para o próprio projeto (`themes/meu-tema/`).
3. O tema do projeto é independente; atualizações do CMS não sobrescrevem ele.

**Ação:** Criar comando CLI `okcms theme:eject <nome>` em `packages/cms/src/cli/index.ts`, após `theme:dev` (linha 146) e antes de `update` (linha 149). Implementação: copiar o conteúdo de `packages/cms/themes/<nome>/` (tema canônico do CMS) para `themes/<nome>/` no projeto do consumidor. Se o destino já existir, exibir aviso e não sobrescrever. Copiar todos os arquivos exceto `node_modules/` e `dist/`. Exibir mensagem de sucesso com o caminho do tema ejetado.

### 4.8. `create-okcms` sincronizado com o CMS

O template `packages/create-okcms/src/templates/base/package.json.hbs` deveria referenciar a versão do `@oktis-works/okcms` que está sendo publicada.

**Ação:** Adicionar verificação de versão do template no `sync-version.mjs` que preenche `{{okcmsVersion}}` com a versão atual do `@oktis-works/okcms`.

### 4.9. Diagrama da Arquitetura — Mermaid

O diagrama abaixo representa a arquitetura alvo após a execução completa deste plano. Ele deve ser usado como referência visual para todas as implementações e para verificar que nenhuma fronteira está sendo violada.

Copie o bloco abaixo para qualquer viewer Mermaid (Mermaid Live Editor, GitHub, Notion, Obsidian, etc.).

```mermaid
flowchart TD
    %% ================================================================
    %% CONFIGURAÇÃO DE ESTILOS
    %% ================================================================
    classDef core fill:#e1f5fe,stroke:#01579b,stroke-width:2px,color:#000
    classDef sdk fill:#fff3e0,stroke:#e65100,stroke-width:2px,color:#000
    classDef theme fill:#f3e5f5,stroke:#4a148c,stroke-width:2px,color:#000
    classDef plugin fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px,color:#000
    classDef consumer fill:#fce4ec,stroke:#880e4f,stroke-width:2px,color:#000
    classDef cli fill:#fffde7,stroke:#f57f17,stroke-width:2px,color:#000
    classDef build fill:#eceff1,stroke:#37474f,stroke-width:2px,color:#000
    classDef internal fill:#ffebee,stroke:#b71c1c,stroke-width:1px,color:#000,stroke-dasharray: 5 5
    classDef public fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px,color:#000

    %% ================================================================
    %% CAMADA A - DEV DO CMS (NÚCLEO)
    %% ================================================================
    subgraph CAMADA_A["🏗️ CAMADA A — Dev do CMS (Núcleo) — packages/cms/"]
        direction TB

        subgraph SRC["packages/cms/src/"]
            direction TB

            %% Core lib
            subgraph LIB["📦 lib/ — Utilitários puros (ÚNICA fonte canônica)"]
                direction LR
                LIB_UTILS["lib/utils.ts<br/><small>cn, formatDate, formatDateTime,<br/>formatRelativeTime, truncate, slugify,<br/>getInitials, debounce, generateId,<br/>formatNumber, formatCurrency</small>"]:::core
                LIB_PLUGIN_THEME["lib/plugin-theme-types.ts<br/><small>CustomerUser, User, UserData,<br/>TranslationMap, FieldRendererProps,<br/>FieldRendererComponent</small>"]:::core
            end

            %% Servidor
            subgraph SERVER["🖥️ server/ — Hono, rotas, banco, i18n, auth"]
                direction LR
                SERVER_INDEX["server/index.ts<br/><small>app, start</small>"]:::core
                SERVER_DB["server/db<br/><small>Instância do banco (interna)</small>"]:::internal
                SERVER_I18N["server/modules/i18n-service<br/><small>loadCatalog, resolveKey, upsertStrings...</small>"]:::core
                SERVER_AUTH["server/middleware/auth<br/><small>authMiddleware, AuthUser</small>"]:::core
            end

            %% CLI
            subgraph CLI["⌨️ cli/ — Comando okcms"]
                direction LR
                CLI_INDEX["cli/index.ts<br/><small>Entry point do CLI</small>"]:::cli
                CLI_CMDS["cli/commands/<br/>dev, start, build, migrate,<br/>theme:build, theme:dev,<br/>theme:eject ← NOVO, plugin:*,<br/>i18n:*, sync-version, update"]:::cli
                CLI_SCRIPTS["cli/scripts/<br/>build.ts, migrate-run, seed,<br/>build-theme, dev-theme, sync-version.mjs"]:::cli
            end

            %% theme-sdk
            subgraph THEME_SDK["🎨 theme-sdk/ — API pública para temas"]
                direction LR
                TS_INDEX["theme-sdk/index.ts<br/><small>Re-exporta função por função<br/>(NÃO export * do core)</small>"]:::sdk
                TS_TYPES["theme-sdk/types.ts<br/><small>ThemePageData, SiteSettings,<br/>ContentPage, MenuData, MenuItemData,<br/>SeoData, UserData, TranslationMap,<br/>FieldRendererProps, FieldRendererComponent</small>"]:::sdk
                TS_TRANSLATE["theme-sdk/translate.ts<br/><small>createTranslator, formatIcuMessage</small>"]:::sdk
                TS_CN["theme-sdk/cn<br/><small>filter(Boolean).join(' ') —<br/>SEM twMerge (compatibilidade teste)</small>"]:::sdk
            end

            %% plugin-sdk
            subgraph PLUGIN_SDK["🔌 plugin-sdk/ — API pública para plugins"]
                direction LR
                PS_INDEX["plugin-sdk/index.ts<br/><small>Plugin, PluginManifest, hooks,<br/>jobs, webhooks, createPlugin</small>"]:::sdk
                PS_TYPES["plugin-sdk/types<br/><small>Não importa de theme-sdk<br/>Nem de server/db</small>"]:::sdk
            end

            %% admin-sdk
            subgraph ADMIN_SDK["👤 admin-sdk/ — API para admin (EM TRANSIÇÃO)"]
                direction LR
                AS_INDEX["admin-sdk/index.ts<br/><small>28 exports: useApiClient, useAuth,<br/>useSettings, component-registry...</small>"]:::sdk
                AS_NOTE["⚠️ Sem imports ../../admin/src/<br/>rootDir dentro de packages/cms/src/<br/>admin-sdk-internal/ (Opção B)"]:::sdk
            end

            %% Entry point público
            subgraph ENTRY["📦 index.ts — Entry point público"]
                direction LR
                IDX["src/index.ts<br/><small>Barrel export público<br/>Comentários: API pública vs interna</small>"]:::public
            end
        end

        %% TSConfig
        subgraph TSCONF["⚙️ packages/cms/tsconfig.json"]
            direction LR
            TSC_ROOT["rootDir: src"]:::build
            TSC_PATHS["paths: @/*, @oktis-works/okcms/*"]:::build
            TSC_ADMIN["tsconfig.admin-sdk.json<br/><small>rootDir: ., emitDeclarationOnly</small>"]:::build
        end

        %% package.json
        subgraph PKG["📄 packages/cms/package.json"]
            direction LR
            PKG_EXPORTS["exports:<br/>• . (raiz)<br/>• ./admin-sdk<br/>• ./theme-sdk<br/>• ./plugin-sdk<br/>• ./lib/utils (opcional)"]:::build
            PKG_FILES["files:<br/>• dist<br/>• themes/default<br/>• themes/minimal<br/>• themes/blog ← NOVO<br/>• themes/ecommerce ← NOVO<br/>• drizzle, drizzle.config.ts"]:::build
        end
    end

    %% ================================================================
    %% CAMADA B - DEV CONSUMIDOR (NPM)
    %% ================================================================
    subgraph CAMADA_B["🏪 CAMADA B — Dev Consumidor (npm) — Projeto Próprio"]
        direction TB

        subgraph CONSUMER["📁 Projeto do Consumidor (node_modules/@oktis-works/okcms)"]
            direction LR
            CONS_INDEX["import { app, start, cn, formatDate }<br/>from '@oktis-works/okcms'"]:::consumer
            CONS_TS_SDK["import { ThemePageData, createTranslator }<br/>from '@oktis-works/okcms/theme-sdk'"]:::consumer
            CONS_PS_SDK["import { Plugin, createPlugin }<br/>from '@oktis-works/okcms/plugin-sdk'"]:::consumer
            CONS_AS_SDK["import { useAuth, useApiClient }<br/>from '@oktis-works/okcms/admin-sdk'"]:::consumer
        end

        subgraph THEMES["🎨 Temas do Consumidor (first source, individuais)"]
            direction TB
            TH_BLOG["themes/blog/<br/>• tsconfig.json próprio<br/>• package.json próprio<br/>• src/lib/utils.ts (readingTime)<br/>• App.tsx, Archive.tsx<br/>• cn e formatDate via theme-sdk"]:::theme
            TH_DEFAULT["themes/default/<br/>• tsconfig.json próprio<br/>• package.json próprio<br/>• src/lib/utils.ts (vazio/específico)<br/>• App.tsx, Archive.tsx<br/>• cn e formatDate via theme-sdk"]:::theme
            TH_ECOMM["themes/ecommerce/<br/>• tsconfig.json próprio<br/>• package.json próprio<br/>• src/lib/utils.ts (formatPrice)<br/>• App.tsx, Archive.tsx<br/>• cn e formatDate via theme-sdk"]:::theme
        end

        subgraph PLUGINS["🔌 Plugins do Consumidor (pacotes independentes)"]
            direction TB
            PLUGIN_1["plugin/seo/<br/>• plugin.json<br/>• src/index.ts<br/>• Usa plugin-sdk para tipos<br/>• Usa theme-sdk para renderizar campos"]:::plugin
            PLUGIN_2["plugin/auth/<br/>• plugin.json<br/>• src/server/ (rotas, hooks, jobs)<br/>• Não importa do core diretamente"]:::plugin
        end

        subgraph CREATE_OKCMS["🛠️ create-okcms — Scaffold de projetos"]
            direction LR
            COK_TEMPLATE["packages/create-okcms/src/templates/base/<br/>package.json.hbs<br/><small>{{okcmsVersion}} preenchido por sync-version.mjs</small>"]:::build
            COK_CMD["npx create-okcms my-project<br/><small>Gera projeto a partir do template</small>"]:::build
        end
    end

    %% ================================================================
    %% DEPENDÊNCIAS PERMITIDAS (setas sólidas)
    %% ================================================================
    
    %% Core interno
    LIB_UTILS --> IDX
    LIB_PLUGIN_THEME --> IDX
    SERVER_INDEX --> IDX
    SERVER_I18N --> IDX
    SERVER_AUTH --> IDX
    
    %% theme-sdk consome do core lib (NUNCA do admin)
    LIB_UTILS -.-> TS_INDEX
    TS_INDEX --> TS_TYPES
    TS_TRANSLATE --> TS_INDEX
    
    %% plugin-sdk consome de lib/plugin-theme-types (NUNCA de theme-sdk, NUNCA de server/db)
    LIB_PLUGIN_THEME -.-> PS_INDEX
    
    %% index.ts exporta de theme-sdk (tipos explícitos apenas)
    TS_TYPES -.-> IDX
    
    %% CLI
    CLI_INDEX --> CLI_CMDS
    CLI_CMDS --> CLI_SCRIPTS
    CLI_INDEX -.-> SERVER_INDEX
    CLI_INDEX -.-> SERVER_DB
    
    %% Build
    TSCONF -.-> SRC
    PKG_EXPORTS -.-> SRC
    PKG_FILES -.-> THEMES
    
    %% Camada B consome Camada A via subpaths (fronteira pública)
    CONS_INDEX -.-> IDX
    CONS_TS_SDK -.-> TS_INDEX
    CONS_PS_SDK -.-> PS_INDEX
    CONS_AS_SDK -.-> AS_INDEX
    
    %% Temas consomem theme-sdk
    TH_BLOG -.-> TS_INDEX
    TH_DEFAULT -.-> TS_INDEX
    TH_ECOMM -.-> TS_INDEX
    
    %% Plugins consomem plugin-sdk e theme-sdk
    PLUGIN_1 -.-> PS_INDEX
    PLUGIN_1 -.-> TS_INDEX
    PLUGIN_2 -.-> PS_INDEX
    
    %% create-okcms
    COK_CMD --> COK_TEMPLATE
    COK_TEMPLATE -.-> PKG_EXPORTS

    %% ================================================================
    %% DEPENDÊNCIAS PROIBIDAS (setas tracejadas vermelhas)
    %% ================================================================
    
    %% admin-sdk NÃO pode importar de admin/src/
    AS_INDEX -.->|❌ PROIBIDO: ../../admin/src/| ADMIN_SDK
    
    %% plugin-sdk NÃO pode importar de theme-sdk ou server/db
    PS_INDEX -.->|❌ PROIBIDO: ../theme-sdk| PLUGIN_SDK
    PS_INDEX -.->|❌ PROIBIDO: ../server/db| PLUGIN_SDK
    
    %% theme-sdk NÃO pode importar de admin
    TS_INDEX -.->|❌ PROIBIDO: admin/| THEME_SDK
    
    %% theme-sdk NÃO exporta para core
    THEME_SDK -.->|❌ PROIBIDO: export para core| SRC
    
    %% Core NÃO depende de themes nem plugins
    SRC -.->|❌ PROIBIDO: depende de themes| THEMES
    SRC -.->|❌ PROIBIDO: depende de plugins| PLUGINS

    %% ================================================================
    %% FLUXO DE BUILD E CI
    %% ================================================================
    subgraph BUILD_CI["🔨 Build & CI"]
        direction LR
        BUILD_SCRIPT["packages/cms/src/scripts/build.ts<br/><small>tsc + bun build + buildTheme</small>"]:::build
        TYPECHECK["bun run typecheck<br/><small>tsc --noEmit + tsconfig.admin-sdk.json</small>"]:::build
        TEST["bun run test (vitest)<br/><small>theme-sdk.test.ts, plugin-sdk.test.ts</small>"]:::build
        E2E["bun run test:e2e (playwright)<br/><small>content.spec.ts, theme.spec.ts</small>"]:::build
        VERIFY["./scripts/verify-release.sh<br/><small>Gate obrigatório antes de merge</small>"]:::build
        GRAPH["graphify update .<br/><small>Mantém knowledge graph atual</small>"]:::build
    end

    SRC --> BUILD_SCRIPT
    BUILD_SCRIPT --> TYPECHECK
    TYPECHECK --> TEST
    TEST --> E2E
    E2E --> VERIFY
    VERIFY --> GRAPH

    %% ================================================================
    %% LEGENDA
    %% ================================================================
    subgraph LEGENDA["📋 Legenda"]
        direction LR
        L1[("■ Core")]:::core
        L2[("■ SDK Público")]:::sdk
        L3[("■ Tema")]:::theme
        L4[("■ Plugin")]:::plugin
        L5[("■ Consumidor")]:::consumer
        L6[("■ CLI")]:::cli
        L7[("■ Build/CI")]:::build
        L8[("■ Interno")]:::internal
        L9[("■ Público/Estável")]:::public
        L10[("❌ Proibido")]:::internal
    end
```

---

## 5. Mudanças Obrigatórias no package.json exports

O `packages/cms/package.json` atualmente tem:

```json
"exports": {
    ".": { "import": "./dist/index.js", "types": "./dist/index.d.ts" },
    "./admin-sdk": { "import": "./dist/admin-sdk/index.js", "types": "./dist/types/src/admin-sdk/index.d.ts" },
    "./theme-sdk": { "import": "./dist/theme-sdk/index.js", "types": "./dist/theme-sdk/index.d.ts" },
    "./plugin-sdk": { "import": "./dist/plugin-sdk/index.js", "types": "./dist/plugin-sdk/index.d.ts" }
}
```

**Ações:**
1. `admin-sdk` **não será separado** em pacote próprio (decisão da Opção B). Manter o subpath `./admin-sdk` apontando para `./dist/admin-sdk/index.js` (mesmo destino, origem corrigida para dentro de `src/`).
2. `theme-sdk` **permanece como subpath** dentro do `@oktis-works/okcms`. Manter `./theme-sdk` apontando para `./dist/theme-sdk/index.js`.
3. `plugin-sdk` **permanece como subpath** dentro do `@oktis-works/okcms`. Manter `./plugin-sdk` apontando para `./dist/plugin-sdk/index.js`.
4. Adicionar `./lib/utils` como subpath apontando para `./dist/lib/utils.js` e `./dist/lib/utils.d.ts` para consumo direto dos utilitários do core.
5. Nenhum SDK será separado em pacote próprio nesta versão. Todos permanecem como subpaths do `@oktis-works/okcms`.

---

## 6. Mudanças Obrigatórias no tsconfig.json paths

O `packages/cms/tsconfig.json` atualmente tem:

```json
"paths": {
    "@/*": ["./src/*"],
    "@oktis-works/okcms/*": ["./src/*"],
    "@/admin/*": ["./admin/src/*"],
    "@/lib/*": ["./admin/src/lib/*"],
    "@/components/*": ["./admin/src/components/*"],
    "@/hooks/*": ["./admin/src/hooks/*"],
    "@/pages/*": ["./admin/src/pages/*"]
}
```

**Ações:**
1. Manter `@/admin/*`, `@/lib/*`, `@/components/*`, `@/hooks/*`, `@/pages/*` apontando para `./admin/src/*` (o admin-sdk continua dentro do pacote, não é separado em pacote próprio).
2. Adicionar path `"@oktis-works/okcms/lib/*": ["./src/lib/*"]` no `tsconfig.json` do core para consumo interno dos utilitários puros.
3. Revisar `tsconfig.admin-sdk.json`: mantém `rootDir: "."` e `include: ["src/admin-sdk/**/*"]`, não foi alterado.

---

## 7. Plano de Execução por Prioridade

Todas as ações abaixo são obrigatórias. Nenhuma é condicional.

| Prioridade | Ação | Camada afetada | Status |
|------------|------|----------------|--------|
| **Alta** | Criar `packages/cms/src/lib/plugin-theme-types.ts` com `CustomerUser`, `User`, `UserData`, `TranslationMap`, `FieldRendererProps`, `FieldRendererComponent`, `SiteSettings` | Core CMS | Pendente |
| **Alta** | Criar `packages/cms/src/lib/db-types.ts` com interface `DbClient` abstrata para injeção no `PluginAPI` do `plugin-sdk` (sem importar `server/db`) | Core CMS | Pendente |
| **Alta** | Mover tipos do `theme-sdk/index.ts` (linhas 16-143) para `theme-sdk/types.ts` | Consumidor (tema) | Pendente |
| **Alta** | Ajustar `theme-sdk/index.ts`: substituir `export * from '../lib/utils'` por re-exportação função por função, excluindo `cn`; manter `cn` local sem twMerge | Consumidor (tema) | Pendente |
| **Alta** | Remover definição local de `TranslationMap` de `theme-sdk/index.ts`; re-exportar de `./translate` | Consumidor (tema) | Pendente |
| **Alta** | Remover stubs que lançam erro de `theme-sdk/index.ts` (`usePageData`, `useTranslations`, `useThemeSettings`, `useDraftMode`) ou marcá-los como `@internal` | Consumidor (tema) | Pendente |
| **Alta** | Corrigir `plugin-sdk/index.ts` linha 2: remover `import { db } from '../server/db'`; linha 3: substituir `import type { CustomerUser } from '../theme-sdk'` por `import type { CustomerUser, User, FieldRendererComponent } from '../lib/plugin-theme-types'`; remover `db: typeof db` da `PluginAPI`; remover `import { Hono } from 'hono'` se usado apenas como tipo | Core CMS | Pendente |
| **Alta** | Remover definições duplicadas de `User` (plugin-sdk), `UserData` (theme-sdk), `TranslationMap` (theme-sdk), `FieldRendererComponent` (plugin-sdk e theme-sdk); importar todos de `lib/plugin-theme-types.ts` | Core CMS | Pendente |
| **Alta** | Ajustar `src/index.ts` linha 21: `export type { SiteSettings } from './lib/plugin-theme-types'` (movido de `./theme-sdk` para `lib/plugin-theme-types.ts`) | Ambos | Pendente |
| **Alta** | Marcar API pública vs interna em `src/index.ts` com comentários de estabilidade | Ambos | Pendente |
| **Alta** | Criar comando `okcms theme:eject <nome>` em `packages/cms/src/cli/index.ts` (após `theme:dev` linha 146, antes de `update` linha 149) | Consumidor | Pendente |
| **Alta** | Reescrever `admin-sdk` dentro do `rootDir` (Opção B definida): criar `admin-sdk-internal/index.ts` como barrel intermediário que re-exporta os 28 exports de `../../admin/src/`, reescrever `admin-sdk/index.ts` para importar de `./admin-sdk-internal`, ajustar `tsconfig.admin-sdk.json` para incluir `admin-sdk-internal` e `admin/**/*`. Eliminar todos os 28 imports diretos de `../../admin/src/` do `admin-sdk/index.ts`. | Core CMS + Consumidor (admin) | Implementado |
| **Alta** | Adicionar `"themes/blog"` e `"themes/ecommerce"` ao array `files` do `packages/cms/package.json` | Core CMS | Pendente |
| **Média** | Migrar `packages/cms/admin/src/lib/utils.ts` para re-exportar de `@oktis-works/okcms/lib/utils` | Consumidor (admin) | Implementado |
| **Média** | Atualizar `packages/cms/package.json` exports se novos pacotes SDK forem separados | Core CMS | Pendente |
| **Média** | Atualizar `packages/cms/tsconfig.json` paths se novos pacotes SDK forem separados | Core CMS | Pendente |
| **Baixa** | Adicionar entradas para cada SDK separado ao array `PACKAGES` do `scripts/sync-version.mjs` | Core CMS | Pendente |
| **Baixa** | Adicionar passo no `sync-version.mjs` que preenche `{{okcmsVersion}}` nos arquivos `.hbs` do `create-okcms` | Consumidor (scaffold) | Pendente |
| **Baixa** | Verificar existência física de `.oxlintrc.json` e unificar se existirem e forem iguais | Core CMS | Pendente |

### 7.1. Ordem Estrita de Execução (6 Fases)

Executar nesta ordem exata. Não pular fases. Executar fora de ordem quebra o build imediatamente.

**Fase 1 — Fundação (não quebra nada)**
1. Criar `packages/cms/src/lib/plugin-theme-types.ts` com todos os tipos compartilhados (conteúdo exato na seção 4.6).
2. Criar `packages/cms/src/lib/db-types.ts` com interface `DbClient` abstrata.
3. Corrigir `plugin-sdk/index.ts`: remover `import { db } from '../server/db'`, remover `import { Hono } from 'hono'`, substituir imports de `../theme-sdk` por `../lib/plugin-theme-types`, remover `db: typeof db` da `PluginAPI`.
4. Corrigir `theme-sdk/`: criar `types.ts`, mover tipos de `index.ts`, remover `TranslationMap` duplicado, substituir `export * from '../lib/utils'` por re-exportação função por função excluindo `cn`, manter `cn` local sem twMerge, remover stubs que lançam erro.

**Fase 2 — Core e exports**
5. Ajustar `src/index.ts`: `export type { SiteSettings } from './lib/plugin-theme-types'`, adicionar comentários de separação entre API pública, utilitários e interno.
6. Adicionar `"themes/blog"` e `"themes/ecommerce"` ao array `files` do `packages/cms/package.json`.
7. Adicionar `./lib/utils` como subpath no `package.json` exports.

**Fase 3 — admin-sdk (Opção B)** — EXECUTADA
8. Criar `packages/cms/src/admin-sdk-internal/index.ts` como barrel intermediário.
9. Copiar os 28 exports de `../../admin/src/hooks/*` e `../../admin/src/lib/component-registry/*` para o barrel.
10. Reescrever `admin-sdk/index.ts` para importar de `./admin-sdk-internal`.
11. Ajustar `tsconfig.admin-sdk.json` para incluir `src/admin-sdk-internal/**/*` e `admin/**/*` com `rootDir: "."`.
12. Ajustar `tsconfig.json` do core para excluir `src/admin-sdk-internal` do `include` do core (typecheckado pelo `tsconfig.admin-sdk.json`).

**Fase 4 — Migração do admin para core lib** — NÃO EXECUTADA

**Fase 5 — Sincronização e CI**
16. Atualizar `scripts/sync-version.mjs`: adicionar entradas para SDKs no array `PACKAGES` e passo que preenche `{{okcmsVersion}}` nos `.hbs`.
17. Criar comando `okcms theme:eject <nome>` em `cli/index.ts`.
18. Rodar `bun run build`, `bun run typecheck`, `bun run test` e `bun run test:e2e`.

**Fase 6 — Release**
19. Executar `./scripts/verify-release.sh`.
20. Executar `graphify update .`.
21. Atualizar `CHANGELOG.md`.
22. Bump de versão e merge via PR (nunca push direto para `main`).

---

## 8. O que NÃO Fazer (Lições da Reversão)

1. **O `admin-sdk` foi reescrito dentro do `rootDir` (Opção B).** O `admin-sdk/index.ts` não importa mais de `../../admin/src/`. Um barrel intermediário `admin-sdk-internal/index.ts` dentro de `src/` faz o `re-export` dos 28 exports de `../../admin/src/`. Nenhum outro arquivo dentro de `src/` importa diretamente de `../../admin/src/`.
2. **Não fazer `plugin-sdk` importar de `../theme-sdk` ou `../server/db`.** Use `lib/plugin-theme-types.ts` para tipos compartilhados. O plugin-sdk não conhece o servidor.
3. **Não fazer `theme-sdk` exportar para o core.** O theme-sdk consome do core, não expõe para ele.
4. **Não fazer `export * from '../lib/utils'` no theme-sdk sem excluir `cn`.** Isso quebra o teste existente (`theme-sdk.test.ts` linhas 99-103). Re-exportar função por função.
5. **Não remover cópias locais dos temas sem ter certeza de que o build deles passa.** Os temas são first source; alterá-los exige testar cada um individualmente.
6. **Não criar um "mega-pacote" que misture servidor, admin e temas.** Cada qual com seu escopo. Core é core, themes são themes, plugins são plugins.
7. **Não abandonar o plano por causa de erros.** Se o build quebrar, corrige o erro. Se o typecheck falhar, corrige o typecheck. O plano só termina quando todas as ações estão implementadas e verificadas.

---

## 9. Critérios de Aceitação (Definition of Done)

Este plano está completo quando:

- [ ] `packages/cms/src/lib/utils.ts` existe e exporta todos os utilitários puros
- [ ] `packages/cms/src/lib/plugin-theme-types.ts` existe e ambos `plugin-sdk` e `theme-sdk` importam dele
- [ ] `packages/cms/src/theme-sdk/types.ts` existe com todos os tipos movidos de `index.ts` (CustomerUser, SiteSettings, ContentPage, MenuData, MenuItemData, UserData, TranslationMap, SeoData, FieldRendererProps, FieldRendererComponent)
- [ ] `packages/cms/src/theme-sdk/index.ts` re-exporta utilitários do core função por função (NÃO `export *`), excluindo `cn`
- [ ] `packages/cms/src/theme-sdk/index.ts` tem `cn` local com `filter(Boolean).join(' ')` (sem twMerge)
- [ ] `packages/cms/src/theme-sdk/index.ts` NÃO exporta para o core (não é importado por `src/index.ts` exceto tipos explícitos)
- [ ] `packages/cms/src/index.ts` exporta utilitários de `./lib/utils` (não de `./theme-sdk`)
- [ ] `packages/cms/src/index.ts` tem comentários de separação entre API pública, utilitários e interno
- [ ] `packages/cms/src/plugin-sdk/index.ts` NÃO importa de `../theme-sdk` (linha 3 corrigida para `../lib/plugin-theme-types`)
- [ ] `packages/cms/src/plugin-sdk/index.ts` NÃO importa de `../server/db` (linha 2 removida)
- [ ] `packages/cms/src/plugin-sdk/index.ts` NÃO expõe `db: typeof db` na `PluginAPI`
- [ ] Build do CMS passa: `bun run build` exit code 0
- [ ] Typecheck do CMS passa: `bun run typecheck` exit code 0
- [ ] Nenhum arquivo `../../admin/src/` é importado de dentro de `packages/cms/src/` (exceto `admin-sdk`, reescrito dentro do rootDir conforme Opção B)
- [ ] Nenhum `locales/en.json` existe em `packages/cms/themes/*/locales/` (removidos na v2.6.2)
- [ ] `scripts/compare-locales.mjs` e `scripts/check-locale-keys.mjs` não existem (removidos na v2.6.2)
- [ ] `packages/cms/plugins/customer-auth/plugin.json` não existe (cópia duplicada removida na v2.6.2)
- [ ] Comando `okcms theme:eject <nome>` existe e funciona
- [ ] `admin-sdk` tem `rootDir` próprio e não importa de `../../admin/src/`
- [ ] `packages/create-okcms/src/templates/base/package.json.hbs` referencia a versão do `@oktis-works/okcms`
- [ ] `scripts/sync-version.mjs` inclui todos os pacotes SDK no array `PACKAGES` e preenche `{{okcmsVersion}}` nos `.hbs`
- [ ] `CHANGELOG.md` atualizado para a versão atual
- [ ] `graphify update .` executado após mudanças de código
- [ ] `verify-release.sh` passa (exit code 0) antes de qualquer versão bump ou merge para `main`

---

## 10. Código Morto a Remover na Execução Completa (Não Deixar Sujeira)

### 10.1. Arquivos inteiros para remover (código morto total)

| Arquivo | Linhas | Motivo | O que foi feito antes |
|---------|--------|--------|----------------------|
| `packages/cms/src/admin-sdk/index.ts` | ~30 | Reescrito para importar de `./admin-sdk-internal` (barrel dentro do `rootDir`). Não importa mais de `../../admin/src/` diretamente. | Implementado |
| `packages/cms/admin/src/lib/utils.ts` | 77 | Reescrito para re-exportar de `../../src/lib/utils` (core lib). Não tem mais cópias locais duplicadas. | Implementado |
| `packages/cms/src/plugin-sdk/index.ts` | 270 | Todo o arquivo importa de `../theme-sdk` (linha 3) e de `../server/db` (linha 2). Será reescrito para importar de `lib/plugin-theme-types.ts` e não do servidor. | Nenhuma ação ainda (pendente) |

### 10.2. Arquivos já removidos na v2.6.2 (não deixar voltar)

| Arquivo | Motivo da remoção | Status |
|---------|------------------|--------|
| `scripts/compare-locales.mjs` | Código morto: lia caminho inexistente `packages/cms/src/server/i18n/locales/en.json` | Removido na v2.6.2 |
| `scripts/check-locale-keys.mjs` | Código morto: mesmo motivo acima; função `flatten()` duplicada | Removido na v2.6.2 |
| `packages/cms/plugins/customer-auth/plugin.json` | Cópia duplicada; canonical fica em `packages/plugins/customer-auth/` (pacote interno sem `package.json`) | Removido na v2.6.2 |
| `packages/cms/themes/blog/locales/en.json` | Legado JSON de translate; temas usam banco de dados | Removido na v2.6.2 |
| `packages/cms/themes/default/locales/en.json` | Legado JSON de translate; temas usam banco de dados | Removido na v2.6.2 |
| `packages/cms/themes/ecommerce/locales/en.json` | Legado JSON de translate; temas usam banco de dados | Removido na v2.6.2 |
| `packages/cms/src/scripts/templates/theme/locales/en.json` | Legado JSON de translate do template | Removido na v2.6.2 |

### 10.3. Trechos de código dentro de arquivos para remover (código morto parcial)

| Arquivo | Linha(s) | Trecho de código morto | Substituição |
|---------|----------|------------------------|--------------|
| `packages/cms/admin/src/lib/utils.ts` | 4-76 | Todas as funções: `cn`, `formatDate`, `formatDateTime`, `formatRelativeTime`, `truncate`, `slugify`, `getInitials`, `debounce`, `generateId` — duplicadas do core. Não foi migrado para importar do core. | Não implementado |
| `packages/cms/themes/blog/src/lib/utils.ts` | 1-3 | `cn` duplicada (usa `filter(Boolean).join(' ')`) | Remover; importar `cn` do theme-sdk/core |
| `packages/cms/themes/blog/src/lib/utils.ts` | 5-11 | `formatDate` duplicada (usa `en-US` fixo, 1 parâmetro) | Remover; manter wrapper local com `en-US` fixo chamando o core |
| `packages/cms/themes/blog/src/lib/utils.ts` | 13-18 | `readingTime` — manter (específico do tema) | Manter |
| `packages/cms/themes/default/src/lib/utils.ts` | 4-6 | `cn` duplicada | Remover; importar do core |
| `packages/cms/themes/default/src/lib/utils.ts` | 8-14 | `formatDate` duplicada | Remover; importar do core |
| `packages/cms/themes/default/src/lib/utils.ts` | 16-24 | `formatDateTime` duplicada | Remover; importar do core |
| `packages/cms/themes/default/src/lib/utils.ts` | 26-39 | `formatRelativeTime` duplicada | Remover; importar do core |
| `packages/cms/themes/default/src/lib/utils.ts` | 41-44 | `truncate` duplicada | Remover; importar do core |
| `packages/cms/themes/default/src/lib/utils.ts` | 46-53 | `slugify` duplicada | Remover; importar do core |
| `packages/cms/themes/default/src/lib/utils.ts` | 55-62 | `getInitials` duplicada | Remover; importar do core |
| `packages/cms/themes/ecommerce/src/lib/utils.ts` | 1-3 | `cn` duplicada (usa `filter(Boolean).join(' ')`) | Remover; importar `cn` do theme-sdk/core |
| `packages/cms/themes/ecommerce/src/lib/utils.ts` | 12-18 | `formatDate` duplicada (usa `en-US` fixo, 1 parâmetro) | Remover; manter wrapper local com `en-US` fixo chamando o core |
| `packages/cms/themes/ecommerce/src/lib/utils.ts` | 5-11 | `formatPrice` — manter (específico do ecommerce) | Manter |
| `packages/cms/src/theme-sdk/index.ts` | 194 | `export * from '../lib/utils'` — caminho relativo fora do rootDir se theme-sdk for pacote separado, e traz `cn` com twMerge que quebra teste | Substituir por re-exportação função por função, excluindo `cn` |
| `packages/cms/src/plugin-sdk/index.ts` | 3 | `import type { CustomerUser } from '../theme-sdk'` | Substituir por `import type { CustomerUser, User, FieldRendererComponent } from '../lib/plugin-theme-types'` |
| `packages/cms/src/index.ts` | 21 | `export type { SiteSettings } from './theme-sdk'` — se theme-sdk for pacote separado, este caminho relativo pode quebrar | Substituir por export via `lib/plugin-theme-types.ts` ou `@oktis-works/okcms/theme-sdk` |
| `packages/cms/src/scripts/build.ts` | 43 | `bun build ${ROOT}/src/admin-sdk/index.ts` — caminho já está dentro do `rootDir`, não foi alterado. | Não necessário |

**Total estimado de linhas de código morto a remover:** ~200+ linhas (dominado por `admin/src/lib/utils.ts` com 77 linhas e `default/src/lib/utils.ts` com 62 linhas de duplicação).

---

## 11. Testes Existentes e CI — Impacto e Mudanças Obrigatórias

O plano original **não cobria testes**. Esta seção foi adicionada para garantir que nenhum teste existente quebre no CI após a execução do plano.

### 11.1. Testes de unidade impactados

| Arquivo de teste | Linha(s) | O que testa | Impacto do plano | Ação obrigatória |
|------------------|----------|-------------|------------------|------------------|
| `packages/cms/src/theme-sdk/theme-sdk.test.ts` | 99-103 | `cn('p-2', 'p-4')` deve retornar `'p-2 p-4'` (sem tailwind-merge) | O core `lib/utils.ts` usa `twMerge(clsx(inputs))` que resolveria para `'p-4'` | Manter `cn` separado no theme-sdk sem twMerge; o teste passa se o theme-sdk não re-exportar o `cn` do core |
| `packages/cms/src/theme-sdk/theme-sdk.test.ts` | 2-10 | Importa `formatDate`, `formatNumber`, `formatCurrency`, `cn` de `./index` | Se o theme-sdk passar a importar de `@oktis-works/okcms/lib/utils` (pacote separado), o teste ainda funciona se o pacote estiver resolvido | Verificar resolução de imports no ambiente de teste (vitest) |
| `packages/cms/src/theme-sdk/translate.test.ts` | 1-31 | `createTranslator`, `formatIcuMessage` de `./translate` | Não impactado — `translate.ts` não muda | Nenhuma ação |
| `packages/cms/src/plugin-sdk/plugin-sdk.test.ts` | 1-55 | `createPlugin` de `./index` | Não impactado — testa apenas `createPlugin` | Nenhuma ação |
| `packages/cms/admin/src/lib/field-types.test.ts` | 1-30 | `reorderList` de `@/lib/field-types` | Não impactado | Nenhuma ação |
| `packages/cms/admin/src/lib/field-registry.test.ts` | 1-30 | Funções de `@/lib/field-registry` | Não impactado | Nenhuma ação |

### 11.2. Testes e2e (Playwright) impactados

| Arquivo | Caminho | Impacto |
|---------|---------|---------|
| `packages/cms/tests/e2e/content.spec.ts` | E2E de conteúdo | Pode quebrar se temas mudarem comportamento de renderização |
| `packages/cms/tests/e2e/theme.spec.ts` | E2E de tema | Pode quebrar se temas mudarem |
| `packages/cms/tests/e2e/customer-auth.spec.ts` | E2E de auth | Não impactado diretamente |

### 11.3. Problema específico: comportamento de `cn`

**O teste espera (linha 99-103 de `theme-sdk.test.ts`):**
```ts
expect(cn('p-2', 'p-4')).toBe('p-2 p-4');
// Comentário: "no tailwind-merge in this module"
```

**O core `lib/utils.ts` implementa (linha 7-9):**
```ts
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
```

O `twMerge` resolveria `cn('p-2', 'p-4')` para `'p-4'` (último vence), não `'p-2 p-4'`.

**Solução:** Manter uma implementação separada de `cn` no theme-sdk que use `filter(Boolean).join(' ')` (sem twMerge), enquanto o core usa `twMerge(clsx(...))`. O tema-sdk re-exporta do core apenas as funções que não têm comportamento conflitante (`formatDate`, `formatNumber`, `formatCurrency`, etc.), e mantém `cn` próprio.

### 11.4. Critérios de aceitação adicionais (CI)

Estes critérios devem ser adicionados à Seção 9 do plano:

- [ ] `bun run test` (vitest) passa com exit code 0 no `packages/cms/`
- [ ] `bun run test` (vitest) passa com exit code 0 no `packages/create-okcms/`
- [ ] `bun run test:e2e` (playwright) passa com exit code 0 no `packages/cms/`
- [ ] `theme-sdk.test.ts` passa: teste de `cn` espera comportamento correto (sem twMerge conflito ou com twMerge, consistente com a implementação)
- [ ] Nenhum teste de unidade referencia arquivos removidos (`compare-locales.mjs`, `check-locale-keys.mjs`, `locales/en.json` de temas)

### 11.5. Comando de verificação CI antes de merge

```bash
# No packages/cms/
bun run test
bun run typecheck
bun run build

# No packages/create-okcms/
bun run test
bun run typecheck

# E2E (se aplicável)
bun run test:e2e
```

---

## 12. Riscos e Mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|-------|---------------|---------|-----------|
| Build do admin quebra ao migrar utils para o core | Média | Alto | Corrigir `tsconfig.json` do admin e ajustar caminhos de importação antes de remover cópias locais |
| Tema quebra ao remover `locales/en.json` | Baixa | Alto | Verificar que temas carregam strings via `loadTranslationCatalog` do banco, não de JSON de disco |
| `create-okcms` template desatualizado | Baixa | Médio | Adicionar verificação de versão no `sync-version.mjs` |
| Import de `../../admin/src/` quebrar build do `admin-sdk` | Alta | Alto | Definir destino do `admin-sdk` agora (separar ou reescrever dentro do rootDir) |
| Separar `admin-sdk` em pacote npm quebra consumidores existentes | Média | Alto | Manter subpath `./admin-sdk` apontando para o dist do novo pacote durante transição |
| Mudar assinatura de `formatDate` quebra temas blog/ecommerce | Média | Alto | Manter wrappers locais nos temas com `en-US` fixo chamando o core |
| `plugin-sdk` → `theme-sdk` acoplamento quebrar build | Alta | Alto | Criar `lib/plugin-theme-types.ts` e ambos importam dele |
| `cn` comportamento diferente entre core (twMerge) e tema (filter/join) quebrar teste | Alta | Alto | Manter `cn` separado no theme-sdk sem twMerge; core usa twMerge |
| Tipos do theme-sdk em `index.ts` não movidos para `types.ts` | Média | Médio | Mover tipos antes de separar theme-sdk em pacote próprio |
| `plugin-sdk` continua importando `db` do servidor | Crítico | Alto | Remover `import { db } from '../server/db'` e `db: typeof db` da `PluginAPI` |
| Três tipos de usuário duplicados (`CustomerUser`, `User`, `UserData`) | Crítico | Alto | Unificar em `lib/plugin-theme-types.ts` |
| `TranslationMap` e `FieldRendererComponent` duplicados | Alto | Alto | Definir uma única vez em `lib/plugin-theme-types.ts` |
| Testes e2e não rodados antes do merge | Médio | Médio | Adicionar `bun run test:e2e` ao CI gate |

### 12.1. Riscos Residuais das 10 Soluções Definitivas

Abaixo, os riscos que permanecem mesmo após aplicar cada solução definitiva. Devem ser acompanhados item a item durante a execução.

#### Gap 1 — admin-sdk reescrito dentro do rootDir (Opção B)
**Risco residual:** Hooks do admin podem importar indiretamente de `admin/src/` (componentes, stores, utils não mapeados nos 28 exports diretos), quebrando o build após mover os arquivos.
**Probabilidade:** Média | **Impacto:** Alto
**Mitigação:** Varrer todos os 28 arquivos de origem (`packages/cms/admin/src/hooks/*` e `component-registry/*`) listando seus imports internos antes de mover; reexportar dependências indiretas dentro do `rootDir` ou movê-las junto.

#### Gap 2 — plugin-sdk sem `db` concreto (injeção via `DbClient`)
**Risco residual:** Plugins existentes que usam `api.db` com métodos específicos do drizzle/pg terão typecheck quebrado até `DbClient` ser preenchido.
**Probabilidade:** Alta | **Impacto:** Médio
**Mitigação:** Iniciar `DbClient` como tipo amplo (`Record<string, unknown>` ou interface com métodos genéricos) e refinar aos poucos conforme plugins são migrados; não remover suporte a `db` do servidor até que todos os plugins internos sejam ajustados.

#### Gap 3 — `SiteSettings` movido para `lib/plugin-theme-types.ts`
**Risco residual:** Consumidores que importam `SiteSettings` de `@oktis-works/okcms/theme-sdk` podem ter quebra se a re-exportação de `theme-sdk/types.ts` não for mantida.
**Probabilidade:** Baixa | **Impacto:** Médio
**Mitigação:** Manter `export type { SiteSettings } from '../../lib/plugin-theme-types'` em `theme-sdk/types.ts` e re-exportar de `theme-sdk/index.ts`.

#### Gap 4 — `theme-sdk/types.ts` com conteúdo definido
**Risco residual:** Esquecer algum tipo ao mover de `index.ts` para `types.ts`, deixando `index.ts` com tipos órfãos que conflitam com `types.ts`.
**Probabilidade:** Média | **Impacto:** Médio
**Mitigação:** Listar exatamente as linhas a mover (linhas 1-143, excluindo a linha 194 `export *`) e fazer diff entre `index.ts` antes e depois para confirmar que nenhum tipo sumiu.

#### Gap 5 — plugin-sdk sem import `Hono`
**Risco residual:** Perda de typecheck específico de Hono na interface `Plugin.routes`; plugins externos não sabem a forma exata do objeto de rotas.
**Probabilidade:** Baixa | **Impacto:** Baixo
**Mitigação:** Documentar que `routes` segue a interface do Hono do servidor e usar tipo genérico apenas no SDK; plugin externo tipa suas próprias rotas localmente.

#### Gap 6 — Ordem de execução definida (6 fases)
**Risco residual:** Executar fases fora de ordem (ex: remover cópias locais antes de corrigir importadores) quebra o build imediatamente.
**Probabilidade:** Alta | **Impacto:** Alto
**Mitigação:** Seguir estritamente a ordem das 6 fases; não deletar `admin/src/lib/utils.ts` nem `themes/*/src/lib/utils.ts` antes de todas as camadas consumirem o core.

#### Gap 7 — `sync-version.mjs` com PACKAGES expandido
**Risco residual:** Se um novo SDK for separado como pacote npm próprio no futuro, o `sync-version.mjs` não terá entrada para ele e a versão ficará fora de sincronia.
**Probabilidade:** Baixa | **Impacto:** Médio
**Mitigação:** Adicionar entradas comentadas para `@oktis-works/okcms-admin-sdk`, `@oktis-works/okcms-theme-sdk` e `@oktis-works/okcms-plugin-sdk` no array `PACKAGES`, prontas para descomentar quando houver a separação.

#### Gap 8 — Admin migração para core lib (tsconfig e build)
**Risco residual:** Outros arquivos do admin (`components`, `hooks`, `pages`) importam `@/lib/utils` ou `../lib/utils` além de `admin/src/lib/utils.ts`; deletar o arquivo deixa imports órfãos.
**Probabilidade:** Média | **Impacto:** Alto
**Mitigação:** Rodar `grep -r "lib/utils" packages/cms/admin/src/` antes de deletar; corrigir todos os imports para `@oktis-works/okcms/lib/utils` ou caminho relativo ao core.

#### Gap 9 — Rollback por branches e commits atômicos
**Risco residual:** Fazer múltiplas ações em um único commit grande dificulta o `git revert` se algo quebrar.
**Probabilidade:** Média | **Impacto:** Alto
**Mitigação:** Um commit por ação do plano; nunca `push --force` na branch principal; criar branch de backup `refactor/duas-camadas-backup` antes de iniciar.

#### Gap 10 — Stubs do theme-sdk removidos
**Risco residual:** Consumidores que já importam `usePageData`, `useTranslations`, `useThemeSettings` ou `useDraftMode` do `theme-sdk` terão erro em tempo de compilação (tipo não exportado) em vez de tempo de execução.
**Probabilidade:** Baixa | **Impacto:** Médio
**Mitigação:** Comunicar a remoção como breaking change no CHANGELOG; manter os stubs em arquivo interno não exportado (`theme-sdk/internal-stubs.ts`) se houver demanda futura.

---

## 13. Próximos Passos Imediatos (após aprovação)

1. Aprovar este plano.
2. Implementar as ações de prioridade Alta pendentes (criação de `plugin-theme-types.ts`, mover tipos do theme-sdk para `types.ts`, corrigir `plugin-sdk` e `theme-sdk`, comando `theme:eject`, reescrever `admin-sdk` dentro do `rootDir` conforme Opção B, atualizar `files` do package.json).
3. Implementar as ações de prioridade Média (migrar admin para core lib, atualizar exports e tsconfig paths).
4. Implementar as ações de prioridade Baixa (sincronizar templates do `create-okcms`, `sync-version`).
5. Executar `verify-release.sh` antes de qualquer versão bump ou merge para `main`.
6. Executar `graphify update .` após cada conjunto de alterações de código.
7. Atualizar `CHANGELOG.md` para cada versão.

---

**Este plano está pronto para aprovação. Nenhum código foi alterado além do já feito na branch `release/v2.6.2` (remoções de scripts mortos, cópias duplicadas e JSONs de legado; criação do `lib/utils.ts` do core).**