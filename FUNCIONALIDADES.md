# Funcionalidades — Proposta CMS

Este documento lista todas as funcionalidades e regras de negócio extraídas do projeto anterior, adaptadas para a nova proposta **sem multi-tenant**.

---

## 1. Autenticação e Sessão

*Diagrama:* [`diagramas/autenticacao.mmd`](diagramas/autenticacao.mmd)

- Login com e-mail e senha
- Logout
- Refresh automático de access token (via cookie `refresh_token`)
- CSRF protection em mutações (POST/PUT/DELETE)
- Rate limit no endpoint de login (por IP e por e-mail)
- Sessão via cookie HttpOnly (`access_token`, `refresh_token`, `session_expires_at`, `csrf_token`)
- Proteção de rotas da API: apenas autenticados acessam `/api/v1/*` (exceto rotas públicas)
- Redirecionamento automático para `/admin/login` quando sessão expira ou é inválida

**Regras de negócio:**
- Um usuário não pode estar logado em mais de uma sessão ativa? (opcional, não definido)
- Após logout, cookies são limpos no backend
- Refresh proativo: renova o token antes de expirar (15 min de vida, renova faltando 5 min)
- Cross-tab lock: apenas uma aba renova o token por vez (evita tempestade de requisições)

---

## 1.5. Autenticação de Cliente (Cliente Público)

*Diagrama:* [`diagramas/autenticacao.mmd`](diagramas/autenticacao.mmd)

O CMS suporta autenticação de clientes no site público via plugins. Um plugin de autenticação de cliente pode registrar rotas públicas (fora do prefixo `/api/v1` com auth do admin) usando `registerPublicRoute` no plugin SDK:

- **Login do cliente**: `POST /customer/login` — valida credenciais e gera token de sessão tipo `customer`
- **Registro de cliente**: `POST /customer/register` — cria novo usuário com status `ACTIVE`
- **Refresh de token**: `POST /customer/refresh` — renova o access token
- **Logout do cliente**: `POST /customer/logout` — limpa sessão e cookies
- **Esqueci a senha**: `POST /customer/forgot-password` — gera token de reset e envia email
- **Reset de senha**: `POST /customer/reset-password` — valida token e atualiza senha

### Cliente no Tema (SSR)

O cliente autenticado fica disponível no `PageData` e `ThemePageData` como `customer`:

```typescript
interface CustomerUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  locale: string;
  timezone: string;
  roles: string[];
  permissions: string[];
}
```

No tema, o cliente é acessível via `pageData.customer`:

```tsx
export function Post({ page, customer, blocks, locale, isRTL }: ThemePageData) {
  if (!customer) {
    return <div>Faça login para acessar este conteúdo</div>;
  }
  return (
    <article>
      <h1>{page.title}</h1>
      <p>Bem-vindo, {customer.name}</p>
    </article>
  );
}
```

O `customerAuthMiddleware` popula `c.get('customer')` automaticamente a partir do cookie de sessão. Plugins podem usar esse middleware ou seu próprio.

### Regras de negócio
- A autenticação de cliente é **independente** da autenticação do admin (`/admin`)
- Um cliente autenticado **não tem acesso** ao admin (`/admin`)
- O cookie de sessão é compartilhado (mesmo nome), mas o tipo de sessão (`customer` vs `refresh`) diferencia os contextos
- O plugin armazena dados do cliente em tabelas próprias via Drizzle ORM
- O CMS apenas fornece a infraestrutura de autenticação; a lógica de negócio (e-commerce, marketplace, área de membro, etc.) é inteira do plugin

---

## 2. Usuários, Papéis e Permissões

- CRUD de usuários (criar, listar, editar, excluir, alterar senha)
- Ativação/desativação de usuário (status ACTIVE/INACTIVE)
- Papéis (roles) com nome, slug e permissões
- Atribuição e remoção de papéis a usuários
- Lista de papéis disponíveis no sistema
- Perfil do usuário logado (nome, e-mail, avatar, last_login_at)

**Regras de negócio:**
- Usuário inativo não pode fazer login
- E-mail deve ser único no sistema
- Apenas usuários com permissão podem gerenciar outros usuários

---

## 3. Conteúdo (Posts, Pages e Custom Post Types)

*Diagrama:* [`diagramas/conteudo.mmd`](diagramas/conteudo.mmd)

- Criação de Content Types (tipos de conteúdo personalizados)
- CRUD de conteúdo (criar, listar, editar, excluir, visualizar)
- Status do conteúdo: DRAFT, PUBLISHED, TRASHED
- Publicação e despublicação (toggle publish/unpublish)
- Conteúdo singleton (ex.: página de configurações única)
- Conteúdo hierárquico (pai/filho)
- SEO: título SEO, descrição SEO, imagem destacada
- Autor do conteúdo
- Slug automático a partir do título
- Ordenação por created_at/updated_at
- Admin: um menu no sidebar por content type, com listagem, novo item, taxonomias vinculadas e configurações do tipo

**Regras de negócio:**
- Slug deve ser único dentro do content type
- Conteúdo em DRAFT não é visível publicamente
- A publicação grava `published_at` automaticamente
- Soft delete: conteúdo vai para lixeira (TRASHED) antes de exclusão definitiva
- Exclusão definitiva só a partir da lixeira (TRASHED) e remove dependências (mídia vinculada, revisões)

---

## 4. Mídia

*Diagrama:* [`diagramas/midia.mmd`](diagramas/midia.mmd)

- Upload de arquivos (imagem, vídeo, documento, etc.)
- Lista de mídia com paginação, busca e filtro por tipo MIME
- Edição de metadados da mídia (título, alt, caption, descrição)
- Substituição do arquivo da mídia
- Exclusão de mídia
- **Storage Drivers configuráveis via Admin** (Local, S3, R2, MinIO, Wasabi, DigitalOcean Spaces, etc.)
- Cálculo de bytes usados (armazenamento)

**Regras de negócio:**
- Nome do arquivo é sanitizado para evitar travessia de diretório
- Mídia excluída remove o arquivo do storage ativo
- Driver padrão configurável via Admin (padrão: Local)
- Migração de arquivos entre drivers suportada via job

---

### 4.1 Storage Drivers (Configuráveis via Admin)

#### Drivers Suportados

| Driver | Descrição | Configuração Obrigatória |
|--------|-----------|--------------------------|
| **Local** | Disco local do servidor | `path` (caminho absoluto) |
| **S3 (AWS)** | Amazon S3 | `endpoint`, `region`, `bucket`, `access_key`, `secret_key` |
| **R2 (Cloudflare)** | Cloudflare R2 | `endpoint`, `bucket`, `access_key`, `secret_key` |
| **MinIO** | MinIO self-hosted | `endpoint`, `bucket`, `access_key`, `secret_key` |
| **DigitalOcean Spaces** | DO Spaces | `endpoint`, `region`, `bucket`, `access_key`, `secret_key` |
| **Wasabi** | Wasabi Hot Cloud Storage | `endpoint`, `region`, `bucket`, `access_key`, `secret_key` |
| **Backblaze B2** | Backblaze B2 | `endpoint`, `key_id`, `application_key`, `bucket` |
| **Google Cloud Storage** | GCS | `project_id`, `bucket`, `credentials_json` |
| **Azure Blob Storage** | Azure Blob | `account_name`, `account_key`, `container` |

#### Configuração via Admin (Settings → Mídia)

```json
// settings.media.storage
{
  "driver": "s3",                    // Driver ativo
  "drivers": {
    "local": {
      "path": "/var/www/storage",
      "url": "/storage"
    },
    "s3": {
      "endpoint": "https://s3.amazonaws.com",
      "region": "us-east-1",
      "bucket": "meu-bucket",
      "access_key_id": "AKIA...",
      "secret_access_key": "SECRET",
      "url": "https://meu-bucket.s3.amazonaws.com"
    },
    "r2": {
      "endpoint": "https://<account_id>.r2.cloudflarestorage.com",
      "bucket": "meu-bucket",
      "access_key_id": "R2_KEY",
      "secret_access_key": "SECRET",
      "url": "https://pub-xxx.r2.dev"
    }
  },
  "default": "s3",                   // Driver padrão para novos uploads
  "fallback": ["s3", "local"],       // Fallback em caso de falha
  "public_url_base": "https://cdn.meusite.com"  // CDN opcional
}
```

#### Configuração via .env (Override de Produção)

```bash
# .env
MEDIA_DRIVER=s3
S3_ENDPOINT=https://s3.amazonaws.com
S3_REGION=us-east-1
S3_BUCKET=meu-bucket
S3_ACCESS_KEY_ID=AKIA...
S3_SECRET_ACCESS_KEY=...
S3_URL=https://meu-bucket.s3.amazonaws.com

# R2 (Cloudflare)
R2_ENDPOINT=https://<account_id>.r2.cloudflarestorage.com
R2_BUCKET=meu-bucket
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_URL=https://pub-xxx.r2.dev
```

#### Migração Entre Drivers (Job)

```typescript
// jobs/media-migration.ts
export const jobs = {
  'media.migrate': {
    schedule: null, // manual only
    handler: async (payload: { 
      from: string; 
      to: string; 
      batchSize?: number;
      dryRun?: boolean;
    }): Promise<void> => {
      await mediaMigrationService.migrate({
        from: payload.from,
        to: payload.to,
        batchSize: payload.batchSize || 100,
        dryRun: payload.dryRun || false,
      });
    },
  },
}
```

#### Interface Admin (Settings → Mídia)

```
Settings → Mídia
├── Driver Ativo: [select: local | s3 | r2 | minio | ...]
├── Drivers Configurados:
│   ├── Local: [path, url]
│   ├── S3: [endpoint, region, bucket, keys, url]
│   ├── R2: [endpoint, bucket, keys, url]
│   └── ...
├── Driver Padrão: [select]
├── Fallback Drivers: [multi-select]
├── CDN Base URL: [input]
└── [Botão] Testar Conexão | [Botão] Migrar Arquivos
```

---

### 4.2 Upload Service (Abstração Unificada)

```typescript
// server/services/media.ts
interface StorageDriver {
  put(key: string, body: Readable, options: PutOptions): Promise<PutResult>;
  get(key: string): Promise<Readable>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  url(key: string, options?: UrlOptions): string;
  list(prefix: string): AsyncIterable<FileInfo>;
}

class MediaService {
  private drivers: Map<string, StorageDriver> = new Map();
  private defaultDriver: string;
  private fallbackOrder: string[];

  async put(file: UploadFile, options?: UploadOptions): Promise<Media> {
    const driver = this.getDriver(options?.driver || this.defaultDriver);
    
    const key = this.generateKey(file);
    const result = await driver.put(key, file.stream, {
      contentType: file.mimeType,
      metadata: file.metadata,
    });

    // Fallback chain
    if (!result.success && this.fallbackOrder.length) {
      for (const fallback of this.fallbackOrder) {
        const fallbackDriver = this.drivers.get(fallback);
        const result = await fallbackDriver.put(key, file.stream, options);
        if (result.success) break;
      }
    }

    // Salva metadados no banco
    return this.saveMediaRecord({ key, driver: result.driver, ... });
  }
}
```

---

## 5. Taxonomias (Categorias e Tags)

- Criação de taxonomias (categoria, tag, custom)
- Taxonomias hierárquicas ou não hierárquicas
- Anexar taxonomia a um ou mais content types
- CRUD de termos da taxonomia
- Listagem de termos com paginação
- Slug automático a partir do nome

**Regras de negócio:**
- Slug do termo único dentro da taxonomia
- Taxonomia pode ser compartilhada entre vários content types
- Admin: `/admin/taxonomies` cadastra apenas tipos de taxonomia; os termos são editados no menu do content type, em `/admin/content/type/:typeSlug/taxonomy/:taxonomySlug`

