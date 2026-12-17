# Plano de Implementação — Correção de Gaps OkCMS 2.5.0

**Status:** Pendente aprovação do usuário  
**Versão alvo:** 2.5.0 (atual)  
**Escopo:** Apenas gaps verdadeiros validados diretamente no código. Nada será alterado até aprovação.

---

## 1. Contexto e Filosofia do Projeto (confirmada pelo código)

Antes dos gaps, registro o que o código realmente estabelece como arquitetura do OkCMS:

| Princípio | Onde está no código | Significado |
|-----------|---------------------|-------------|
| **Themes first-source** | `packages/cms/src/server/theme-runtime.ts` (linhas 19-30) e `packages/cms/src/server/modules/static.ts` (linhas 41-42) | A fonte da verdade do tema é `themes/<theme>/src/entry-server.tsx`. O `dist` é fallback de produção. |
| **Customer auth via plugins** | `packages/cms/src/server/modules/public-routes.ts` | `registerPublicRoute` expõe mecanismo para plugins registrarem rotas públicas (`/customer/login`, etc.) sem backend separado. `customerAuthMiddleware` é opcional — o próprio comentário diz: *"Customer-auth plugins can use it or their own middleware."* |
| **SSR entrega PageData ao tema** | `packages/cms/src/server/modules/ssr.ts` e `packages/cms/src/server/page-data.ts` | `buildPageData()` monta `PageData` (incluindo `customer`) e passa para `renderTheme()`. O tema recebe `pageData.customer` diretamente. |
| **Plugin system carrega do disco** | `packages/cms/src/server/plugins/loader.ts` | Plugins são carregados de `plugins/<slug>/server/index.ts` via `loadActivePlugins()`. |
| **CLI já completo** | `packages/cms/src/cli/index.ts` | Todos os 17 comandos estão registrados e todos os scripts existem em `packages/cms/src/scripts/`. Não é gap. |
| **Field types core existe** | `packages/cms/src/server/utils/field-type-merger.ts` integrado em `page-data.ts` (linha 201) | Schema, CRUD (17 endpoints), location rules AND/OR, validação `validateFieldValue` — tudo existe e tem testes. |

---

## 2. Gaps Verdadeiros Validados (apenas o que falta)

Após confronto direto com o código-fonte, estes são os únicos gaps reais na versão 2.5.0:

| # | Gap | Severidade |
|---|-----|------------|
| 1 | `customerAuthMiddleware` força tabelas admin e roda consulta desnecessária no banco quando nenhum plugin de customer auth está ativo | Alta |
| 2 | Não existem tabelas de customer (`customer_users`, `customer_sessions`, `customer_password_reset_tokens`) no schema | Alta |
| 3 | Não existe plugin de customer auth de referência para servir de modelo para devs (e-commerce, área de membro) | Média |
| 4 | Temas duplicados em 3 locais (`cms/themes/default/`, `create-okcms/themes/default/`, `cms/src/scripts/templates/theme/src/`), violando first-source | Média |
| 5 | Zero testes E2E (Playwright configurado, mas sem specs) | Média |
| 6 | Admin SDK incompleto (faltam hooks e componentes para plugins/temas) | Baixa |
| 7 | Componentes admin individuais de field types ausentes (`RichTextField`, `RepeaterField`, `FlexibleContentField`, etc.) | Média |
| 8 | Colaboração (Yjs) apenas em memória (`Map`), não escala em multi-instância | Média |

---

## 3. Adendos e Decisões do Usuário

Estas são as decisões tomadas sobre cada gap. O plano abaixo as segue rigorosamente.

### Gap 1 — Customer Auth Middleware

**Decisão:**
- `customerAuthMiddleware` deve ser um **"no-op seguro"** quando não há customer configurado: retornar `c.set('customer', null)` **sem consultar o banco**.
- Não montá-lo globalmente por padrão no `server/index.ts`. Montá-lo apenas quando plugins declararem necessidade via `registerPublicRoute({ middlewares: [customerAuthMiddleware] })`.
- Plugins que queiram customer auth próprio registram seu middleware em suas próprias rotas públicas e preenchem `c.get('customer')` conforme suas próprias tabelas.
- Manter o middleware existente (não remover), apenas torná-lo não-intrusivo quando não há customer auth ativo.

