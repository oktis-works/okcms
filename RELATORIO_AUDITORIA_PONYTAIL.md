# Plano de Auditoria e Unificação — OkCMS (versão 2, após observações)

**Repositório:** proposal-cms-dev (OkCMS)
**Data:** 19/12/2026
**Branch de trabalho:** `release/v2.6.2` (a criar a partir de `main` atualizada)
**Alterações feitas no código:** nenhuma. Este documento é apenas plano de trabalho.

---

## Contexto

O usuário solicitou uma varredura completa do sistema para encontrar funcionalidades paralelas que possam ser unificadas ou abandonadas porque já existem outras. O grafo do graphify já existe em `graphify-out/` (build do commit `d0545f67`). O relatório inicial gerou 15 achados; após as observações do usuário, este plano foi reavaliado e enxuto.

**Decisão estrutural fundamental (do usuário):**
- O novo sistema de tradução é **banco de dados completo** (`locale_strings` via `i18n-service.ts`). **Não usamos mais JSON de translate.**
- Os **themes são first source** (fontes primárias), customizados e diferentes entre si. Não são cópias geradas a partir de templates. Cada theme fica individual.
- `theme-sdk` **não é o core** e **não deve exportar nada para o CMS**. As exportações de utilitários compartilhados (`cn`, `formatDate`, etc.) devem sair do **centro CMS (core)** e ir para o `theme-sdk` e para os outros locais que as usam. **Não deve sair do admin.**
- `packages/plugins/customer-auth/` não tem `package.json` → **não é publicável no npm** → é pacote interno. Fica com o `plugin.json` ali. A cópia em `packages/cms/plugins/customer-auth/plugin.json` deve ser removida.

---

## Achados reavaliados (números mantidos do plano anterior para rastreabilidade)

### Must fix

**1. `compare-locales.mjs` e `check-locale-keys.mjs` (raiz) — código morto, remover**
- **O que é:** Dois scripts na raiz que verificam traduções lendo `packages/cms/src/server/i18n/locales/en.json` e arquivos `xx.json` ao lado.
- **Avaliação (ponto 1 + 9 do usuário):** Esse diretório não existe. As strings de i18n vivem no banco (`locale_strings`). Como já houve a atualização para o novo sistema de translate no banco, esses scripts são **código morto**. Não fazem sentido integrá-los ao banco — não há JSON legado de translate para comparar. **Remover os dois scripts.** (O ponto 9, sobre a `flatten()` duplicada entre eles, some junto com a remoção dos dois scripts.)
- **Fix:** `rm scripts/compare-locales.mjs scripts/check-locale-keys.mjs`
- **Se pular:** Scripts quebrados que aparentam funcionar mas sempre dão erro; falsa sensação de cobertura de tradução.

---

### Should fix

**2. Utilitários duplicados (`cn`, `formatDate`, `formatDateTime`, etc.) — centralizar no core CMS**
- **O que é:** `cn()` existe em 6 locais; `formatDate()` em 5+; `formatDateTime()` em 3 cópias idênticas. Estão espalhados por `admin/src/lib/utils.ts`, temas, `theme-sdk` e templates.
- **Avaliação (pontos 3 + 4 do usuário):** `theme-sdk` **não é o core** e não deve exportar para o CMS. O fluxo correto é: **CMS core (centro) → theme-sdk → temas e admin.** Nenhum desses utilitários deve ser exportado a partir do `admin`. O `admin` deve importar do core, não exportar para o core nem para o theme-sdk.
- **Fix:** Criar/usar um módulo de utilitários compartilhados no núcleo do CMS (`packages/cms/src/lib/` ou similar) e fazer `theme-sdk`, `admin` e temas importarem dele. Remover as cópias do `admin` e dos temas. O `theme-sdk` consome do core, não expõe para o core.
- **Se pular:** Utilitários divergem entre admin, temas e theme-sdk; comportamento inconsistente de classes CSS e datas.

**3. `packages/cms/plugins/customer-auth/plugin.json` — cópia duplicada, remover**
- **Avaliação (ponto 5 do usuário):** `packages/plugins/customer-auth/` não tem `package.json` → não é publicável no npm → é pacote interno. Mantemos o `plugin.json` em `packages/plugins/customer-auth/`. A cópia idêntica em `packages/cms/plugins/customer-auth/plugin.json` é redundante e deve ser removida.
- **Fix:** `rm packages/cms/plugins/customer-auth/plugin.json`
- **Se pular:** Duas fontes da verdade para o mesmo manifesto de plugin.