---

## 6. Menus

- Criação de menus (nome, slug, localização)
- Itens de menu: custom, home, page, post, content, archive, taxonomy
- Ordenação de itens
- Menu pode ter itens filhos (submenu)
- Associação de menu a localização do tema

**Regras de negócio:**
- Slug do menu único
- Item de menu pode apontar para conteúdo interno ou URL externa

---

## 7. Comentários

*Diagrama:* [`diagramas/comentarios.mmd`](diagramas/comentarios.mmd)

- Listagem de comentários com paginação, busca, filtro por status
- Status do comentário: PENDING, APPROVED, SPAM, TRASHED
- Aprovação/reprovação de comentário
- Marcação como spam
- Exclusão de comentário
- Dados: autor (nome, e-mail), conteúdo, content_id, data de criação

**Regras de negócio:**
- Comentários pendentes não são exibidos publicamente até aprovação

---

## 8. Configurações (estilo WordPress `options`)

*Diagrama:* [`diagramas/configuracoes.mmd`](diagramas/configuracoes.mmd)

- Tabela de configurações chave-valor (options)
- Grupos de configurações: general, reading, seo, etc.
- Tipo do valor: string, number, boolean, json, secret
- Visibilidade: public, admin, internal, secret
- Atualização em lote (múltiplas chaves de uma vez)
- Histórico de alterações de configuração (opcional)

**Regras de negócio:**
- Chave deve ser única
- Valores secretos não são expostos na API pública
- Alteração de configuração pode invalidar cache

---

## 9. Field Types (Field Types / Field Type Groups)

*Diagrama:* [`diagramas/field-types.mmd`](diagramas/field-types.mmd)

### 9.1 Conceito Fundamental: Desacoplamento Total dos Content Types

**Princípio central:** Field Type Groups **NÃO pertencem** a um Content Type específico. Eles são entidades independentes que usam **Regras de Localização** (Location Rules) para determinar onde aparecem. Isso permite que o mesmo grupo de campos seja reutilizado em múltiplos content types, páginas específicas, taxonomias, papéis de usuário, templates, etc., sem duplicação.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         ARQUITETURA DESEACOPLADA                            │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   ┌──────────────┐     ┌──────────────────────┐     ┌─────────────────┐   │
│   │  Field Type Group │────▶│  Regras de Localização │◀───│  Content Types  │   │
│   │  (Independente)│   │  (Onde aparece)        │   │  (Post, Page,   │   │
│   └──────────────┘     └──────────────────────┘   │   Custom Types) │   │
│         │                      │                   └─────────────────┘   │
│         │                      ▼                                            │
│         │            ┌──────────────────────┐                             │
│         │            │  Condições (AND/OR)  │                             │
│         │            │  - Content Type = X  │                             │
│         │            │  - Slug = Y          │                             │
│         │            │  - Taxonomy = Z      │                             │
│         │            │  - User Role = A     │                             │
│         │            │  - Template = B      │                             │
│         │            │  - Post Status = C   │                             │
│         │            │  - Block = D         │                             │
│         │            └──────────────────────┘                             │
│         │                      │                                          │
│         ▼                      ▼                                          │
│   ┌──────────────┐     ┌──────────────────────┐                         │
│   │   Campos     │     │  Renderização no     │                         │
│   │  (JSON Schema)    │  Editor (React)      │                         │
│   └──────────────┘     └──────────────────────┘                         │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 9.2 Field Type Groups (Grupos de Campos)

**Estrutura do Field Type Group:**
- **Identidade:** ID (UUID), Nome (legível), Chave (slug único para código)
- **Configuração de UI:** Posição (`normal`, `side`, `after_title`), Estilo (`standard`, `seamless`, `grouped`)
- **Status:** Ativo/Inativo
- **Regras de Localização:** Array de grupos de condições (AND entre grupos, OR dentro do grupo)
- **Metadados:** JSONB para extensões futuras

**Regras de Localização (Location Rules) - Cada grupo contém múltiplas condições:**

O relacionamento entre Field Type Groups e Content Types (e outras entidades) é feito **exclusivamente via referências** — nunca por foreign key direta. O Field Type Group armazena apenas o identificador (slug, nome, ID) da entidade alvo na regra de localização. Isso garante o desacoplamento total: o Field Type Group não "pertence" ao Content Type; ele apenas declara "quero aparecer quando...".

| Parâmetro | Operadores | Tipo de Referência | Descrição |
|-----------|------------|-------------------|-----------|
| `content_type` | `eq`, `neq` | **Slug do Content Type** | Referência via `content_types.slug` (ex.: `post`, `page`, `produto`, `evento`). O backend resolve o slug para o Content Type ID no momento da avaliação. |
| `content_slug` | `eq`, `neq` | **Slug do Conteúdo** | Referência via `content.slug` (ex.: `sobre-nos`, `contato`). Para conteúdo específico, não tipo. |
| `taxonomy` | `eq`, `neq` | **Slug da Taxonomia** | Referência via `taxonomies.slug` (ex.: `categoria`, `tag`, `marca`). |
| `term` | `eq`, `neq` | **Slug do Termo** | Referência via `taxonomy_terms.slug` (ex.: `destaque`, `lancamento`). |
| `user_role` | `eq`, `neq` | **Slug do Papel** | Referência via `roles.slug` (ex.: `admin`, `editor`, `autor`). |
| `template` | `eq`, `neq` | **Nome do Template** | Referência via nome do template do tema (ex.: `page-fullwidth`, `page-sidebar`). |
| `post_status` | `eq`, `neq` | **Status do Conteúdo** | Valor direto: `draft`, `published`, `trashed`, `pending`. |
| `block` | `eq`, `neq` | **Nome/Slug do Bloco** | Referência via nome do bloco registrado (ex.: `hero`, `cta`, `depoimentos`). |

**Como a resolução funciona no Backend:**

1. **Armazenamento:** A regra armazena apenas o **valor da referência** (string: slug, nome, status). Não há foreign key na tabela `field_type_groups`.
2. **Avaliação em tempo real:** Quando o editor carrega um conteúdo, o backend:
   - Busca todos Field Type Groups ativos
   - Para cada regra de localização, resolve a referência para o valor real do conteúdo atual
   - Ex.: regra `content_type = "post"` → busca `content_type_id` do conteúdo atual → compara com ID resolvido do slug `"post"`
3. **Cache de resolução:** O mapeamento slug → ID é cacheado para performance (TTL curto, invalidação em mudanças de content type).

**Exemplo de Regra de Localização (JSON armazenado):**

```json
{
  "location_rules": [
    [
      { "param": "content_type", "operator": "eq", "value": "post" },
      { "param": "content_type", "operator": "eq", "value": "page" }
    ],
    [
      { "param": "user_role", "operator": "eq", "value": "editor" }
    ]
  ]
}
```

**Interpretação:** `(content_type É "post" OU content_type É "page")` **E** `(user_role É "editor")`

**Vantagens dessa abordagem:**
- **Portabilidade:** Exportar/importar Field Type Groups entre instâncias funciona (slugs são estáveis).
- **Versionamento:** Mudar o nome de um Content Type não quebra as regras (usa slug).
- **Multi-instância:** Mesmo Field Type Group funciona em instâncias diferentes com Content Types diferentes, desde que os slugs coincidam.
- **Plugins:** Plugins podem registrar Content Types e Field Type Groups independentemente.

### 9.3 Tipos de Campo Suportados (Field Types)

**Campos Básicos:**
- `text` — Texto curto (input)
- `textarea` — Texto longo (textarea)
- `number` — Número (inteiro ou decimal, com min/max/step)
- `email` — E-mail (validação nativa)
- `url` — URL (validação nativa)
- `password` — Senha (input type=password)

**Campos de Seleção:**
- `select` — Dropdown simples
- `multiselect` — Dropdown múltiplo
- `radio` — Botões de rádio
- `checkbox` — Checkbox único
- `checkbox_group` — Grupo de checkboxes
- `true_false` — Boolean (toggle/switch)

**Campos de Mídia e Relacionamento:**
- `image` — Seletor de imagem (com preview)
- `gallery` — Galeria de imagens (múltiplas, ordenáveis)
- `file` — Upload de arquivo genérico
- `relationship` — Relacionamento com outro conteúdo (busca + seleção)
- `post_object` — Objeto de post (similar a relationship)
- `page_link` — Link para página/conteúdo existente
- `taxonomy_term` — Seleção de termo de taxonomia

**Campos Avançados:**
- `date_picker` — Data (com time opcional)
- `date_time_picker` — Data e hora
- `time_picker` — Apenas hora
- `color_picker` — Seletor de cor
- `rich_text` — Editor rico (TipTap/Slate)
- `code` — Editor de código (Monaco/CodeMirror)
- `google_map` — Seletor de localização no Google Maps
- `link` — Link com URL, target, rel, texto

**Campos Estruturais (Containers):**
- `group` — Grupo de subcampos (object)
- `repeater` — Lista repetível de subcampos (array de objects)
- `flexible_content` — Layouts flexíveis (como ACF Flexible Content)
- `accordion` — Acordeão colapsável
- `tab` — Abas
- `tab_group` — Container de abas

**Campos de Layout (para Flexible Content):**
- `layout` — Define um layout dentro de flexible_content
- `row` — Linha dentro de layout
- `column` — Coluna dentro de row

### 9.4 Configuração JSON Schema por Campo

Cada campo possui uma configuração validada via **JSON Schema (Draft-07)**:

```json
{
  "type": "object",
  "properties": {
    "label": { "type": "string" },
    "name": { "type": "string", "pattern": "^[a-z_][a-z0-9_]*$" },
    "type": { "type": "string", "enum": ["text", "textarea", "number", "select", ...] },
    "instructions": { "type": "string" },
    "required": { "type": "boolean", "default": false },
    "default_value": { },
    "placeholder": { "type": "string" },
    "prepend": { "type": "string" },
    "append": { "type": "string" },
    "wrapper": { "type": "object", "properties": { "width": { "type": "integer" } } },
    "conditional_logic": { "type": "array", "items": { "type": "object" } },
    "wrapper_class": { "type": "string" },
    "field_class": { "type": "string" },
    
    "options": {
      "type": "object",
      "properties": {
        "choices": { "type": "object", "additionalProperties": { "type": "string" } },
        "default_value": { },
        "allow_null": { "type": "boolean" },
        "multiple": { "type": "boolean" },
        "ui": { "type": "string", "enum": ["select", "radio", "checkbox"] }
      }
    },
    
    "validation": {
      "type": "object",
      "properties": {
        "min": { "type": "number" },
        "max": { "type": "number" },
        "min_length": { "type": "integer" },
        "max_length": { "type": "integer" },
        "pattern": { "type": "string", "format": "regex" },
        "min_items": { "type": "integer" },
        "max_items": { "type": "integer" }
      }
    }
  },
  "required": ["label", "name", "type"]
}
```

### 9.5 Subcampos (Nested Fields)

**Repeater (Lista Repetível):**
- Array de objetos com os mesmos subcampos
- Configuração: `min_rows`, `max_rows`, `layout` (table, row, block)
- Botões: Adicionar, Remover, Duplicar, Reordenar (drag & drop)
- Validação: `min_items`, `max_items`

**Group (Grupo de Subcampos):**
- Objeto único com subcampos nomeados
- Útil para agrupar campos relacionados (ex.: "Endereço" → rua, número, cidade, CEP)
- Pode ser colapsável/expandível

**Flexible Content (Conteúdo Flexível):**
- Array de layouts, cada layout tem seus próprios subcampos
- Usuário escolhe qual layout adicionar (ex.: "Hero", "Galeria", "Texto + Imagem")
- Cada layout define seus próprios subcampos
- Reordenável via drag & drop

