## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.

## Language

- Write every git commit message in English.
- Write every code comment in English, including TODO/FIXME notes, JSDoc and inline explanations.
- User-facing copy (UI strings, translations, docs) keeps the language conventions of each file or product.

## Code language

- All code must be written in English: comments, identifiers, log messages, API errors, seed data, tests and hardcoded UI copy.
- The only exception is user-facing copy that goes through the translation system (`t()` keys and the locale files under `i18n`/`locales`), which is rendered in the language the user selects.
- Do not hardcode Portuguese (or any non-English) text in components, routes, jobs or scripts. Add a translation key when the text is user-facing, or write it in English otherwise.
- To audit without rescanning: `grep -rniE "[áàâãéêíóôõúüç]" src admin/src themes/default/src --include=*.ts --include=*.tsx | grep -vE "i18n|translations|locales"` and `grep -rnwE "Salvar|Cancelar|Excluir|Adicionar|Remover|Buscar|Publicar|Despublicar|Conteúdo|Usuário|Comentário|Título|Descrição|Criar|Novo|Nova|Nenhum|Configurações|Agendamento|Falha|Sucesso|Carregando|Selecionar|Voltar|Atualizar" src admin/src themes/default/src --include=*.ts --include=*.tsx`.

## Git identity

- Always author commits with the GitHub identity configured for this project (`git config user.name` / `git config user.email`), never with a CLI tool, agent or third-party bot identity.
- Keep commit messages short, in English, describing what changed.
- Do not add co-author, "generated with" or other attribution trailers to commits.

## Documentation

- Always update `CHANGELOG.md` when making changes to the system. Add a new version entry if this is a release, or add to the appropriate existing version section.
- Always verify if `README.md`, `THEME.md`, and `PLUGIN.md` need to be updated when changing features, routes, CLI commands, or plugin/theme architecture.
- When adding new CLI commands, update `packages/create-okcms/src/templates/base/package.json.hbs` and the corresponding `README.md` sections in all scaffold templates.
- When adding new API endpoints, update `API.md` and the corresponding `README.md` sections in all scaffold templates.
- All `.md` files in the scaffold templates (`packages/create-okcms/src/templates/base/` and each template folder) must be kept in sync with the root-level docs.

## Versionamento e publicação (create-okcms)

- Qualquer alteração em `packages/create-okcms` que precise ser publicada exige **bump de versão** no `packages/create-okcms/package.json` **antes** de qualquer `npm publish` ou merge em `main`. O npm rejeita versão duplicada (ex.: republicar `2.0.0` quando já existe).
- As versões de todos os pacotes publicados devem ficar **sempre sincronizadas**: `packages/create-okcms/package.json`, `packages/cms/package.json`, `packages/cms/admin/package.json` e o root `package.json` devem ter a mesma versão.
- Nunca pule o `sync-version`. Antes de publicar, rode `bun run sync-version --write` na raiz para alinhar todas as versões, depois commit e push em `main`.
- O workflow `.github/workflows/publish.yml` dispara automaticamente em `main` e publica via OIDC (não precisa logar no npm local). Ele roda `prepublishOnly` (`bun run build`) antes de publicar, gerando o `dist/` automaticamente.
- O `bin/create-okcms.js` importa `../dist/index.js`. Se o `dist` não existir no tarball publicado, o `bunx create-okcms` quebra com `ERR_MODULE_NOT_FOUND`. Sempre verifique que o `dist` está incluído antes de publicar.