**4. Locales JSON de tema (`en.json`) — eliminar vestígios de legado, usar banco**
- **O que é:** `default/locales/en.json` (494 linhas), `template/theme/locales/en.json` (490 linhas), `blog/locales/en.json`, `ecommerce/locales/en.json`.
- **Avaliação (pontos 10 + 11 do usuário):** O novo sistema de translate é o banco de dados completo. **Não usamos mais JSON de translate.** Os 3 temas (blog, default, ecommerce) devem funcionar com o novo sistema no banco. Não deve restar nenhum vestígio de legado de translate (arquivos JSON de locale) nos temas. A leitura via `importNamespaceFromDirectory()` (JSON de disco) deve ser descontinuada/removida para os temas.
- **Fix:** Remover `locales/en.json` de `themes/blog`, `themes/default`, `themes/ecommerce` (e do template de theme se não for mais usado). Garantir que os temas carreguem strings via `loadTranslationCatalog`/`i18n-service` do banco.
- **Se pular:** Traduções vivem em dois lugares (banco + JSON); risco de divergência entre admin (banco) e tema público (JSON legado).

**5. `tsconfig.json` dos 3 temas — manter individuais**
- **Avaliação (ponto 12 do usuário):** `blog`, `default` e `ecommerce` têm `tsconfig.json` individuais. O usuário quer que eles **fiquem individuais mesmo**, não unificados em um base compartilhado. Cada theme é first source e customizado.
- **Fix:** Nenhuma ação de unificação. Manter como estão.
- **Se pular:** — (não há ação)

---

### Nice to have (reavaliado, sem ação obrigatória)

**6. `App.tsx` / `Archive.tsx` múltiplos — não remover (themes são first source)**
- **Avaliação (pontos 6 + 7 + 8 do usuário):** Os themes são **diferentes, serados (customizados) e first source**. Não são cópias geradas a partir de templates do `create-okcms`. Portanto **não** devemos tratar `App.tsx`/`Archive.tsx` como cópias a serem eliminadas nem gerar temas a partir de templates. Cada theme mantém seus próprios arquivos.
- **Fix:** Nenhuma ação.

**7. `.oxlintrc.json` múltiplos — verificar existência física antes de qualquer ação**
- O grafo detectou comunidades separadas, mas `glob` no momento da auditoria não encontrou arquivos físicos (pode ter sido removido depois da construção do grafo). Verificar se existem antes de propor unificação.
- **Fix:** Verificar existência; se existirem e forem iguais, unificar. Caso contrário, sem ação.

**8. Storage drivers — já unificados, não há ação**
- `LocalStorageDriver`, `S3StorageDriver`, `GCSStorageDriver`, `AzureStorageDriver` estão num único arquivo (`packages/cms/src/server/services/storage.ts`) com interface `StorageDriver` e `StorageService`. Bem feito.

**9. i18n rotas vs serviço — já separados, não há ação**
- `i18n.ts` (rotas Hono) importa de `i18n-service.ts` (lógica). Separação limpa.

---

## Resumo do que será feito (plano de execução)

| # | Item | Ação | Linhas aproximadas que somem |
|---|------|------|------------------------------|
| 1 | `compare-locales.mjs` + `check-locale-keys.mjs` | Remover os dois (código morto, caminho inexistente) | ~115 |
| 2 | Utilitários `cn`, `formatDate`, `formatDateTime` duplicados | Centralizar no core CMS; `theme-sdk` consome do core; admin importa do core; remover cópias de admin e temas | ~95 |
| 3 | `packages/cms/plugins/customer-auth/plugin.json` | Remover cópia duplicada (manter em `packages/plugins/customer-auth/`, pacote interno) | 33 |
| 4 | Locales `en.json` dos temas (blog, default, ecommerce) | Remover JSON legado de translate; temas usam banco via `i18n-service` | ~500+ |
| 5 | `tsconfig.json` dos 3 temas | Manter individuais (sem ação) | 0 |
| 6 | `App.tsx` / `Archive.tsx` dos temas | Manter como estão (themes first source) | 0 |
| 7 | `.oxlintrc.json` | Verificar existência física; unificar só se existirem e forem iguais | — |
| 8 | Storage | Já unificado, sem ação | 0 |
| 9 | i18n rotas/serviço | Já separado, sem ação | 0 |

**Total estimado de linhas que somem:** ~700+ (dominado pelos JSON de locale removidos).

---

## O que não será feito (conforme observações do usuário)

- Não unificar `tsconfig.json` dos 3 temas (ficam individuais).
- Não remover `App.tsx`/`Archive.tsx` dos temas (são first source).
- Não gerar temas a partir de templates do `create-okcms`.
- Não fazer `theme-sdk` exportar para o CMS/core.
- Não fazer exportações saírem do `admin`.
- Não integrar `compare-locales.mjs`/`check-locale-keys.mjs` ao banco (são código morto, removem-se).
- Não manter JSON de translate nos temas (banco é a fonte completa).

---

## Próximos passos (após aprovação deste plano)

1. Criar branch `release/v2.6.2` a partir de `main` atualizada (`git pull` na main, depois `git checkout -b release/v2.6.2`).
2. Aplicar as remoções/alterações listadas acima, uma por uma.
3. Verificar se nada quebrou (typecheck dos pacotes afetados, testes de i18n, build dos temas).
4. Commit na branch `release/v2.6.2`.

---

**Não alterei nenhum arquivo de código-fonte ainda.** Este documento é o plano atualizado. Nada foi modificado no repositório além da criação deste próprio arquivo de relatório.