### 9.6 Conditional Logic (Lógica Condicional)

Campos podem ser mostrados/ocultados baseados nos valores de outros campos:

```json
{
  "conditional_logic": [
    {
      "field": "field_name",
      "operator": "==",
      "value": "specific_value"
    },
    {
      "field": "another_field",
      "operator": "!=",
      "value": "other_value"
    }
  ]
}
```

**Operadores suportados:** `==`, `!=`, `>`, `<`, `>=`, `<=`, `contains`, `not_contains`, `in`, `not_in`, `empty`, `not_empty`

### 9.7 Armazenamento e Valores

**Tabela `content_meta` (JSONB):**
```sql
CREATE TABLE content_meta (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id UUID NOT NULL REFERENCES content(id) ON DELETE CASCADE,
  content_type_id UUID NOT NULL REFERENCES content_types(id),
  meta_key VARCHAR(100) NOT NULL,
  meta_value JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(content_id, meta_key)
);
```

**Estrutura do valor armazenado:**
```json
{
  "field_type_group_key": {
    "field_name": "valor_do_campo",
    "repeater_field": [
      { "sub_field_1": "valor_1", "sub_field_2": "valor_2" },
      { "sub_field_1": "valor_3", "sub_field_2": "valor_4" }
    ],
    "group_field": {
      "sub_field_a": "valor_a",
      "sub_field_b": "valor_b"
    },
    "flexible_content": [
      { "layout": "hero", "title": "Bem-vindo", "subtitle": "Ao nosso site" },
      { "layout": "gallery", "images": ["img1.jpg", "img2.jpg"] }
    ]
  }
}
```

### 9.8 API e Integração com Editor

**Endpoints:**
- `GET /api/v1/field-groups` — Lista grupos (com filtros de localização)
- `GET /api/v1/field-groups/:id` — Detalhes do grupo + árvore normalizada de campos
- `POST /api/v1/field-groups` — Cria grupo
- `PUT /api/v1/field-groups/:id` — Atualiza grupo
- `DELETE /api/v1/field-groups/:id` — Exclui grupo
- `POST /api/v1/field-groups/:id/reorder` — Reordena campos de um escopo
- `POST /api/v1/field-groups/:id/fields` — Cria campo, subfield ou campo de layout
- `PUT /api/v1/field-groups/fields/:fieldId` — Atualiza campo
- `DELETE /api/v1/field-groups/fields/:fieldId` — Exclui campo e descendentes
- `POST /api/v1/field-groups/fields/:fieldId/duplicate` — Duplica campo com subfields e layouts
- `POST /api/v1/field-groups/:id/choices/reorder` — Reordena choices de um campo
- `POST /api/v1/field-groups/:id/layouts/reorder` — Reordena layouts de um Flexible Content
- `GET /api/v1/field-groups/resolve/:contentId` — Resolve grupos aplicáveis ao conteúdo
- `GET /api/v1/field-groups/types/list` — Lista tipos de campo disponíveis (core + plugins)
- `GET /api/v1/field-groups/types/:type` — Detalhes de um tipo de campo
- `POST /api/v1/field-groups/types` — Registra tipo de campo (plugin)

**Resolução no Editor (Server-side):**
1. Editor carrega conteúdo
2. Backend resolve field groups aplicáveis via `Location Rules`
3. Retorna a árvore normalizada a partir das tabelas `field_group_fields`, `field_group_field_layouts` e `field_group_field_choices`: `{ data: [{ ..., fields: [{ subfields, layouts, choices }] }] }`
4. Frontend renderiza campos usando componentes React correspondentes
5. Validação client-side + server-side via JSON Schema

### 9.9 Extensibilidade via Plugins

Plugins podem registrar novos **Field Types**:

```typescript
// No manifesto do plugin
{
  "fieldTypes": [
    {
      "type": "meu-plugin:meu_campo_customizado",
      "label": "Meu Campo Customizado",
      "category": "advanced",
      "icon": "puzzle",
      "adminComponentPath": "admin/components/MeuCampoCustomizado.tsx",
      "adminRendererPath": "admin/components/MeuCampoCustomizadoRenderer.tsx",
      "configSchema": { /* JSON Schema */ },
      "supportsConditions": true,
      "isPluginType": true,
      "pluginName": "meu-plugin"
    }
  ]
}
```

**Regras:**
- Tipo deve ter prefixo único (ex.: `plugin_slug:campo`)
- Componente admin deve ser self-contained (sem imports externos não resolvíveis)
- Renderer opcional (fallback: JSON preview)

---

### 9.10 Fluxo Completo no Editor

```
Usuário abre /admin/content/post/123/edit
        │
        ▼
Frontend: GET /api/v1/content/123?include=field_type_groups
        │
        ▼
Backend: Resolve Field Type Groups para content_id=123
        │  1. Busca todos Field Type Groups ativos
        │  2. Avalia Location Rules para content_id=123
        │  3. Filtra apenas grupos que satisfazem TODAS as regras
        │  4. Ordena por prioridade/ordem
        │  5. Retorna: { content, field_type_groups: [...], meta: {...} }
        ▼
Frontend: Recebe field_type_groups resolvidos
        │
        ▼
Para cada Field Type Group:
  │  Para cada campo:
  │    │  1. Carrega componente React do tipo (core ou plugin)
  │    │  2. Injeta configuração + valor atual (do meta)
  │    │  3. Registra validação (JSON Schema → Zod)
  │    │  4. Registra conditional logic
  │    │  5. Renderiza componente (Shadcn UI + Tailwind)
  │    ▼
  └──▶ Estado global do formulário (React Hook Form / TanStack Form)
        │
        ▼
Usuário preenche e salva
        │
        ▼
Frontend: Valida tudo (client + server schema)
        │
        ▼
PUT /api/v1/content/123 { meta: { field_type_group_key: {...} } }
        │
        ▼
Backend: Valida JSON Schema de cada campo
        │
        ▼
Upsert em content_meta (JSONB)
        │
        ▼
Retorna sucesso → Frontend mostra toast → Atualiza UI
```

---

### 9.11 Resumo das Regras de Negócio Críticas

1. **Desacoplamento absoluto:** Field Type Group ≠ Content Type. A associação é via Location Rules.
2. **Reutilização:** Um Field Type Group pode aparecer em 10 Content Types diferentes.
3. **Herança de regras:** Regras AND entre grupos, OR dentro do grupo.
4. **Validação dupla:** Client-side (UX) + Server-side (segurança) via JSON Schema.
5. **Armazenamento único:** Todos os valores em `content_meta.meta_value` (JSONB).
6. **Plugins estendem:** Novos field types via manifesto + componentes React.
7. **Conditional logic:** Avaliada em tempo real no frontend + validada no backend.
8. **Performance:** Índices em `content_meta(content_id, meta_key)` + GIN em `meta_value`.
8. **Migração:** Field Type Groups são versionados; mudanças de schema não quebram dados existentes.

---

### 9.12 `buildPageData()` — Função Central do SSR

A função `buildPageData()` é o **coração do Server-Side Rendering**. Ela é chamada pelo Hono a cada requisição de página pública (`app.get('*', ...)`) e monta o `PageData` completo que o tema recebe.

```typescript
// server/page-data.ts
export async function buildPageData(
  path: string, 
  user: User | null
): Promise<PageData> {
  // 1. Resolve rota (página, post, archive, 404, etc.)
  const route = await resolveRoute(path)
  
  // 2. Busca conteúdo principal
  const page = route.contentId 
    ? await contentService.getById(route.contentId)
    : null
  
  // 3. Resolve Field Type Groups aplicáveis via Location Rules
  const fieldTypeGroups = await fieldTypeGroupService.resolveForContent(page)
  
  // 4. Busca valores dos field types (content_meta)
  const meta = page 
    ? await contentMetaService.getByContentId(page.id)
    : {}
  
  // 5. Mescla field type groups + valores = campos resolvidos
  const resolvedFields = mergeFieldTypeGroupsWithValues(fieldTypeGroups, meta)
  
  // 6. Busca dados auxiliares em paralelo
  const [menus, siteSettings, translations, userData] = await Promise.all([
    menuService.getForFrontend(),
    settingsService.getAll(),
    i18nService.getTranslations(locale),
    user ? userService.getProfile(user.id) : null
  ])
  
  return {
    locale,
    isRTL,
    site: siteSettings,
    page: page ? { ...page, fields: resolvedFields } : null,
    menus,
    blocks: await blockService.getForPage(page?.id),
    user: userData,
    translations,
    seo: buildSeoData(page, siteSettings),
  }
}
```

**Etapas para Field Types:**

| Etapa | Responsabilidade |
|-------|------------------|
| **3** | `fieldTypeGroupService.resolveForContent()` avalia Location Rules (slug, role, template, etc.) |
| **4** | Busca `content_meta` (JSONB) do conteúdo |
| **5** | `mergeFieldTypeGroupsWithValues()` junta definição + valor = campos prontos pro tema |

**Uso no Hono:**

```typescript
// server.ts
app.get('*', async (c) => {
  const pageData = await buildPageData(c.req.path, c.get('user'))
  const html = await renderTheme(activeTheme, pageData)
  return c.html(html)
})
```

`buildPageData()` **é a função central do SSR**. Ela **é** quem resolve Field Types (Location Rules + content_meta → campos prontos pro tema).

---

## 10. Internacionalização (i18n) — 14 Locales com Suporte RTL/LTR

*Diagrama:* [`diagramas/i18n.mmd`](diagramas/i18n.mmd)

### 10.1 Visão Geral

O sistema de internacionalização é **nativo do core**, não um plugin. Suporta **14 locales** com detecção automática, fallback inteligente, variações de layout RTL/LTR, formatação regional e tradução de strings tanto no Admin quanto no Site Público.

### 10.2 Locales Suportados (14)

| Código | Idioma | Região | Direção | Nome Nativo |
|--------|--------|--------|---------|-------------|
| `pt-BR` | Português | Brasil | LTR | Português (Brasil) |
| `en` | Inglês | EUA | LTR | English |
| `es-ES` | Espanhol | Espanha | LTR | Español |
| `fr-FR` | Francês | França | LTR | Français |
| `de-DE` | Alemão | Alemanha | LTR | Deutsch |
| `it-IT` | Italiano | Itália | LTR | Italiano |
| `pt-PT` | Português | Portugal | LTR | Português (Portugal) |
| `ru-RU` | Russo | Rússia | LTR | Русский |
| `zh-CN` | Chinês | China | LTR | 中文 (简体) |
| `ja-JP` | Japonês | Japão | LTR | 日本語 |
| `ko-KR` | Coreano | Coreia | LTR | 한국어 |
| `ar-SA` | Árabe | Arábia Saudita | **RTL** | العربية |
| `he-IL` | Hebraico | Israel | **RTL** | עברית |
| `fa-IR` | Persa | Irã | **RTL** | فارسی |

### 10.3 Arquitetura de Tradução

**Estrutura de Arquivos (por locale):**
```
src/i18n/locales/
├── pt-BR.json
├── en.json
├── es-ES.json
├── ...
└── fa-IR.json
```