### Gap 2 — Tabelas de Customer

**Decisão:**
- Adicionar ao schema do CMS as tabelas base de customer: `customer_users`, `customer_sessions`, `customer_password_reset_tokens`.
- Usar o `session_type = 'customer'` que já existe no enum `sessionTypeEnum`.
- Índices apropriados e relacionamento com as tabelas de customer.
- Isso dá um contrato comum para qualquer plugin de customer auth, sem forçar que cada plugin reimplente tabelas do zero.

### Gap 3 — Plugin de Customer Auth de Referência

**Decisão:**
- Criar plugin de customer auth de referência (ex: `@okcms/plugin-customer-auth`).
- **Não** documentar detalhadamente no `PLUGIN.md` (o usuário não quer documentação detalhada no PLUGIN.md baixado pelo usuário para este plugin específico).
- O plugin deve demonstrar: registro das 6 rotas públicas, uso das tabelas de customer, middleware próprio (não tabelas admin), integração com `PageData.customer`.

### Gap 4 — Themes First-Source

**Decisão:**
- O tema first-source não é apenas o `default`; existem outros temas (`blog`, `ecommerce`, `minimal`) e seeds que precisam estar da forma correta para o usuário poder escolher com o comando `bun create-app` (ou `create-okcms`).
- Single source of truth: `packages/cms/themes/<tema>/` é a cópia canônica de cada tema.
- O `create-okcms` deve copiar os temas de `packages/cms/themes/` durante o scaffold, não manter cópias próprias.
- Remover ou apontar `packages/cms/src/scripts/templates/theme/src/` para a fonte canônica.
- Garantir que o usuário possa escolher o tema via CLI e o scaffold traga o tema correto.

### Gap 5 — Testes E2E

**Decisão:**
- Prosseguir com todas as soluções sugeridas, completas.
- Testes E2E com Playwright cobrindo: fluxo de customer auth, fluxo de tema, fluxo de plugin, fluxo de conteúdo.
- Executar em CI a cada PR.

### Gap 6 — Admin SDK

**Decisão:**
- Prosseguir com todas as soluções sugeridas, completas.
- **Adendo:** Pode mudar a convenção de exports relativos (`../../admin/src/hooks/...`) para algo mais organizado, desde que os path aliases do `tsconfig.json` sejam ajustados para aceitar o novo padrão de imports.

### Gap 7 — Field Types Admin Components

**Decisão:**
- Criar **todos** os componentes faltantes, completos e sem falta.
- Componentes: `TextField`, `RichTextField` (TipTap), `ImageField`, `GalleryField`, `RelationshipField`, `RepeaterField`, `FlexibleContentField`, `GroupField`, `SelectField`, `DatePickerField`, `ColorPickerField`, `CodeField`, `GoogleMapField`, `LinkField`.
- `FieldRenderer.tsx` (dispatcher por tipo).
- `ConditionalLogic.tsx` (HOC/hook para show/hide).
- `index.ts` (registry de componentes).
- Integrar no `FieldGroupEditor.tsx` e `ContentEditPage.tsx`.

### Gap 8 — Colaboração (Yjs) com Redis

**Decisão:**
- Prosseguir com a implementação completa sugerida.
- Substituir `Map`s em memória por adapter Redis-backed (`y-redis` ou custom).
- Manter API pública inalterada (`getOrCreateDoc`, `persistDoc`, `startAutoPersist`, `createCollaborationWebSocketHandler`).
- Adicionar cleanup TTL para docs órfãos.
- Manter `docStore` local como cache de leitura, sincronizar writes via Redis.

---

## 4. Plano de Implementação por Fase

A ordem abaixo respeita dependências entre gaps. Cada fase tem critérios de aceite claros.

### Fase 1 — Infraestrutura de Customer Auth (Gaps 1, 2, 3)
**Objetivo:** Tornar customer auth extensível por plugins, sem forçar tabelas admin quando não há customer configurado.

