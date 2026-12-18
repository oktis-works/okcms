# Plano de Implementação — Migrations Próprias do Drizzle (v2.5.2)

**Branch:** `release/v2.5.2`  
**Produto:** `@oktis-works/okcms` (pacote instalado, camada de desenvolvimento do CMS)  
**Objetivo:** Substituir o uso de `drizzle-kit push` por migrations versionadas nativas do Drizzle (`generate` + `migrate`) para evitar avisos destrutivos e desalinhamento de schema entre desenvolvimento e consumidores.

---

## 1. Contexto e Problema

Atualmente o fluxo `okcms dev` / `dev:all` executa `drizzle-kit push`:

- Lê o schema TypeScript e cria **todas as tabelas de uma vez** no banco vazio.
- **Não grava** na tabela de controle de migrações (`__drizzle_migrations` / `drizzle/meta/_journal.json`).
- Como resultado, na segunda execução o OkCMS consulta o `_journal.json`, não encontra as migrations `0004`, `0005`, etc. registradas, e tenta aplicá-las novamente — agora com `DROP TABLE` / `DROP COLUMN`, gerando o aviso:

```
⚠️  WARNING: Destructive migrations detected!
   - 0004_field_group_fields.sql
   - 0005_media_drop_file_path.sql
```

O pacote já possui migrations versionadas em `packages/cms/drizzle/` (0000–0010) com `meta/_journal.json`, mas o fluxo de execução não as utiliza corretamente.

---

## 2. Estado Atual (mapeado)

| Arquivo/Diretório | Conteúdo |
|---|---|
| `packages/cms/drizzle.config.ts` | Config do Drizzle. Aponta schema para `dist/server/db/schema.js`, `out` para `drizzle`, dialect `postgresql`. |
| `packages/cms/drizzle/` | Migrations SQL versionadas: `0000` a `0010`. |
| `packages/cms/drizzle/meta/_journal.json` | Controle de versão do Drizzle (índice até `0009_field_type_extension_columns`). **Faltam:** `0008_drop_blocks`, `0009_add_field_type_extension_columns`, `0010_customer_auth`. |
| `packages/cms/src/server/db/schema.ts` | Schema TypeScript fonte. |
| `packages/cms/package.json` | Script `migrate`: `bun run src/cli/index.ts migrate`. |

---

## 3. Escopo da v2.5.2

### Fora de escopo (não fazer nesta release)
- Não reescrever o schema TypeScript.
- Não alterar o `drizzle.config.ts` (já está correto para o pacote publicado).
- Não adicionar novas migrations SQL (a menos que haja mudança de schema).

### Dentro de escopo
1. **Baseline inicial criada** (`0011_baseline_initial.sql` + `_journal.json` redefinido) — **concluído**.
2. **Ajustar o script CLI de `migrate`** para rodar `drizzle-kit migrate` em vez de `push` quando já existem migrations versionadas.
3. **Garantir build do schema** (`dist/server/db/schema.js`) antes de aplicar migrations, pois o `drizzle.config.ts` lê do `dist/`.
4. **Adicionar detecção de banco vazio vs existente** para decidir entre `push` (primeira instalação, banco totalmente vazio) e `migrate` (banco já possui tabelas / controle de versão).
5. **Atualizar documentação** (`MIGRATION.md`, `CHANGELOG.md`, `API.md` se necessário).

---

## 4. Passos de Implementação

### 4.0 Baseline inicial criada (concluído)

Foi criado o arquivo `packages/cms/drizzle/0011_baseline_initial.sql` contendo o dump completo do schema atual do banco (45 tabelas públicas + 10 enums + índices + foreign keys + tabelas do pgboss), gerado via `pg_dump --schema-only`.

O `packages/cms/drizzle/meta/_journal.json` foi redefinido para registrar apenas esta baseline como a migração inicial única (`0011_baseline_initial`, versão 11).

Isso significa que:
- Qualquer banco zerado que aplicar esta baseline ficará sincronizado com o estado atual do schema.
- Não há mais necessidade de aplicar as migrations antigas `0000`–`0010` individualmente.
- O aviso destrutivo de `0004` e `0005` deixa de aparecer porque o controle de versão agora começa na `0011`.

Os arquivos antigos `0000_green_ogun.sql` a `0010_customer_auth.sql` permanecem no diretório como histórico, mas não são mais referenciados pelo `_journal.json`.