**Estrutura do JSON (exemplo `pt-BR.json`):**
```json
{
  "common": {
    "save": "Salvar",
    "cancel": "Cancelar",
    "delete": "Excluir",
    "edit": "Editar",
    "close": "Fechar",
    "confirm": "Confirmar",
    "loading": "Carregando…",
    "yes": "Sim",
    "no": "Não"
  },
  "login": {
    "title": "Login",
    "subtitle": "Entre na sua conta",
    "email": "E-mail",
    "password": "Senha",
    "submit": "Entrar",
    "failed": "E-mail ou senha inválidos"
  },
  "dashboard": {
    "widgets": {
      "atGlance": "Visão Geral",
      "quickDraft": "Rascunho Rápido",
      "activity": "Atividade Recente"
    }
  },
  "content": {
    "list": {
      "title": "Conteúdo",
      "addNew": "Adicionar Novo",
      "search": "Buscar",
      "filter": "Filtrar",
      "columns": {
        "title": "Título",
        "author": "Autor",
        "status": "Status",
        "date": "Data"
      }
    }
  },
  "date": {
    "formats": {
      "short": "DD/MM/YYYY",
      "long": "D [de] MMMM [de] YYYY",
      "time": "HH:mm",
      "datetime": "DD/MM/YYYY HH:mm"
    },
    "relative": {
      "justNow": "agora mesmo",
      "minutesAgo": "{count} min atrás",
      "hoursAgo": "{count}h atrás",
      "daysAgo": "{count}d atrás"
    }
  },
  "number": {
    "decimal": ",",
    "thousands": ".",
    "currency": "BRL",
    "currencyFormat": "R$ {value}"
  }
}
```

### 10.4 Sistema de Carregamento (Lazy + Cache)

**Carregamento no Admin (React):**
```typescript
// src/i18n/index.ts
const localeCache = new Map<string, TranslationMap>();

export async function loadLocale(locale: Locale): Promise<TranslationMap> {
  if (localeCache.has(locale)) return localeCache.get(locale)!;
  
  const response = await fetch(`/admin/assets/i18n/${locale}.json`);
  const translations = await response.json();
  localeCache.set(locale, translations);
  return translations;
}

// Hook React para componentes
export function useTranslation() {
  const [locale, setLocale] = useState<Locale>(getInitialLocale());
  const [translations, setTranslations] = useState<TranslationMap>({});
  const [isLoading, setIsLoading] = useState(true);
  
  useEffect(() => {
    loadLocale(locale).then(t => {
      setTranslations(t);
      setIsLoading(false);
    });
  }, [locale]);
  
  const t = useCallback((key: string, params?: Record<string, string | number>) => {
    return translate(key, translations, params);
  }, [translations]);
  
  return { t, locale, isLoading, setLocale: async (l) => { setLocale(l); await loadLocale(l); } };
}
```

**Carregamento no Site Público (SSR):**
- O tema ativo define o locale via configuração
- O SSR injeta as traduções no HTML inicial (`<script id="i18n-data" type="application/json">`)
- Hydration no cliente usa os mesmos arquivos JSON

### 10.5 Detecção e Troca de Locale

**Prioridade de detecção (ordem decrescente):**
1. **Parâmetro de URL** `?lang=pt-BR` (override temporário)
2. **Cookie** `okcms_locale=pt-BR` (persistente, 1 ano)
3. **Header** `Accept-Language` do navegador
4. **Configuração do site** `default_locale` (padrão: `pt-BR`)
5. **Fallback** `en` (último recurso)

**Seletor de idioma no Admin Bar:**
- Dropdown com bandeiras e nomes nativos
- Troca imediata via `setLocale()` (recarrega traduções via fetch)
- Atualiza cookie + URL sem reload completo (SPA)

### 10.6 Suporte RTL (Right-to-Left) Completo

**Locales RTL:** `ar-SA`, `he-IL`, `fa-IR`

**Aplicação no Admin (React):**
```tsx
// App.tsx
<html lang={locale} dir={isRTL(locale) ? 'rtl' : 'ltr'}>
```

**CSS Logical Properties (obrigatório):**
```css
/* NÃO use: margin-left, padding-right, etc. */
/* USE propriedades lógicas: */
.element {
  margin-inline-start: 1rem;    /* LTR: margin-left | RTL: margin-right */
  margin-inline-end: 1rem;      /* LTR: margin-right | RTL: margin-left */
  padding-inline-start: 1rem;
  padding-inline-end: 1rem;
  border-inline-start: 1px solid;
  text-align: start;            /* LTR: left | RTL: right */
  inset-inline-start: 0;        /* LTR: left: 0 | RTL: right: 0 */
}

/* Flexbox/Grid já respeita direction automaticamente */
.flex-row {
  display: flex;
  flex-direction: row; /* inverte automaticamente em RTL */
}
```

**Componentes que precisam atenção RTL:**
- Sidebar (position: fixed right em RTL)
- Dropdowns/Modals (posicionamento `inset-inline-end`)
- Icones de seta (rotacionar via `transform: scaleX(-1)` em RTL)
- Data pickers (calendário RTL)
- Rich text editor (TipTap suporta nativamente via `direction`)

**Ícones direcionais (lucide-react):**
```tsx
// seta para "próximo" - inverte em RTL
<ChevronRight className={isRTL ? 'transform scale-x-[-1]' : ''} />
```

### 10.7 Formatação Regional (Intl API)

**Datas:**
```typescript
function formatDate(date: Date, locale: Locale, format: 'short' | 'long' | 'datetime' = 'short') {
  const options: Intl.DateTimeFormatOptions = {
    short: { day: '2-digit', month: '2-digit', year: 'numeric' },
    long: { day: 'numeric', month: 'long', year: 'numeric' },
    datetime: { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }
  }[format];
  return new Intl.DateTimeFormat(locale, options).format(date);
}
```

**Números e Moeda:**
```typescript
function formatNumber(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale).format(value);
}

function formatCurrency(value: number, locale: Locale, currency = 'BRL') {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(value);
}
```

**Pluralização (ICU MessageFormat):**
```json
{
  "comments": {
    "zero": "Nenhum comentário",
    "one": "{count} comentário",
    "other": "{count} comentários"
  }
}
```
```typescript
function pluralize(count: number, locale: Locale, key: string) {
  const formatter = new Intl.PluralRules(locale);
  const rule = formatter.select(count); // 'zero' | 'one' | 'two' | 'few' | 'many' | 'other'
  return translate(`${key}.${rule}`, { count });
}
```

### 10.8 Tradução de Conteúdo (Site Público)

**Estratégia:** Cada conteúdo pode ter traduções por locale (opcional, habilitado por Content Type).

**Estrutura no banco:**
```sql
ALTER TABLE content ADD COLUMN locale VARCHAR(10) DEFAULT 'pt-BR';
ALTER TABLE content ADD COLUMN translation_of UUID REFERENCES content(id);
CREATE UNIQUE INDEX idx_content_translation ON content(translation_of, locale) WHERE translation_of IS NOT NULL;
```

**No Admin:**
- Aba "Traduções" no editor de conteúdo
- Lista de locales disponíveis com status (traduzido/pendente)
- Cópia de conteúdo base para novo locale
- Sincronização de campos não traduzíveis (imagem destacada, SEO técnico)

**No Site Público:**
- URL inclui locale: `/pt-BR/blog/meu-post` ou `/en/blog/my-post`
- Middleware detecta locale da URL → define `locale` no contexto do tema
- Fallback: se tradução não existe, mostra conteúdo no locale padrão + badge "Disponível em: PT, EN"

### 10.9 Tradução de Strings de Tema e Plugin

**Temas:**
- Arquivo `locales/{locale}.json` dentro do tema
- Função `t(key)` disponível no contexto do tema
- Fallback automático para locale padrão do tema

**Plugins:**
- Manifest declara `locales: ['pt-BR', 'en', 'ar-SA']`
- Arquivos em `plugin/locales/{locale}.json`
- Carregamento lazy junto com o admin bundle do plugin

### 10.10 Configuração de Locale do Site

**Em Configurações > Geral:**
- **Locale padrão:** Select com 14 opções
- **Locales habilitados:** Multi-select (quais locales o site suporta)
- **Locale na URL:** Boolean (incluir `/pt-BR/` nas URLs)
- **Detecção automática:** Boolean (usar Accept-Language)
- **Formato de data/hora/número:** Override por locale (opcional)

**Regras de negócio:**
- Locale padrão **não pode ser desabilitado**
- Pelo menos 1 locale deve estar habilitado
- Mudança de locale padrão invalida cache de todas as páginas
- Locale na URL = true exige redirecionamento 301 das URLs antigas

### 10.11 Accessibility (a11y) + i18n

- `lang` attribute no `<html>` sempre correto
- `dir` attribute (`ltr`/`rtl`) sempre correto
- Screen readers leem na língua correta
- ARIA labels traduzidos
- Focus management preservado em RTL
- Skip links funcionam em ambas direções

---

## 11. Temas

*Diagrama:* [`diagramas/tema.mmd`](diagramas/tema.mmd)

- Listagem de temas instalados
- Ativar/desativar tema
- Tema ativo define a renderização do site público
- Configuração do tema (chave-valor, JSONB)
- Histórico de configuração do tema
- Preview do tema com token
- Exportar/importar configuração do tema
- Build do tema (React) — apenas React suportado na v1+
- **SSR Dual-Mode (Dev/Prod)** — Mesmo código Hono, build pipeline Vite unificado:
  - **Dev (`okcms dev`):** Vite dev servers para Admin (porta 3001) + Tema SSR (porta 3002).
    - Hono faz proxy reverso: `/admin/*` → Vite Admin (porta 3001), `/themes/*` → Vite Theme SSR (porta 3002).
    - `entry-server.js` importado via `virtual:theme-entry-server` (Vite module virtual).
    - HMR ativo: mudanças no tema recarregam SSR + client sem reload manual.
  - **Prod (`okcms start`):** Build estático único (`vite build`).
    - `vite build` gera `dist/admin/` (Admin SPA) + `dist/themes/{theme}/` (SSR server + client).
    - Hono serve estático: `/admin/*` → `dist/admin/`, `/themes/*` → `dist/themes/`.
    - `entry-server.js` importado dinamicamente do disco: `import('/dist/themes/{theme}/server/entry.js')`.
    - Assets com hash imutável (`?v=sha256...`), cache `public, max-age=31536000, immutable`.
  - **Abstração unificada (runtime):**
    ```typescript
    // themes/runtime.ts - mesma API nos dois ambientes
    export async function renderTheme(themeName: string, data: PageData): Promise<string> {
      if (isDev) {
        const { render } = await import(`virtual:theme-${themeName}-server`)
        return render(data)
      }
      const { render } = await import(resolveThemeServerEntry(themeName))
      return render(data)
    }
    // Uso no Hono (idêntico nos dois ambientes)
    app.get('*', async (c) => {
      const html = await renderTheme(activeTheme, pageData)
      return c.html(html)
    }
    ```

**Regras de negócio:**
- Apenas um tema pode estar ativo por vez
- Tema inativo não é renderizado publicamente

---

## 12. Plugins

*Diagrama:* [`diagramas/plugin.mmd`](diagramas/plugin.mmd)

- Listagem de plugins instalados
- Instalar plugin (a partir de manifesto)
- Ativar/desativar plugin
- Declaração de compatibilidade com versão do CMS (`>=1.0.0 <2.0.0`)
- Dependências entre plugins (versão alvo deve satisfazer range)
- Admin bundles: componentes do plugin carregados via runtime bundle
- Slots declarativos: sidebar, dashboard widgets, meta boxes, colunas, action links, editores
- **Endpoints**: `GET /api/v1/plugins` (listagem), `POST /api/v1/plugins/install` (instala a partir do manifesto), `POST /api/v1/plugins/:slug/activate` / `deactivate`, `GET /api/v1/plugins/:slug/config` e `PUT /api/v1/plugins/:slug/config` (configuração)

**Regras de negócio:**
- Plugin com versão incompatível não pode ser ativado
- Dependência de plugin não satisfeita impede ativação
- Plugin pode registrar tipos de campo customizados

---

## 13. Webhooks

*Diagrama:* [`diagramas/webhooks.mmd`](diagramas/webhooks.mmd)