### Fase 2 — Themes First-Source (Gap 4)
**Objetivo:** Garantir que todos os temas (default, blog, ecommerce, minimal) tenham single source of truth em `packages/cms/themes/` e o scaffold do `create-okcms` copie de lá.

### Fase 3 — Testes E2E (Gap 5)
**Objetivo:** Validar fluxos completos do ponto de vista do usuário final com Playwright.

### Fase 4 — Admin SDK Completo (Gap 6)
**Objetivo:** Fornecer hooks e componentes para plugins e temas interagirem com o CMS.

### Fase 5 — Field Types Admin Components (Gap 7)
**Objetivo:** Completar o editor admin com componentes de renderer para todos os field types.

### Fase 6 — Colaboração com Redis (Gap 8)
**Objetivo:** Escalar a colaboração Yjs em múltiplas instâncias.

---

## 5. Detalhamento de Tarefas

### Fase 1 — Infraestrutura de Customer Auth

#### Tarefa 1.1 — Tornar `customerAuthMiddleware` no-op seguro
**Arquivos a modificar:**
- `packages/cms/src/server/modules/public-routes.ts`

**O que fazer:**
- No início de `customerAuthMiddleware`, verificar se há configuração de customer auth ativa (ex: tabela `customer_users` existe ou flag de feature). Se não houver, fazer `c.set('customer', null)` e `return next()` **sem consultar o banco**.
- Remover a montagem global `app.use('*', customerAuthMiddleware)` de `packages/cms/src/server/index.ts` (linha 162) — ou mantê-la apenas como fallback seguro que não consulta banco quando não há customer.

**Critério de aceite:**
- Quando nenhuma rota pública de customer está registrada, o middleware não faz queries ao banco `users`/`sessions`.
- `c.get('customer')` é `null` por padrão.
- Comportamento existente para quem já usa o middleware é preservado.

#### Tarefa 1.2 — Adicionar tabelas de customer ao schema
**Arquivos a criar/modificar:**
- `packages/cms/src/server/db/schema.ts` (adicionar tabelas)
- Nova migration em `packages/cms/drizzle/` (ex: `0010_customer_auth.sql`)

**O que fazer:**
- Criar tabela `customer_users`: `id`, `email` (único), `password_hash`, `name`, `avatar_url`, `locale`, `timezone`, `status` (`ACTIVE`/`INACTIVE`), `created_at`, `updated_at`.
- Criar tabela `customer_sessions`: `id`, `user_id` (FK para `customer_users`), `token` (único), `type` (usar enum `session_type` com valor `'customer'`), `expires_at`, `created_at`.
- Criar tabela `customer_password_reset_tokens`: `id`, `user_id` (FK), `token` (único), `expires_at`, `used_at`, `created_at`.
- Índices em `email`, `token`, `user_id`, `expires_at`.

**Critério de aceite:**
- Migration roda sem erros (`bun run migrate` ou `drizzle-kit migrate`).
- Tabelas aparecem no schema TypeScript gerado.
- `session_type` enum já inclui `'customer'` (confirmado no código atual).

#### Tarefa 1.3 — Criar plugin de customer auth de referência
**Arquivos a criar:**
- `packages/plugins/customer-auth/plugin.json` (manifesto)
- `packages/plugins/customer-auth/server/index.ts` (entry point do plugin)
- `packages/plugins/customer-auth/server/routes.ts` (6 rotas públicas: login, register, refresh, logout, forgot-password, reset-password)
- `packages/plugins/customer-auth/server/middleware.ts` (middleware próprio de customer auth, usando tabelas de customer)

**O que fazer:**
- Registrar as 6 rotas via `registerPublicRoute` com `middlewares` próprios.
- Implementar hash de senha (bcrypt/argon2 já são dependências).
- Gerar tokens de acesso e refresh (jose já é dependência).
- Preencher `c.set('customer')` com `CustomerUser` das tabelas de customer.
- Integração com `PageData.customer` já existe no `page-data.ts` e `theme-sdk.ts`.

