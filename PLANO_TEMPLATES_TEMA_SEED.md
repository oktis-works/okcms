# Plano de Implementação: Temas Específicos e Seeds por Template

**Data:** 2026-12-17  
**Branch:** `release/v2.5.0`  
**Status:** Planejado (aguardando instruções para execução)

---

## Contexto

Os templates do `create-okcms` (`default`, `blog`, `ecommerce`, `minimal`) são atualmente "fakes": compartilham a mesma documentação genérica e a mesma infraestrutura do `base`, sem temas específicos nem seeds específicas. Este plano define a implementação completa para que cada template tenha seu próprio tema visual e seus dados de seed iniciais, respeitando as resalvas do usuário.

---

## Respostas e Resalvas do Usuário

### Respostas diretas

| Item | Resposta do usuário |
|------|---------------------|
| Tema minimal | **Sem tema mesmo** — apenas API + Admin, sem tema público |
| Seeds ecommerce | **Produtos de exemplo** (com preços, estoque, categorias) |
| Tema blog | **Sim** — tema editorial completo |
| Tema ecommerce | **Carrinho de compras no frontend SSR** (não apenas catálogo + API externa) |
| Compatibilidade | **Responsabilidades separadas** — cada tema independente, nada compartilhado |
| Alteração no Core | **Não alterar o core do CMS** — usar apenas recursos já disponíveis |

### Restrição de Core (IMPORTANTE)

O **core do CMS não deve ser alterado** para atender esses templates. A implementação deve ser feita exclusivamente usando os recursos que o CMS já disponibiliza:

- Se um recurso necessário **não estiver disponível no CMS**, não implementar via:
  - API externa
  - Plugin customizado
  - Modificação no core
- Nesse caso, deixar **estático no tema mesmo, somente como visual** (mock/UI sem funcionalidade real de backend)

Isso se aplica especialmente ao carrinho de compras do ecommerce: se o CMS não tiver endpoints de carrinho/checkout, o carrinho deve ser implementado apenas como interface visual (HTML/CSS/React) no tema, sem lógica de backend real.

---

### Resalvas visuais

| Template | Exigência visual |
|----------|------------------|
| **default** | Cara de site institucional |
| **blog** | Realmente parecer um blog editorial |
| **ecommerce** | Realmente parecer um ecommerce (vitrine de produtos, carrinho, checkout) |
| **minimal** | Sem tema público (apenas API + Admin) |

### Resalvas de conteúdo e dados

| Item | Exigência do usuário |
|------|---------------------|
| Idioma do seed | **Todo conteúdo em inglês** |
| Home pages | Blog e ecommerce precisam de **páginas home específicas**, com dados do seed para essa página completa (igual existe home específica para default) |
| Seed default | **Ainda não existe** — precisa ser criada com dados de site institucional em inglês |

---

## Escopo de Implementação

### Restrição de Implementação (aplica-se a todo o plano)

O **core do CMS permanece inalterado**. Toda a implementação dos temas e seeds usa exclusivamente:
- Recursos já existentes no CMS (Field Groups, DynamicFields, page.fields, registerFieldRenderer, etc.)
- Código estático dentro dos próprios temas (React, Tailwind, componentes locais)

Nunca modificar o core, nunca criar plugins para atender templates, nunca depender de API externa. Funcionalidades não disponíveis no CMS ficam apenas como UI estática (visual) no tema.

---

### 1. Temas por template

Criar pastas de tema específicas em `packages/cms/src/scripts/templates/`:

| Template | Pasta do tema | Conteúdo do tema público |
|----------|--------------|--------------------------|
| `default` | `theme-default/` | Site institucional completo: Home institucional, Post, Page, Archive, Search, 404 |
| `blog` | `theme-blog/` | Blog editorial completo: Home de blog editorial, Post, Artigo, Categoria, Tag, Arquivo, Busca, 404 |
| `ecommerce` | `theme-ecommerce/` | Ecommerce completo: Home de vitrine, Produto, Categoria, Carrinho (SSR), Checkout (SSR), Busca, 404 |
| `minimal` | `theme-minimal/` | **Sem tema público** — apenas arquivos de configuração (theme.json, package.json, etc.) |

**Responsabilidades separadas:** Cada tema é totalmente independente. Não há componentes compartilhados entre temas (Header, Footer, Layout, etc. são implementados individualmente em cada tema).

### 2. Seeds por template

Modificar `packages/cms/src/scripts/seed.ts` para aceitar parâmetro `--template`:

| Template | Conteúdo do seed (em inglês) |
|----------|------------------------------|
| `default` | Site institucional: páginas institucionais (Sobre, Contato, Serviços), posts genéricos, categorias, tags |
| `blog` | Blog editorial: posts de blog, categorias editoriais, séries de artigos, autores, home de blog com posts em destaque |
| `ecommerce` | Ecommerce: produtos de exemplo (com preços, estoque, categorias), pedidos de exemplo, clientes, home de vitrine com produtos em destaque |
| `minimal` | Dados mínimos: apenas o necessário para o Admin funcionar (usuários, roles básicos) |

### 3. Home pages específicas

| Template | Home page |
|----------|-----------|
| `default` | Home institucional (criar dados de seed para isso) |
| `blog` | Home de blog editorial (dados de seed: posts em destaque, categorias, séries) |
| `ecommerce` | Home de vitrine (dados de seed: produtos em destaque, categorias, promoções) |
| `minimal` | Sem home pública |

### 4. Integração no `create-okcms`

Modificar `packages/create-okcms/src/templates/index.ts` e o fluxo de criação de projeto:

- Mapear `template` → `theme` correspondente
- Após criar o projeto, rodar `okcms create:theme <theme-name>` com o tema certo
- Aplicar seed com `--template` para dados iniciais corretos

### 5. Documentação

Atualizar `PLUGIN.md`, `THEME.md`, `README.md` de cada template com informações específicas sobre:
- O tema visual desse template
- Os dados de seed incluídos
- Como usar o carrinho (ecommerce)
- Como publicar artigos (blog)

---

## Ordem de Execução Sugerida

1. Criar estrutura de pastas dos 4 temas (`theme-default`, `theme-blog`, `theme-ecommerce`, `theme-minimal`)
2. Implementar tema `default` (site institucional) + seu seed
3. Implementar tema `blog` (editorial) + seu seed com home específica
4. Implementar tema `ecommerce` (vitrine + carrinho SSR) + seu seed com home específica
5. Criar tema `minimal` (sem tema público)
6. Modificar `seed.ts` para aceitar `--template`
7. Modificar `create-okcms` para mapear template → tema e aplicar seed correto
8. Atualizar documentação de todos os templates
9. Executar `graphify update .`, typecheck, testes, build

---

## Critérios de Aceitação

- [ ] Cada template tem seu próprio tema visual específico (não compartilhado)
- [ ] Tema minimal não cria tema público
- [ ] Seeds contêm conteúdo em inglês
- [ ] Seed default inclui dados de site institucional
- [ ] Seed blog inclui home de blog editorial com posts em destaque
- [ ] Seed ecommerce inclui home de vitrine com produtos e carrinho SSR
- [ ] Carrinho de compras funciona no frontend SSR do ecommerce
- [ ] Todos os temas são independentes (sem componentes compartilhados)
- [ ] `create-okcms` aplica o tema e seed corretos baseado no template escolhido

---

**Próximo passo:** Aguardar instruções do usuário para começar a implementação da Fase 1 (estrutura de pastas dos temas).