- Criação de webhooks (URL, eventos, auth_type)
- Eventos: conteúdo criado/atualizado/publicado, usuário criado, comentário aprovado, etc.
- Auth types: none, bearer, basic, api_key, hmac_sha256
- Disparo assíncrono via fila (pg-boss)
- Registro de tentativa e resposta (sucesso/falha)
- **Endpoints (CRUD)**: `GET /api/v1/webhooks`, `POST /api/v1/webhooks`, `GET /api/v1/webhooks/:id`, `PUT /api/v1/webhooks/:id`, `DELETE /api/v1/webhooks/:id`, `POST /api/v1/webhooks/:id/test` (disparo de teste)

**Regras de negócio:**
- Webhook com falha pode ser reenviado (retry)
- HMAC secret é obrigatório para auth_type hmac_sha256

---

## 14. API Keys

*Diagrama:* [`diagramas/api-keys.mmd`](diagramas/api-keys.mmd)

- Criação de chave de API para clientes externos
- Nome da chave, usuário dono, expiração, uso único (one-time)
- Valor da chave retornado apenas uma vez (plaintext)
- Revogação de chave
- Último uso e contador de usos
- **Endpoints (CRUD)**: `GET /api/v1/api-keys`, `POST /api/v1/api-keys`, `GET /api/v1/api-keys/:id`, `DELETE /api/v1/api-keys/:id` (revogação)

**Regras de negócio:**
- Valor claro da chave é exibido apenas no momento da criação
- Chave revogada não autentica mais requisições

---

## 15. Sistema de Logs (Observability) — Arquivo .log Unificado

### 15.1 Visão Geral

Sistema de logging unificado que escreve em **arquivo `.log` no disco** (não stdout), funcionando tanto em **produção** quanto em **desenvolvimento** (apenas quando `OKCMS_DEBUG=true`).

### 15.2 Configuração via .env

```bash
# .env
OKCMS_DEBUG=false                    # Desenvolvimento: true = logs verbosos no arquivo
OKCMS_LOG_LEVEL=info                 # debug, info, warn, error (padrão: info)
OKCMS_LOG_FILE=/var/log/okcms/app.log  # Caminho do arquivo de log
OKCMS_LOG_MAX_SIZE=10485760          # 10MB - rotação automática
OKCMS_LOG_MAX_FILES=5                # Máximo 5 arquivos rotacionados
OKCMS_LOG_RETENTION_DAYS=30          # Retenção em dias
```

### 15.3 Comportamento por Ambiente

| Ambiente | `OKCMS_DEBUG` | O que é Logado |
|----------|---------------|----------------|
| **Produção** | `false` (padrão) | `warn`, `error`, `fatal` + eventos críticos |
| **Desenvolvimento** | `true` | `debug`, `info`, `warn`, `error`, `fatal` + todos eventos |
| **Desenvolvimento** | `false` | Apenas `warn`, `error`, `fatal` |

### 15.4 Estrutura do Log (JSON Lines)

Cada linha é um JSON válido (JSONL):

```json
{
  "timestamp": "2025-01-15T14:30:45.123Z",
  "level": "error",
  "context": "auth.password.hash",
  "message": "Argon2 hash failed, falling back to bcrypt",
  "error": {
    "name": "Error",
    "message": "argon2: memory allocation failed",
    "stack": "Error: argon2: memory allocation failed at Object.hash..."
  },
  "contextData": {
    "memoryCost": 16384,
    "timeCost": 3,
    "parallelism": 1
  },
  "requestId": "req_abc123",
  "userId": "usr_abc123",
  "ip": "192.168.1.100",
  "userAgent": "Mozilla/5.0..."
}
```

### 15.5 Eventos Obrigatórios a Logar

#### **Erros Críticos (Sempre - Prod + Dev)**
| Evento | Contexto | Nível | Detalhes |
|--------|----------|-------|----------|
| Falha crítica no banco | `db.connection` | `fatal` | Query, erro, stack |
| Falha de autenticação crítica | `auth.critical` | `fatal` | Tipo, detalhes |
| Falha no render SSR | `ssr.render` | `fatal` | Template, erro, stack |
| Falha no build do tema | `theme.build` | `fatal` | Tema, erro, stack |
| **Argon2 fallback para bcrypt** | `auth.password.hash` | **`error`** | **Motivo, config Argon2, stack** |

#### **Erros Operacionais (Sempre - Prod + Dev)**
| Evento | Contexto | Nível |
|--------|----------|-------|
| Login falhou (credenciais) | `auth.login.failed` | `warn` |
| Login falhou (conta bloqueada) | `auth.login.blocked` | `warn` |
| Rate limit excedido | `ratelimit.exceeded` | `warn` |
| CSRF token inválido | `csrf.invalid` | `warn` |
| Permissão negada | `auth.forbidden` | `warn` |
| Validação falhou (Zod) | `validation.failed` | `warn` |
| Webhook falhou (retry) | `webhook.failed` | `error` |
| Job falhou | `job.failed` | `error` |

#### **Eventos Informacionais (Dev + Prod com OKCMS_DEBUG=true)**
| Evento | Contexto |
|--------|----------|
| Login bem-sucedido | `auth.login.success` |
| Logout | `auth.logout` |
| Token refresh | `auth.token.refresh` |
| Conteúdo publicado | `content.published` |
| Plugin ativado/desativado | `plugin.activated` |
| Tema ativado | `theme.activated` |
| Backup/banco migrado | `db.migrated` |

#### **Debug Verboso (Apenas Dev com OKCMS_DEBUG=true)**
| Evento | Contexto |
|--------|----------|
| Query SQL executada | `db.query` |
| Cache hit/miss | `cache.hit` / `cache.miss` |
| Cache invalidation | `cache.invalidated` |
| SSR render time | `ssr.render.time` |
| Field type resolution | `fieldtype.resolve` |
| Location rules evaluation | `locationrules.eval` |
| Cache invalidation tags | `cache.invalidate.tags` |

### 15.6 Implementação do Logger (server/logger.ts)

```typescript
// server/logger.ts
import { createWriteStream } from 'fs';
import { join } from 'path';

type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal';

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  context: string;
  message: string;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
  contextData?: Record<string, unknown>;
  requestId?: string;
  userId?: string;
  ip?: string;
  userAgent?: string;
}

class Logger {
  private stream: ReturnType<typeof createWriteStream>;
  private level: LogLevel;
  private debugMode: boolean;

  constructor() {
    const logFile = process.env.OKCMS_LOG_FILE || join(process.cwd(), 'logs', 'app.log');
    this.stream = createWriteStream(logFile, { flags: 'a' });
    this.level = (process.env.OKCMS_LOG_LEVEL as LogLevel) || 'info';
    this.debugMode = process.env.OKCMS_DEBUG === 'true';
  }

  private shouldLog(level: LogLevel): boolean {
    const levels: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3, fatal: 4 };
    const minLevel = this.debugMode ? 0 : (process.env.NODE_ENV === 'production' ? 2 : 1);
    return levels[level] >= minLevel;
  }

  private write(entry: LogEntry) {
    if (!this.shouldLog(entry.level)) return;
    this.stream.write(JSON.stringify(entry) + '\n');
  }

  debug(context: string, message: string, data?: Record<string, unknown>) {
    this.write({ timestamp: new Date().toISOString(), level: 'debug', context, message, contextData: data });
  }

  info(context: string, message: string, data?: Record<string, unknown>) {
    this.write({ timestamp: new Date().toISOString(), level: 'info', context, message, contextData: data });
  }

  warn(context: string, message: string, data?: Record<string, unknown>) {
    this.write({ timestamp: new Date().toISOString(), level: 'warn', context, message, contextData: data });
  }

  error(context: string, message: string, error?: Error, data?: Record<string, unknown>) {
    this.write({
      timestamp: new Date().toISOString(),
      level: 'error',
      context,
      message,
      error: error ? { name: error.name, message: error.message, stack: error.stack } : undefined,
      contextData: data,
    });
  }

  fatal(context: string, message: string, error?: Error, data?: Record<string, unknown>) {
    this.write({
      timestamp: new Date().toISOString(),
      level: 'fatal',
      context,
      message,
      error: error ? { name: error.name, message: error.message, stack: error.stack } : undefined,
      contextData: data,
    });
  }

  // Método específico para Argon2 fallback
  argon2Fallback(reason: string, config: Record<string, unknown>, error: Error) {
    this.error('auth.password.hash', 'Argon2 hash failed, falling back to bcrypt', error, {
      reason,
      argon2Config: config,
    });
  }
}

export const logger = new Logger();
```

### 15.7 Uso no Código

#### Argon2 Fallback (Obrigatório)
```typescript
// server/auth/password.ts
import { logger } from '../logger';

export async function hashPassword(password: string): Promise<string> {
  try {
    return await argon2.hash(password, ARGON2_CONFIG);
  } catch (error) {
    // LOG OBRIGATÓRIO: Argon2 fallback
    logger.argon2Fallback(
      'Argon2 hash failed, falling back to bcrypt',
      ARGON2_CONFIG,
      error as Error
    );
    return bcrypt.hash(password, 12);
  }
}
```

#### Uso Geral
```typescript
import { logger } from '../logger';

// Em qualquer serviço
try {
  await db.query(...);
} catch (error) {
  logger.error('db.query', 'Database query failed', error as Error, {
    query: sanitizedQuery,
    duration: Date.now() - start,
  });
  throw error;
}

// Login falhou
logger.warn('auth.login.failed', 'Invalid credentials', {
  email: sanitizeEmail(email),
  ip: requestIp,
  userAgent,
});

// Rate limit
logger.warn('ratelimit.exceeded', 'Rate limit exceeded', {
  key: rateLimitKey,
  limit: maxRequests,
  window: windowMs,
});

// Argon2 config load
logger.info('auth.password.config', 'Argon2 config loaded', ARGON2_CONFIG);
```

### 15.8 Rotação e Retenção

```typescript
// Log rotation automática (executada no startup e diariamente via job)
export async function rotateLogs(): Promise<void> {
  const logDir = join(process.cwd(), 'logs');
  const files = await readdir(logDir);
  
  for (const file of files) {
    const stat = await stat(join(logDir, file));
    const ageDays = (Date.now() - stat.mtimeMs) / (1000 * 60 * 60 * 24);
    
    if (ageDays > RETENTION_DAYS) {
      await unlink(join(logDir, file));
    }
    
    const size = stat.size;
    if (size > MAX_FILE_SIZE) {
      await rotateFile(join(logDir, file));
    }
  }
}

// Job diário (pg-boss)
jobs: {
  'system.log-rotation': {
    schedule: '0 3 * * *', // 3h da manhã
    handler: rotateLogs,
  },
}
```

### 15.9 Visualização no Admin

```
Admin → Configurações → Logs
├── Visualizador de logs (filtro por nível, contexto, data)
├── Download do arquivo .log
├── Configuração de retenção/rotação
└── Estatísticas: erros/hora, top erros, etc.
```

- **Endpoint**: `GET /api/v1/logs` (query: `level`, `context`, `date_from`, `date_to`, paginação) e `GET /api/v1/logs/download` (arquivo `.log`)

### 15.10 Regras de Negócio

1. **Nunca logar segredos**: senhas, tokens, chaves API, JWTs — sempre sanitizar
2. **Request ID obrigatório**: propagar `requestId` em todo o ciclo da requisição
3. **Sanitização automática**: middleware remove campos sensíveis antes de logar
3. **Performance**: logging assíncrono (non-blocking), buffer de 64KB
4. **Rotação obrigatória**: sem rotação = disco cheio = indisponibilidade
5. **Retenção padrão**: 30 dias, máximo 5 arquivos de 10MB cada
6. **Argon2 fallback SEMPRE logado** como `error` com contexto completo

---

## 16. Auditoria (Audit Logs)

Rastreamento imutável de ações administrativas, armazenado na tabela `audit_logs`.