**Critério de aceite:**
- Plugin carrega via `loadActivePlugins()`.
- Rotas `/customer/login`, `/customer/register`, etc. respondem quando plugin está ativo.
- `pageData.customer` fica preenchido no tema após login.

---

### Fase 2 — Themes First-Source

#### Tarefa 2.1 — Definir single source of truth por tema
**Arquivos envolvidos:**
- `packages/cms/themes/default/` (canônico)
- `packages/cms/themes/blog/`
- `packages/cms/themes/ecommerce/`
- `packages/cms/themes/minimal/`
- `packages/create-okcms/themes/default/` (a ser removido ou apontado)
- `packages/cms/src/scripts/templates/theme/src/` (a ser revisado)

**O que fazer:**
- Confirmar que cada tema em `packages/cms/themes/` tem: `theme.json`, `src/entry-server.tsx`, `src/entry-client.tsx`, `src/App.tsx`, componentes, `vite.config.ts`, `postcss.config.js`, `tailwind.config.js`, `locales/`.
- O `create-okcms` deve copiar o tema escolhido de `packages/cms/themes/<tema>/` para o novo projeto durante o scaffold (`init.ts`).
- Remover cópias duplicadas em `packages/create-okcms/themes/default/` ou substituir por script de cópia da fonte canônica.
- Revisar `packages/cms/src/scripts/templates/theme/src/` — se não for usado ativamente, remover ou apontar para `packages/cms/themes/default/`.

**Critério de aceite:**
- `bun create-app` (ou `create-okcms init`) permite escolher tema entre default, blog, ecommerce, minimal.
- O tema copiado para o novo projeto é idêntico à fonte em `packages/cms/themes/<tema>/`.
- Não há arquivos de tema idênticos em mais de um local no repositório.

---

### Fase 3 — Testes E2E

#### Tarefa 3.1 — Configurar Playwright E2E
**Arquivos a criar:**
- `packages/cms/tests/e2e/playwright.config.ts` (ou usar config raiz existente)
- `packages/cms/tests/e2e/auth.spec.ts`
- `packages/cms/tests/e2e/content.spec.ts`
- `packages/cms/tests/e2e/media.spec.ts`
- `packages/cms/tests/e2e/customer-auth.spec.ts`
- `packages/cms/tests/e2e/theme.spec.ts`
- `packages/cms/tests/e2e/plugins.spec.ts`

**O que fazer:**
- Configurar Playwright para rodar contra o servidor de desenvolvimento (`bun run dev`).
- Teste de customer auth: acessar `/customer/login`, preencher formulário, verificar `pageData.customer` no tema.
- Teste de tema: acessar página pública, verificar SSR renderizando com tema ativo.
- Teste de plugin: instalar e ativar plugin, verificar admin bundle carregando.
- Teste de conteúdo: criar conteúdo no admin, verificar aparição na página pública via SSR.

**Critério de aceite:**
- Todos os specs E2E passam em CI.
- Cobertura de fluxos críticos: customer auth, tema SSR, plugin ativação, conteúdo público.

---

### Fase 4 — Admin SDK Completo

#### Tarefa 4.1 — Reorganizar exports do Admin SDK com path aliases
**Arquivos a modificar:**
- `packages/cms/src/admin-sdk/index.ts`
- `packages/cms/tsconfig.json` (adicionar/ajustar path aliases se necessário)

**O que fazer (conforme adendo do usuário):**
- Mudar a convenção de exports relativos (`../../admin/src/hooks/...`) para imports mais organizados usando path aliases (ex: `@okcms/admin/hooks/*`).
- Ajustar `tsconfig.json` do `cms` para reconhecer os novos aliases.
- Manter compatibilidade com tsc (não quebrar declarações emitidas).

**Novos exports a adicionar:**
- Hooks: `useContent`, `useContentList`, `useContentTypes`, `useMedia`, `useMediaUpload`, `useUsers`, `useRoles`
- Componentes: `ContentEditor`, `MediaLibrary`, `FieldRenderer`, `SettingsForm`
- Utils: `formatDate`, `cn`, `t` (useTranslation já existe)
- i18n: `useTranslation`, `useLocale` (useTranslation já existe)