### 4.1 Inspecionar o CLI de migrate
Ler `packages/cms/src/cli/index.ts` (ou o arquivo que implementa o comando `migrate`) para confirmar se chama `drizzle-kit push` ou `drizzle-kit migrate`.

### 4.2 Alterar o comando `migrate`
Substituir a invocação de `drizzle-kit push` por `drizzle-kit migrate` no script CLI. Exemplo de comportamento desejado:

```bash
# No pacote publicado, a partir do diretório do consumidor:
drizzle-kit migrate
```

Isso aplica apenas as migrations pendentes conforme o `_journal.json`, sem dropar tabelas já existentes.

### 4.3 Garantir build antes de migrar
O `drizzle.config.ts` aponta para `dist/server/db/schema.js`. Antes de rodar `migrate`, o schema deve ser buildado:

```bash
bun run build            # gera dist/
drizzle-kit migrate      # aplica migrations pendentes
```

Ajustar o script `migrate` no `package.json` ou no CLI para encadear build + migrate.

### 4.4 Sincronizar `_journal.json`
Verificar quais migrations SQL existem em `packages/cms/drizzle/` e garantir que todas estejam registradas no `_journal.json`:

- `0008_drop_blocks.sql` — ausente no journal
- `0009_add_field_type_extension_columns.sql` — presente como `0009_field_type_extension_columns` (nome divergente)
- `0010_customer_auth.sql` — ausente no journal

Criar entradas faltantes no `_journal.json` seguindo o formato existente.

### 4.5 Lógica de banco vazio vs existente
No fluxo `dev:all` / `dev`:

```
se banco vazio (sem tabelas):
    rodar drizzle-kit push (cria tudo do zero)
    marcar migrations como aplicadas no _journal.json
senão:
    rodar drizzle-kit migrate (aplica apenas pendentes)
```

Isso evita o aviso destrutivo em ambientes onde o banco já foi inicializado.

---

## 5. Testes

- [ ] Rodar `bun run dev:all` em banco zerado: deve criar tabelas via `push` sem aviso destrutivo.
- [ ] Rodar `bun run dev:all` novamente (banco já populado): deve usar `migrate` e **não** exibir aviso de `DROP`.
- [ ] Verificar que `packages/cms/drizzle/meta/_journal.json` reflete todas as migrations aplicadas.
- [ ] Rodar `bun run typecheck` e `bun run test` para garantir regressão zero.
- [ ] (Opcional) Simular ambiente de consumidor: instalar o pacote em projeto teste e rodar migrate.

---

## 6. Documentação e Release

- Atualizar `MIGRATION.md` com o novo fluxo de migrations do Drizzle.
- Atualizar `CHANGELOG.md` com a entrada da v2.5.2 (feat: migrations nativas do Drizzle).
- Verificar `API.md` se houver menção a comandos de banco.
- Bump de versão para `2.5.2` em:
  - `packages/create-okcms/package.json`
  - `packages/cms/package.json`
  - `packages/cms/admin/package.json`
  - root `package.json`
  (seguir `scripts/verify-release.sh` antes de merge em `main`)

---

## 7. Riscos e Mitigação

| Risco | Mitigação |
|---|---|
| `drizzle-kit migrate` falhar se schema do `dist/` estiver desatualizado | Encadear `build` antes de `migrate` no script CLI |
| `_journal.json` inconsistente com arquivos SQL | Sincronizar manualmente antes do release; adicionar validação no CI |
| Dados perdidos se `push` for rodado em banco com dados | Usar `migrate` como padrão; `push` apenas em banco vazio detectado |
| Consumidor tem banco antigo sem `_journal` | Detectar ausência de tabelas de controle e oferecer caminho seguro (backup + migrate) |

---

## 8. Checklist de Conclusão

- [x] Branch `release/v2.5.2` criada a partir de `main` (feito)
- [x] Todas as branches `release/` antigas removidas local e remoto (feito)
- [x] Baseline inicial criada (`0011_baseline_initial.sql` + `_journal.json` redefinido)
- [ ] CLI de migrate ajustado para `drizzle-kit migrate`
- [ ] Build do schema encadeado antes do migrate
- [ ] Detecção de banco vazio vs existente implementada
- [ ] Testes de dev:all em banco zerado e existente passando (sem aviso destrutivo)
- [ ] `typecheck` e `test` passando
- [ ] `CHANGELOG.md` atualizado
- [ ] Versão bumpada para 2.5.2 em todos os `package.json`
- [ ] `scripts/verify-release.sh` executado com sucesso
- [ ] PR aberto e merge via PR (não push direto em `main`)