- **Quem** (`user_id`), **o quê** (ação), **quando** (`created_at`), **de onde** (IP, user agent), `request_id`
- Ações registradas: login/logout, CRUD de conteúdo, publicação/unpublish, alterações de papéis e permissões, ativação de temas e plugins, CRUD de webhooks e API keys, alterações de configurações
- **Endpoint**: `GET /api/v1/audit-logs` (filtros por usuário, ação e data; paginação)
- **Visualização no Admin**: painel de auditoria com filtros e paginação
- **Retenção**: limpeza por job recorrente (ver Seção 20)
- **Sanitização**: nunca registra segredos (ver Seção 15)

**Regras de negócio:**
- Logs são *append-only* (nunca atualizados nem excluídos manualmente)
- Acesso restrito a papéis com permissão `audit_logs.view`

---

## 17. Dashboard

*Diagrama:* [`diagramas/dashboard.mmd`](diagramas/dashboard.mmd)

- Widget "At a Glance" (contagem de posts, pages, mídia, usuários, armazenamento)
- Widget "Quick Draft" (criar rascunho rápido)
- Widget "Activity" (atividade recente: posts publicados/atualizados, usuários cadastrados)
- Plugin dashboard widgets (slots declarativos)
- Notificações recentes (audit logs)

**Regras de negócio:**
- Dados do dashboard respeitam permissões do usuário logado

---

## 18. Editor de Conteúdo

- Editor de rich text (blocos, formatação)
- Flexible content / repeaters (linhas repetíveis de campos)
- Grupos de campos aninhados
- Relacionamento entre conteúdos (content relationship)
- Seletor de mídia integrado
- Seletor de data/hora
- Seletor de cores
- Google Maps customizer (opcional)

**Regras de negócio:**
- Conteúdo é salvo como JSONB no banco
- Campos repetidos têm limite mínimo/máximo configurável

---

## 19. Cache

- Tag-based invalidation (`TaggedCacheIndex`)
- Backend: Redis (opcional) ou in-memory (fallback)
- TTL por entrada com extensão de 30s para tag index
- Invalidação fire-and-forget

**Regras de negócio:**
- Sem Redis: cada instância tem seu próprio cache (não coerente entre instâncias)

---

## 20. Jobs / Filas (pg-boss)

- Filas: content, media, builds, deployments, webhooks, system, plugins, mails, cleanup
- Jobs recorrentes (limpeza de sessões expiradas, limpeza de audit logs antigos)
- Processamento in-process (mesmo processo da API)

---

## 21. Sitemap & Robots.txt — SEO Technical

*Diagrama:* [`diagramas/sitemap-robots.mmd`](diagramas/sitemap-robots.mmd)

### 21.1 Visão Geral

Geração automática de **sitemap.xml** e **robots.txt** para otimização de SEO, com suporte a **14 locales**, **multi-content-type**, **hreflang**, e configuração via Admin.

### 21.2 Endpoints Públicos

| Endpoint | Método | Descrição | Cache |
|----------|--------|-----------|-------|
| `/sitemap.xml` | GET | Sitemap index (lista de sitemaps por locale/type) | 1 hora |
| `/sitemap-{locale}.xml` | GET | Sitemap por locale (ex.: `sitemap-pt-BR.xml`) | 1 hora |
| `/sitemap-{type}.xml` | GET | Sitemap por content type (ex.: `sitemap-post.xml`) | 1 hora |
| `/sitemap-{locale}-{type}.xml` | GET | Sitemap por locale + type (ex.: `sitemap-pt-BR-post.xml`) | 1 hora |
| `/robots.txt` | GET | Arquivo robots.txt dinâmico | 1 hora |

### 21.3 Geração do Sitemap (sitemap.xml)

#### Sitemap Index (Raiz)
```xml
<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
              xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <sitemap>
    <loc>https://example.com/sitemap-pt-BR.xml</loc>
    <lastmod>2025-01-15T10:30:00+00:00</lastmod>
  </sitemap>
  <sitemap>
    <loc>https://example.com/sitemap-en.xml</loc>
    <lastmod>2025-01-15T10:30:00+00:00</lastmod>
  </sitemap>
  <sitemap>
    <loc>https://example.com/sitemap-post.xml</loc>
    <lastmod>2025-01-15T10:30:00+00:00</lastmod>
  </sitemap>
</sitemapindex>
```

#### Sitemap por Locale (ex.: `sitemap-pt-BR.xml`)
```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>https://example.com/</loc>
    <lastmod>2025-01-15T10:30:00+00:00</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
    <xhtml:link rel="alternate" hreflang="pt-BR" href="https://example.com/" />
    <xhtml:link rel="alternate" hreflang="en" href="https://example.com/en/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="https://example.com/" />
  </url>
  <url>
    <loc>https://example.com/posts/meu-artigo</loc>
    <lastmod>2025-01-14T15:30:00+00:00</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
    <xhtml:link rel="alternate" hreflang="pt-BR" href="https://example.com/posts/meu-artigo" />
    <xhtml:link rel="alternate" hreflang="en" href="https://example.com/en/posts/meu-artigo" />
    <xhtml:link rel="alternate" hreflang="x-default" href="https://example.com/posts/meu-artigo" />
  </url>
</urlset>
```

### 21.4 hreflang (Internacionalização)

- **Obrigatório** para todos os 14 locales suportados
- **`xhtml:link rel="alternate" hreflang`** em cada `<url>`
- **`x-default`** aponta para locale padrão (`pt-BR`)
- **Locale na URL**: `/pt-BR/`, `/en/`, `/es-ES/`, etc.

### 21.5 Geração do Robots.txt

```txt
# robots.txt gerado automaticamente
User-agent: *
Allow: /

# Sitemaps
Sitemap: https://example.com/sitemap.xml
Sitemap: https://example.com/sitemap-pt-BR.xml
Sitemap: https://example.com/sitemap-en.xml
Sitemap: https://example.com/sitemap-post.xml

# Disallow admin
Disallow: /admin/
Disallow: /api/

# Crawl-delay (opcional)
Crawl-delay: 10

# Host (opcional)
Host: https://example.com
```

### 21.6 Configuração via Admin (Settings)

| Setting | Tipo | Descrição | Padrão |
|---------|------|-----------|--------|
| `seo.sitemap.enabled` | boolean | Habilita geração de sitemap | `true` |
| `seo.sitemap.changefreq_default` | select | Frequência padrão | `weekly` |
| `seo.sitemap.priority_home` | number | Prioridade home (0.0-1.0) | `1.0` |
| `seo.sitemap.priority_posts` | number | Prioridade posts | `0.8` |
| `seo.sitemap.priority_pages` | number | Prioridade páginas | `0.6` |
| `seo.sitemap.changefreq_posts` | select | Frequência posts | `weekly` |
| `seo.sitemap.changefreq_pages` | select | Frequência páginas | `monthly` |
| `seo.robots.enabled` | boolean | Habilita robots.txt | `true` |
| `seo.robots.crawl_delay` | number | Crawl delay (segundos) | `10` |
| `seo.robots.disallow_paths` | textarea | Paths proibidos (um por linha) | `/admin/\n/api/` |
| `seo.sitemap.exclude_types` | multiselect | Content types excluídos | `[]` |
| `seo.sitemap.exclude_slugs` | textarea | Slugs excluídos (um por linha) | `` |
| `seo.sitemap.max_urls_per_file` | number | Max URLs por arquivo sitemap | `50000` |

### 21.7 Job de Geração (pg-boss)

```typescript
// jobs/sitemap.ts
export const jobs = {
  'system.sitemap-generation': {
    schedule: '0 2 * * *', // Diário às 02:00
    handler: async (): Promise<void> => {
      await sitemapService.generateAll();
      await robotsService.generate();
      await pingSearchEngines();
    },
  },

  // Regeneração sob demanda (via Admin)
  'system.sitemap-regenerate': {
    schedule: null, // manual only
    handler: async (payload: { locale?: string; contentType?: string }): Promise<void> => {
      if (payload.locale) await sitemapService.generateLocale(payload.locale);
      else if (payload.contentType) await sitemapService.generateType(payload.contentType);
      else await sitemapService.generateAll();
      await robotsService.generate();
    },
  },
}
```

### 21.8 Ping para Search Engines