**Critério de aceite:**
- `bun run typecheck` passa no `cms` e no `admin`.
- Plugins podem importar do `@okcms/okcms/admin-sdk` (ou equivalente) e usar os novos hooks/componentes.

---

### Fase 5 — Field Types Admin Components

#### Tarefa 5.1 — Criar registry e dispatcher de field types
**Arquivos a criar:**
- `packages/cms/admin/src/components/content/field-types/index.ts`
- `packages/cms/admin/src/components/content/field-types/FieldRenderer.tsx`

**O que fazer:**
- `index.ts`: exportar todos os componentes de field type.
- `FieldRenderer.tsx`: dispatcher que renderiza o componente correto baseado no `field.type`, usando `registerFieldRenderer` do theme-sdk para tipos de plugin.

#### Tarefa 5.2 — Criar componentes individuais de field type
**Arquivos a criar (todos em `packages/cms/admin/src/components/content/field-types/`):**
- `TextField.tsx`
- `RichTextField.tsx` (TipTap)
- `ImageField.tsx`
- `GalleryField.tsx`
- `RelationshipField.tsx`
- `RepeaterField.tsx`
- `FlexibleContentField.tsx`
- `GroupField.tsx`
- `SelectField.tsx`
- `DatePickerField.tsx`
- `ColorPickerField.tsx`
- `CodeField.tsx`
- `GoogleMapField.tsx`
- `LinkField.tsx`
- `ConditionalLogic.tsx` (HOC/hook para show/hide baseado em valores de outros campos)

**O que fazer:**
- Cada componente recebe props: `value`, `config`, `onChange`, `required`, `disabled`.
- `RepeaterField`: suporte a add/remove/duplicate rows, min/max rows, drag-drop reorder.
- `FlexibleContentField`: suporte a layouts, escolha de layout, subcampos próprios por layout, reordenável.
- `GroupField`: objeto único com subcampos nomeados, colapsável.
- `ConditionalLogic`: avaliar regras `==`, `!=`, `>`, `<`, `contains`, `in`, `empty` client-side.

**Critério de aceite:**
- `FieldGroupEditor.tsx` e `ContentEditPage.tsx` usam os novos componentes para renderizar o editor de conteúdo.
- Field types com `conditionalLogic` funcionam no editor (show/hide).
- Repeater, group e flexible content podem ser criados/editados no admin.

---

### Fase 6 — Colaboração com Redis

#### Tarefa 6.1 — Substituir Map em memória por adapter Redis
**Arquivos a modificar:**
- `packages/cms/src/server/collaboration/index.ts`

**O que fazer:**
- Substituir `docStore`, `awarenessStore`, `clientStore` (`Map`s em memória) por adapter Redis-backed (`y-redis` ou custom).
- Manter `docStore` local como cache de leitura (opcional, para performance).
- Sincronizar writes via Redis (pub/sub entre instâncias).
- Adicionar cleanup TTL para documentos órfãos.
- Manter assinaturas públicas inalteradas: `getOrCreateDoc`, `getAwareness`, `persistDoc`, `startAutoPersist`, `createCollaborationWebSocketHandler`, `registerCollaborationClient`, `unregisterCollaborationClient`, `getCollaborationStats`, `authorizeCollaborationAccess`.

**Critério de aceite:**
- Duas instâncias do servidor veem edições um da outra em tempo real (via Redis pub/sub).
- Reiniciar uma instância não perde documentos persistidos.
- `startAutoPersist(30000)` continua funcionando.
- Testes de colaboração existentes continuam passando.

---

## 6. Ordem de Execução e Dependências

```
Fase 1 (Customer Auth Infra)  →  Fase 2 (Themes)  →  Fase 3 (E2E)
                                          ↓
                                  Fase 4 (Admin SDK)  →  Fase 5 (Field Types UI)
                                          ↓
                                  Fase 6 (Colaboração Redis)
```

**Justificativa:**
- Fase 1 deve vir primeiro porque customer auth é a base para plugins de e-commerce e área de membro.
- Fase 2 (themes) é independente e pode rodar em paralelo, mas o scaffold depende de temas estarem corretos.
- Fase 3 (E2E) valida o que foi construído nas fases 1 e 2.
- Fase 4 (SDK) dá ferramentas para plugins.
- Fase 5 (Field Types UI) depende do core de field types (já existente) e do SDK.
- Fase 6 (Redis) é independente e pode ser feita a qualquer momento, mas é importante para produção multi-instância.

---

## 7. Código Morto a Ser Remover (substituído pelas correções)

Esta seção registra tudo que deixará de ser necessário após as correções dos gaps e deverá ser removido:

| O que será removido | Onde está | Por que será removido | Substituído por |
|---------------------|-----------|----------------------|-----------------|
| Montagem global de `customerAuthMiddleware` | `packages/cms/src/server/index.ts` linha 162 (`app.use('*', customerAuthMiddleware)`) | O middleware não deve rodar para todas as requisições quando nenhum plugin de customer auth está ativo. Viola a filosofia de extensibilidade. | `customerAuthMiddleware` continua existindo como export, mas só é usado quando um plugin declara via `registerPublicRoute({ middlewares: [customerAuthMiddleware] })` ou monta manualmente em suas rotas |
| Cópias duplicadas de temas em `create-okcms` | `packages/create-okcms/themes/default/` | Viola first-source. O `create-okcms` deve copiar de `packages/cms/themes/<tema>/` durante o scaffold, não manter cópia própria. | `packages/cms/themes/<tema>/` (single source of truth) |
| Template interno de tema duplicado | `packages/cms/src/scripts/templates/theme/src/` | Cópia adicional da fonte do tema que drift da versão canônica. | `packages/cms/themes/default/` (single source) |
| Exports relativos do Admin SDK | `packages/cms/src/admin-sdk/index.ts` (convenção `../../admin/src/hooks/...`) | Será reorganizado com path aliases (`@okcms/admin/hooks/*`) conforme adendo do usuário. | Path aliases configurados em `tsconfig.json` |
| Consulta ao banco em `customerAuthMiddleware` quando sem customer | `packages/cms/src/server/modules/public-routes.ts` linhas 60-114 | O middleware fazia queries em `users`/`sessions` (admin) mesmo sem customer auth configurado. | No-op seguro: `c.set('customer', null)` sem consultar banco quando não há customer ativo |

## 8. Critérios Gerais de Aceite (aplicáveis a toda tarefa)

- [ ] Nenhum arquivo existente é excluído sem substituição equivalente.
- [ ] `bun run build` passa sem novos erros.
- [ ] `bun run typecheck` passa em `cms`, `cms/admin` e `create-okcms`.
- [ ] Testes unitários existentes continuam passando (20 arquivos `.test.ts`).
- [ ] Nenhuma regressão em rotas API existentes.
- [ ] Comentários em inglês no código (conforme AGENTS.md).
- [ ] User-facing strings em inglês ou via `t()` keys (conforme AGENTS.md).

---

## 8. Checklist de Aprovação

O usuário deve revisar e marcar antes de qualquer alteração no código:

- [ ] Fase 1 — Customer Auth Infra (tarefas 1.1, 1.2, 1.3) está correta?
- [ ] Fase 2 — Themes First-Source (tarefa 2.1) está correta?
- [ ] Fase 3 — Testes E2E (tarefa 3.1) está correta?
- [ ] Fase 4 — Admin SDK (tarefa 4.1) com mudança de path aliases está correta?
- [ ] Fase 5 — Field Types Admin Components (tarefas 5.1, 5.2) está completa?
- [ ] Fase 6 — Colaboração Redis (tarefa 6.1) está correta?
- [ ] Gap 3 (plugin de referência) sem documentação detalhada em PLUGIN.md está aprovado?
- [ ] Ordem de execução das fases está aprovada?

---

**Próximo passo:** Após aprovação deste plano, as tarefas podem ser executadas fase por fase. Nenhum código foi alterado até o momento.