```typescript
async function pingSearchEngines(): Promise<void> {
  const sitemapUrl = `${getSiteUrl()}/sitemap.xml`;
  const engines = [
    `https://www.google.com/ping?sitemap=${encodeURIComponent(sitemapUrl)}`,
    `https://www.bing.com/ping?sitemap=${encodeURIComponent(sitemapUrl)}`,
  ];
  await Promise.all(engines.map(url => fetch(url).catch(() => {})));
}
```

### 21.9 Hreflang no HTML (Tema)

```tsx
// No <head> do layout do tema
<head>
  {alternateLocales.map(locale => (
    <link
      key={locale.code}
      rel="alternate"
      hreflang={locale.code}
      href={`${siteUrl}/${locale.code}${pathname}`}
    />
    )}
  <link rel="alternate" hreflang="x-default" href={`${siteUrl}/${defaultLocale}${pathname}`} />
</head>
```

### 21.10 Roteamento no Hono

```typescript
// server/routes/seo.ts
const seoRoutes = new Hono()
  .get('/sitemap.xml', async (c) => {
    const xml = await sitemapService.generateIndex();
    return c.body(xml, 200, { 'Content-Type': 'application/xml', 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' });
  })
  .get('/sitemap-:locale.xml', async (c) => {
    const locale = c.req.param('locale');
    const xml = await sitemapService.generateLocale(locale);
    return c.body(xml, 200, { 'Content-Type': 'application/xml', 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' });
  })
  .get('/sitemap-:type.xml', async (c) => {
    const type = c.req.param('type');
    const xml = await sitemapService.generateType(type);
    return c.body(xml, 200, { 'Content-Type': 'application/xml', 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' });
  })
  .get('/sitemap-:locale-:type.xml', async (c) => {
    const { locale, type } = c.req.param();
    const xml = await sitemapService.generateLocaleType(locale, type);
    return c.body(xml, 200, { 'Content-Type': 'application/xml', 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' });
  })
  .get('/robots.txt', async (c) => {
    const txt = await robotsService.generate();
    return c.body(txt, 200, { 'Content-Type': 'text/plain', 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' });
  })
  // Admin: configuração SEO (Seção 21.6)
  .get('/config', requirePermission('settings.view'), async (c) => {
    return c.json(await settingsService.getByPrefix('seo.'));
  })
  .put('/config', requirePermission('settings.edit'), async (c) => {
    const patch = await c.req.json();
    await settingsService.setByPrefix('seo.', patch);
    return c.json({ ok: true });
  });

app.route('/api/v1/seo', seoRoutes); // Para Admin
app.route('/', seoRoutes); // Público
```

### 21.11 Serviços (server/services/seo.ts)

```typescript
// server/services/seo.ts
export const sitemapService = {
  async generateAll(): Promise<void> {
    await Promise.all([
      this.generateIndex(),
      ...SUPPORTED_LOCALES.map(l => this.generateLocale(l)),
      ...CONTENT_TYPES.map(t => this.generateType(t)),
    );
  },

  async generateIndex(): Promise<string> { /* ... */ },
  async generateLocale(locale: string): Promise<string> { /* ... */ },
  async generateType(type: string): Promise<string> { /* ... */ },
  async generateLocaleType(locale: string, type: string): Promise<string> { /* ... */ },
};

export const robotsService = {
  async generate(): Promise<string> {
    const config = await settingsService.get('seo.robots');
    const sitemapUrl = `${getSiteUrl()}/sitemap.xml`;
    return `
# robots.txt gerado automaticamente
User-agent: *
Allow: /

Sitemap: ${sitemapUrl}
${config.disallow_paths?.split('\n').map(p => `Disallow: ${p.trim()}`).join('\n') || ''}

Crawl-delay: ${config.crawl_delay || 10}
Host: ${new URL(getSiteUrl()).host}
`;
  },
};
```

### 21.12 Cache Headers

| Endpoint | Cache-Control |
|----------|---------------|
| `/sitemap.xml` | `public, max-age=3600, stale-while-revalidate=86400` |
| `/sitemap-*.xml` | `public, max-age=3600, stale-while-revalidate=86400` |
| `/robots.txt` | `public, max-age=3600, stale-while-revalidate=86400` |

### 21.13 Regras de Negócio

1. **Sempre gere sitemap index** — mesmo com 1 locale
2. **Máximo 50.000 URLs por arquivo** — split automático
3. **`lastmod` = `content.updated_at`** — atualiza automaticamente
4. **`hreflang` obrigatório** — todos os 14 locales em cada URL
5. **`x-default` = locale padrão** (`pt-BR`)
6. **Robots.txt dinâmico** — lê config do Admin
7. **Cache 1 hora + stale-while-revalidate 24h**
8. **Job diário 02:00 + regeneração sob demanda via Admin**
9. **Ping automático** Google/Bing após geração
10. **Exclusão por content type / slug** configurável no Admin
11. **Logs de geração** no sistema de logs (Seção 15)

---

## 22. Core Hooks & Schema Extensions — Extensibilidade Nativa

Para habilitar funcionalidades avançadas que **não podem ser 100% plugins**, o core expõe **hooks tipados** e **extensões de schema mínimas**. Plugins consomem esses contratos; o core permanece minimalista.

---

### 22.1 Revisions / Versioning (Histórico de Conteúdo)

#### Schema Extension
```sql
-- Nova tabela: content_revisions
CREATE TABLE content_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id UUID NOT NULL REFERENCES content(id) ON DELETE CASCADE,
  author_id UUID REFERENCES users(id),
  title VARCHAR(255),
  body JSONB,                    -- Snapshot completo do conteúdo
  meta JSONB,                    -- Campo meta serializado
  seo JSONB,                     -- SEO snapshot
  status VARCHAR(20),            -- DRAFT, PUBLISHED, etc.
  change_summary TEXT,           -- Resumo da alteração (manual ou auto)
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_content_revisions_content_id ON content_revisions(content_id);
CREATE INDEX idx_content_revisions_created_at ON content_revisions(created_at DESC);
```

#### Hook Contract
```typescript
// packages/cms/src/server/modules/content/hooks.ts

// Disparado APÓS create/update/publish/unpublish/delete
export interface ContentAfterChangeHook {
  event: 'created' | 'updated' | 'published' | 'unpublished' | 'deleted' | 'restored';
  contentId: string;
  before: ContentSnapshot | null;  // null para create
  after: ContentSnapshot | null;   // null para delete
  userId: string | null;
  meta?: Record<string, unknown>;
}

// Implementação no core
async function emitContentAfterChange(hook: ContentAfterChangeHook): Promise<void> {
  // 1. Cria revision se for update/publish/unpublish
  if (['updated', 'published', 'unpublished'].includes(hook.event)) {
    await createRevision({
      contentId: hook.contentId,
      authorId: hook.userId,
      title: hook.after.title,
      body: hook.after.body,
      meta: hook.after.meta,
      seo: hook.after.seo,
      status: hook.after.status,
      changeSummary: generateChangeSummary(hook.before, hook.after),
    });
  }
  
  // 2. Emite evento para plugins (webhooks, search index, etc.)
  eventBus.emit('content.changed', hook);
}
```

#### API de Revisions (Admin)
```typescript
// GET /api/v1/content/:id/revisions
// GET /api/v1/content/:id/revisions/:revisionId
// POST /api/v1/content/:id/revisions/:revisionId/restore
// GET /api/v1/content/:id/revisions/:revisionId/diff
```

#### Regras de Negócio
- **Auto-save**: A cada save no editor (debounce 2s), cria revision `auto-save` (não visível no histórico, só para recuperação)
- **Publish/Unpublish**: Sempre cria revision visível
- **Diff**: Comparação lado a lado (visual + JSON)
- **Retenção**: Configurável (padrão: 100 revisions/conteúdo)

---

### 22.2 Scheduled Publishing / Unpublishing (Agendamento Visual)

#### Conceito: **Zero Cron Strings** — UI com Inputs de Data/Hora

O usuário **nunca vê cron**. A UI oferece:

```tsx
// src/admin/components/scheduler/PublishScheduler.tsx

interface ScheduleConfig {
  // Modo: 'single' | 'range' | 'recurring'
  mode: 'single' | 'range' | 'recurring';
  
  // Publicação única ou início do range
  publishAt?: DateTime;          // Data/hora início

  // Range (publica + despublica)
  unpublishAt?: DateTime;        // Fim (opcional)
  
  // Recorrente (opcional, avançado)
  recurrence?: {
    frequency: 'daily' | 'weekly' | 'monthly';
    interval: number;            // a cada N
    daysOfWeek?: number[];       // 0=Dom...6=Sáb
    dayOfMonth?: number;         // 1-31
    endDate?: DateTime;          // Fim da recorrência
    maxOccurrences?: number;     // Limite de execuções
  };
}
```

#### UI no Editor de Conteúdo
```
┌─────────────────────────────────────────┐
│  📅 Publicação Programada               │
├─────────────────────────────────────────┤
│ Modo: [●] Publicar uma vez             │
│       [○] Intervalo (publicar + remover)│
│       [○] Recorrente                   │
├─────────────────────────────────────────┤
│ Publicar em:  [📅 2025-01-20] [🕐 09:00]│
│                                           │
│ [☐] Despublicar automaticamente         │
│     Em:      [📅 2025-02-20] [🕐 18:00] │
└─────────────────────────────────────────┘
```

#### Backend: Job Scheduler (pg-boss)

```typescript
// server/scheduler/publish-scheduler.ts

interface ScheduledPublishJob {
  contentId: string;
  scheduledAt: DateTime;        // UTC
  recurrence?: RecurrenceRule;  // null = once
  jobId: string;                // pg-boss job ID
}

export class PublishScheduler {
  private boss: Boss;
  
  // Agenda publicação única
  async schedulePublish(contentId: string, publishAt: DateTime): Promise<string> {
    const jobId = `publish_${contentId}_${publishAt.toMillis()}`;
    await this.boss.schedule('content.publish', 
      { contentId }, 
      { startAt: publishAt.toJSDate(), jobId });
    return jobId;
  }
  
  // Agenda despublicação
  async scheduleUnpublish(contentId: string, unpublishAt: DateTime): Promise<string> {
    const jobId = `unpublish_${contentId}_${unpublishAt.toMillis()}`;
    await this.boss.schedule('content.unpublish', 
      { contentId }, 
      { startAt: unpublishAt.toJSDate(), jobId });
    return jobId;
  }
  
  // Range: publica + despublica
  async scheduleRange(contentId: string, publishAt: DateTime, unpublishAt: DateTime) {
    await this.schedulePublish(contentId, publishAt);
    await this.scheduleUnpublish(contentId, unpublishAt);
  }
  
  // Recorrência (opcional)
  async scheduleRecurring(config: RecurringSchedule): Promise<string[]> {
    const jobIds: string[] = [];
    const occurrences = config.maxOccurrences || 100;
    
    for (let i = 0; i < occurrences; i++) {
      const publishAt = this.calculateNextOccurrence(config, i);
      const unpublishAt = config.duration 
        ? publishAt.plus(config.duration) 
        : null;
      
      const pubId = await this.schedulePublish(contentId, publishAt);
      jobIds.push(pubId);
      
      if (unpublishAt) {
        const unpubId = await this.scheduleUnpublish(contentId, unpublishAt);
        jobIds.push(unpubId);
      }
      
      if (config.endDate && publishAt > config.endDate) break;
    }
    return jobIds;
  }
  
  // Cancelar agendamento
  async cancelScheduled(contentId: string): Promise<void> {
    for (const name of ['content.publish', 'content.unpublish']) {
      const jobs = await this.boss.getJobsByName(name);
      for (const job of jobs.filter(j => j.data.contentId === contentId)) {
        await this.boss.cancel(job.id);
      }
    }
  }
}
```

#### pg-boss Job Handler

```typescript
// jobs/content-publish.ts
export const jobs = {
  'content.publish': {
    handler: async ({ contentId }: { contentId: string }) => {
      const content = await contentService.getById(contentId);
      if (!content) throw new Error(`Content ${contentId} not found`);
      
      await contentService.publish(contentId);
      // Hook: content.afterPublish
    },
  },
  'content.unpublish': {
    handler: async ({ contentId }: { contentId: string }) => {
      const content = await contentService.getById(contentId);
      if (!content) throw new Error(`Content ${contentId} not found`);
      
      await contentService.unpublish(contentId);
      // Hook: content.afterUnpublish
    },
  },
};
```

#### Admin UI: Gerenciador de Agendamentos
```
Admin → Conteúdo → [Artigo] → Aba "Agendamento"
┌────────────────────────────────────────────────────┐
│ 📅 Próximas execuções agendadas                    │
├────────────────────────────────────────────────────┤
│ 📅 2025-01-20 09:00  → Publicar      [Cancelar]  │
│ 📅 2025-02-15 18:00  → Despublicar   [Cancelar]  │
├────────────────────────────────────────────────────┤
│ [+ Agendar Publicação]  [+ Agendar Despublicação] │
│ [+ Criar Intervalo]     [+ Agendar Recorrente]    │
└────────────────────────────────────────────────────┘
```

---

### 22.3 Preview / Draft Mode (Modo Visualização)

#### Conceito
- **Draft**: Status `DRAFT` — só visível no Admin/Editor
- **Preview Token**: URL pública temporária (`/preview/:token`) que renderiza o draft
- **Draft Mode**: Frontend detecta o token pela rota `/preview/:token`, pela query `?preview=<token>` ou pelo header `X-Preview-Token`
- **Classe CSS**: `<body class="preview-mode">` durante a visualização
- **Armazenamento do token**: Redis com *fallback* para a tabela `sessions` (ambiente sem Redis)

#### Core Resolution
```typescript
// server/routes/content.ts

// GET /api/v1/content/:id?preview=true  (sessão logada)
// GET /api/v1/content/:id?preview=<token>  (token público)
// GET /preview/:token  (rota pública → resolve token)

async function getContentWithPreview(c: Context) {
  const { id, preview } = c.req.query();
  const pathToken = c.req.param('token'); // rota /preview/:token
  const token = pathToken
    || (preview && preview !== 'true' ? preview : undefined)
    || c.req.header('X-Preview-Token');
  
  const content = await contentService.getById(id);
  if (!content) throw new NotFoundError();
  
  // Token válido → retorna DRAFT (o token é a autenticação, escopado ao contentId)
  if (token) {
    const valid = await verifyPreviewToken(token);
    if (!valid) throw new ForbiddenError('Invalid preview token');
    return { ...content, status: 'DRAFT', isPreview: true };
  }
  
  // preview=true via sessão: autor OU role editor/admin
  if (preview === 'true') {
    const user = c.get('user');
    if (!user || (!user.roles.includes('editor') && content.authorId !== user.id)) {
      throw new ForbiddenError('Cannot preview this content');
    }
    return { ...content, status: 'DRAFT', isPreview: true };
  }
  
  // Produção: só PUBLISHED
  if (content.status !== 'PUBLISHED') {
    throw new NotFoundError();
  }
  return content;
}
```

#### Preview Token (Admin)
```typescript
// Admin → Conteúdo → [Artigo] → [Visualizar] → Gera token
// Gera: /preview/abc123xyz (válido 30 min, uso único ou multi-use)

async function createPreviewToken(contentId: string, userId: string, ttlMinutes = 30): Promise<string> {
  const token = randomBytes(16).toString('hex');
  const payload = JSON.stringify({ contentId, userId });
  if (redis) {
    await redis.setex(`preview:${token}`, ttlMinutes * 60, payload);
  } else {
    // Fallback sem Redis: tabela sessions (mesmo TTL)
    await db.insert(sessions).values({ token: `preview:${token}`, data: payload, expiresAt: DateTime.now().plus({ minutes: ttlMinutes }) });
  }
  return `${getSiteUrl()}/preview/${token}`;
}
```

#### Frontend (Tema) - Draft Mode
```tsx
// src/hooks/useDraftMode.ts
export function useDraftMode() {
  const [isDraft, setIsDraft] = useState(false);
  const [previewToken, setPreviewToken] = useState<string | null>(null);
  
  useEffect(() => {
    const pathMatch = window.location.pathname.match(/^\/preview\/(.+)$/);
    const params = new URLSearchParams(window.location.search);
    const token = pathMatch?.[1] || params.get('preview');
    if (token) {
      setPreviewToken(token);
      setIsDraft(true);
      document.body.classList.add('preview-mode');
    }
  }, []);
  
  return { isDraft, previewToken };
}

// Uso no tema
export function Post({ data }) {
  const { isDraft } = useDraftMode();
  
  return (
    <article className={isDraft ? 'preview-mode' : ''}>
      {isDraft && <div className="draft-badge">🔒 Modo Visualização (Rascunho)</div>}
      <h1>{data.page.title}</h1>
      <div dangerouslySetInnerHTML={{ __html: data.page.body }} />
    </article>
  );
}
```

#### Admin: Gerar Preview
```
Admin → Conteúdo → [Artigo] → [🔍 Visualizar] 
→ Abre nova aba: /preview/abc123...
→ Badge "🔒 Modo Visualização" no topo
```

---

### 22.4 Multi-language Content (Conteúdo Multi-idioma)

#### Schema Extension
```sql
-- Colunas adicionais em content
ALTER TABLE content ADD COLUMN locale VARCHAR(10) DEFAULT 'pt-BR';
ALTER TABLE content ADD COLUMN translation_of UUID REFERENCES content(id);
CREATE UNIQUE INDEX idx_content_translation ON content(translation_of, locale) 
  WHERE translation_of IS NOT NULL;
```

#### Estrutura de Tradução
```
Content (Original: pt-BR)
├── translation_of: NULL
├── locale: 'pt-BR'
└── Translations:
    ├── Content (en)     → translation_of = UUID(original), locale: 'en'
    ├── Content (es-ES)  → translation_of = UUID(original), locale: 'es-ES'
    └── Content (ar-SA)  → translation_of = UUID(original), locale: 'ar-SA' (RTL)
```

#### API
```typescript
// GET /api/v1/content/:id/translations
// POST /api/v1/content/:id/translations { locale: 'en' }
// GET /api/v1/content/:id/translations/:locale
// PUT /api/v1/content/:id/translations/:locale
// DELETE /api/v1/content/:id/translations/:locale
```

#### Admin UI
```
Admin → Conteúdo → [Artigo] → Aba "Traduções"
┌────────────────────────────────────────────────────┐
│ 🌐 Traduções Disponíveis                          │
├────────────────────────────────────────────────────┤
│ 🇧🇷 Português (Original)      ✓  [Editar]        │
│ 🇺🇸 English                   ○  [Criar]         │
│ 🇪🇸 Español                   ○  [Criar]         │
│ 🇸🇦 العربية (RTL)             ○  [Criar]         │
├────────────────────────────────────────────────────┤
│ [+ Adicionar Tradução]                              │
└────────────────────────────────────────────────────┘
```

#### Frontend (Tema) - Seletor de Idioma
```tsx
// src/components/LanguageSwitcher.tsx
export function LanguageSwitcher({ currentLocale, translations }) {
  return (
    <select 
      value={currentLocale} 
      onChange={e => window.location.href = `/${e.target.value}${window.location.pathname}`}
    >
      {SUPPORTED_LOCALES.map(locale => (
        <option key={locale.code} value={locale.code}>
          {locale.flag} {locale.name}
        </option>
      ))}
    </select>
  );
}

// URL pattern: /{locale}/posts/meu-artigo
// Middleware no tema detecta locale da URL
```

---

### 22.5 Collaborative Editing (Edição Colaborativa em Tempo Real)

#### Arquitetura: WebSocket + Yjs (CRDT)

```typescript
// server/websocket/collab.ts
import { WebSocketServer } from 'ws';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

const docMap = new Map<string, Y.Doc>();

export function setupCollabServer(wss: WebSocketServer) {
  wss.on('connection', (ws, req) => {
    const contentId = new URL(req.url, 'http://localhost').searchParams.get('contentId');
    const userId = req.headers['x-user-id'];
    
    if (!contentId || !userId) {
      ws.close(4001, 'Missing contentId or userId');
      return;
    }
    
    let doc = docMap.get(contentId);
    if (!doc) {
      doc = new Y.Doc();
      docMap.set(contentId, doc);
    }
    
    const provider = new WebsocketProvider(
      `ws://${req.headers.host}/collab/${contentId}`,
      contentId,
      doc,
      { connect: false }
    );
    
    // Awareness (cursor, seleção, usuário)
    provider.awareness.setLocalStateField('user', {
      id: userId,
      name: getUserName(userId),
      color: generateUserColor(userId),
      cursor: null,
      selection: null,
    });
    
    provider.awareness.on('change', () => {
      // Broadcast awareness to other clients
    });
    
    ws.on('close', () => {
      provider.destroy();
      // Cleanup se último usuário
    });
  });
}
```

#### Frontend (Editor)
```tsx
// src/hooks/useCollaborativeEditor.ts
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { yProseMirror } from 'y-prosemirror';

export function useCollaborativeEditor(contentId: string) {
  const [doc, setDoc] = useState<Y.Doc | null>(null);
  const [provider, setProvider] = useState<WebsocketProvider | null>(null);
  const [awareness, setAwareness] = useState<any[]>([]);
  
  useEffect(() => {
    const ydoc = new Y.Doc();
    const provider = new WebsocketProvider(
      `${import.meta.env.VITE_WS_URL}/collab/${contentId}`,
      contentId,
      ydoc
    );
    
    setDoc(ydoc);
    setProvider(provider);
    
    // Awareness (cursores, seleções)
    provider.awareness.on('change', () => {
      const states = Array.from(provider.awareness.getStates().values());
      setAwareness(states.filter(s => s.user));
    });
    
    return () => provider.destroy();
  }, [contentId]);
  
  return { doc, provider, awareness };
}

// Uso no Editor
export function CollaborativeEditor({ contentId }) {
  const { doc, awareness } = useCollaborativeEditor(contentId);
  
  return (
    <Editor
      extensions={[
        Collaboration.configure({ document: doc }),
        // ... outras extensões
      ]}
    >
      <AwarenessCursors awareness={awareness} />
    </Editor>
  );
}
```

#### Admin: Ativar Colaboração
```
Admin → Conteúdo → [Artigo] → Aba "Colaboração"
┌────────────────────────────────────────────┐
│ 👥 Edição Colaborativa                      │
├────────────────────────────────────────────┤
│ [✓] Habilitar edição em tempo real         │
│                                            │
│ Usuários online: 3                         │
│ 🟢 João Silva (editando)                   │
│ 🔵 Maria Santos (visualizando)             │
│ 🟡 Pedro Costa (selecionando)              │
└────────────────────────────────────────────┘
```

---

### 22.6 Resumo: Core Hooks Necessários

| Feature | Schema | Hook | Job | Admin UI |
|---------|--------|------|-----|----------|
| **Revisions** | `content_revisions` table | `content.afterUpdate`, `content.afterPublish`, `content.afterDelete` | — | Aba "Histórico" + Diff + Restore |
| **Scheduling** | — | `content.beforePublish`, `content.afterPublish`, `content.afterUnpublish` | `content.publish`, `content.unpublish` (pg-boss) | Aba "Agendamento" (date/time inputs) |
| **Preview/Draft** | preview tokens (Redis → `sessions`) | `content.beforePreview` | — | Botão "Visualizar" + token URL |
| **Multi-lang** | `content.locale`, `content.translation_of` | `content.afterTranslate` | — | Aba "Traduções" |
| **Collab Editing** | — | `content.beforeCollab`, `content.afterCollab` | WebSocket server | Aba "Colaboração" |

---

## 23. Considerações de Segurança

| Feature | Medida |
|---------|--------|
| **Revisions** | Acesso apenas autor/editor/admin; sanitização de HTML |
| **Scheduling** | Validação de datas futuras; rate limit agendamentos |
| **Preview** | Token JWT curto (30 min), uso único ou multi-use, scope limitado |
| **Multi-lang** | Validação de locale suportado; fallback graceful |
| **Collab** | WebSocket auth via JWT; awareness sanitizado; rate limit msgs |

---

## 24. Considerações de Performance

| Feature | Otimização |
|---------|------------|
| **Revisions** | Índice `content_id + created_at DESC`; limitar 100/conteúdo; archive antigo |
| **Scheduling** | Índice `scheduled_at` em jobs; batch processing |
| **Preview** | Token curto (30 min); cache de preview renderizado (5 min) |
| **Multi-lang** | Índice `translation_of + locale`; eager load translations |
| **Collab** | Yjs binary encoding; awareness throttling (50ms); presence cleanup |

---

## 25. Resumo de Módulos

| Módulo | Responsabilidade |
|--------|------------------|
| Auth | Login, logout, refresh, CSRF, sessão |
| Users | CRUD de usuários, papéis, permissões |
| Content | Content types, CRUD, status, SEO, **Revisions, Scheduling, Preview, i18n, Collab** |
| Media | Upload, lista, metadados, armazenamento, **Storage Drivers** |
| Taxonomy | Categorias, tags, termos |
| Menus | Estrutura de navegação |
| Comments | Moderação, status, aprovação |
| Options | Configurações chave-valor (JSONB) |
| Field Types | Field groups, regras de localização, JSON Schema |
| Themes | Ativação, configuração, preview |
| Plugins | Instalação, ativação, slots declarativos |
| Webhooks | Eventos, disparo assíncrono |
| API Keys | Chaves para clientes externos |
| Audit Logs | Rastreamento de ações |
| Dashboard | Widgets, atividade, notificações |
| Editor | Rich text, flexible content, blocos, **Collab** |
| Cache | Tag-based invalidation |
| Jobs | Filas e jobs recorrentes, **Sitemap**, **Publish Scheduler**, **Migration** |
| **Core Hooks** | **Revisions, Scheduling, Preview, i18n, Collab** |

---

## 26. Próximos Passos de Implementação

### Fase 1: Core Foundation (2-3 semanas)
1. Schema `content_revisions` + migration
2. Hook `content.afterUpdate` → auto-revision
3. Hook `content.afterPublish` → revision + event
4. Job scheduler `content.publish/unpublish` (pg-boss)

### Fase 2: Scheduling & Preview (2-3 semanas)
1. UI Agendamento (date/time inputs, range, recorrência)
2. Job scheduler integration (pg-boss)
3. Preview token system + Draft mode frontend
4. Admin UI: Aba "Agendamento" + "Visualizar"

### Fase 3: Multi-lang (2-3 semanas)
1. Schema `locale` + `translation_of`
2. Admin "Traduções" tab
3. URL locale detection

### Fase 4: Collaborative Editing (3-4 semanas)
1. WebSocket server + Yjs integration
2. Admin "Colaboração" tab
3. Frontend: y-prosemirror + y-websocket
4. Awareness (cursors, selections)

---

*Fim da especificação.*
