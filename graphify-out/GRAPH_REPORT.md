# Graph Report - proposal-cms-dev  (2026-12-12)

## Corpus Check
- 359 files · ~231,475 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 109 file(s) not represented in the graph (top: .map 70, .mmd 16, .hbs 12)
- WARNING: 109 of 471 files seen (23%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 3576 nodes · 7712 edges · 225 communities (124 shown, 101 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 501 edges (avg confidence: 0.98)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fdcd9fbe`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- PreviewTokenModal.tsx
- ContentEditPage.tsx
- schema.ts
- tr
- modules/api.ts
- ref_react
- page-data.ts
- modules/auth.ts
- PLUGIN.md — Guia Completo de Desenvolvimento de Plugins
- cms
- dependencies
- layout/Header.tsx
- cms/package.json
- jobs/index.ts
- cli/index.ts
- entry-client.tsx
- dependencies
- devDependencies
- steps
- devDependencies
- create-okcms/package.json
- plugin-sdk/index.ts
- steps
- services/storage.ts
- FUNCIONALIDADES.md
- plugin-system.ts
- StorageService
- init.ts
- default/src/App.tsx
- component-registry.tsx
- MenusPage
- server/index.ts
- README.md
- compilerOptions
- ref_fs
- compilerOptions
- PLUGIN.md
- package.json
- Logger
- theme-sdk/index.ts
- content.ts
- .eslintrc.json
- {{projectName}}
- sync-version.ts
- compilerOptions
- THEME.md
- compilerOptions
- main.tsx
- scroll-area.tsx
- compilerOptions
- Button
- scripts
- static.ts
- useToast.tsx
- S3StorageDriver
- BlockRenderer.tsx
- updates
- users.ts
- FailingDriver
- {{projectName}}
- {{projectName}}
- THEME.md — Guia Completo de Desenvolvimento de Temas
- etag@^2.0.0
- providers/ThemeProvider.tsx
- CLI.md
- useToast.d.ts
- exports
- VERSIONING.md
- CONTRIBUTING.md
- .oxlintrc.json
- admin/.oxlintrc.json
- AuthProvider.tsx
- useSettings.tsx
- THEME.md — Guia Completo de Desenvolvimento de Temas
- compilerOptions
- FieldGroupsPage.tsx
- cms/.oxlintrc.json
- compilerOptions
- create-okcms/.oxlintrc.json
- sync-version.mjs
- THEME.md — Guia Completo de Desenvolvimento de Temas
- useDraftMode.tsx
- render.ts
- graphify_semantic_docs.py
- cn
- AuthProvider
- conditional-logic.ts
- paths
- create-okcms/tsconfig.json
- compilerOptions
- scripts
- THEME.md — Guia Completo de Desenvolvimento de Temas
- customer-auth/plugin.json
- CHANGELOG.md
- {{projectName}}
- TranslationProvider
- SlotWrapper
- theme/package.json
- cms/tsconfig.json
- Sidebar.tsx
- theme/src/App.tsx
- AGENTS.md
- docs/SECRETS_ROTATION.md
- theme/src/entry-server.tsx
- @radix-ui/react-avatar
- useDraftMode.d.ts
- plugin.json
- THEME.md — Guia Completo de Desenvolvimento de Temas
- theme-runtime.ts
- compilerOptions
- PLUGIN.md — Guia Completo de Desenvolvimento de Plugins
- compilerOptions
- plugin/package.json
- PLUGIN.md — Guia Completo de Desenvolvimento de Plugins
- compilerOptions
- compilerOptions
- PLUGIN.md — Guia Completo de Desenvolvimento de Plugins
- PLUGIN.md — Guia Completo de Desenvolvimento de Plugins
- admin
- AzureStorageDriver
- GCSStorageDriver
- Header.d.ts
- useTranslation.d.ts
- commander@^15.1.0
- LocalStorageDriver
- @hono/node-server@^2.1.11
- providers/LocaleProvider.tsx
- Blog Template
- flattenForReorder
- BlockRenderer
- i18n-translations.ts
- media.ts
- authMiddleware
- @radix-ui/react-checkbox
- prosemirror-state@^1.4.4
- send@^1.2.1
- @radix-ui/react-popover
- 14. Build e Deploy
- @types/ws@^8.18.2
- 14. Build e Deploy
- 14. Build e Deploy
- 14. Build e Deploy
- @tiptap/extension-task-list@^3.35.2
- 18. Boas Práticas
- @tiptap/extension-underline@^3.35.2
- 18. Boas Práticas
- negotiator@^1.1.0
- pg
- 18. Boas Práticas
- vitest.setup.ts
- cmdk@^1.1.1
- @radix-ui/react-context-menu@^2.4.4
- @radix-ui/react-radio-group@^1.5.4
- @tiptap/extension-color@^3.35.2
- @tiptap/extension-font-family@^3.35.2
- @radix-ui/react-slot
- @radix-ui/react-tabs
- csrf
- diff
- mime-types
- @tiptap/starter-kit@3.35.2
- ms@^2.1.3
- services.ts
- parseurl@^1.3.3
- prosemirror-model@^1.25.13
- semver
- sharp@^0.35.6
- @tiptap/extension-collaboration-cursor@2.26.2
- @tiptap/extension-table-row@^3.35.2
- @tiptap/extension-text-style@^3.35.2
- ws@^8.23.2
- y-protocols
- y-websocket

## God Nodes (most connected - your core abstractions)
1. `tr()` - 119 edges
2. `cn()` - 115 edges
3. `Button` - 94 edges
4. `Card` - 82 edges
5. `CardContent` - 82 edges
6. `useTranslation()` - 72 edges
7. `Badge()` - 64 edges
8. `useToast()` - 63 edges
9. `CardTitle` - 60 edges
10. `CardHeader` - 58 edges

## Surprising Connections (you probably didn't know these)
- `Segurança` --references--> `authMiddleware()`  [INFERRED]
  packages/create-okcms/src/templates/blog/PLUGIN.md → packages/cms/src/server/middleware/auth.ts
- `Erros Comuns` --references--> `registerAdminComponents()`  [INFERRED]
  packages/create-okcms/src/templates/blog/PLUGIN.md → packages/cms/admin/src/lib/component-registry.tsx
- `Segurança` --references--> `authMiddleware()`  [INFERRED]
  packages/create-okcms/src/templates/default/PLUGIN.md → packages/cms/src/server/middleware/auth.ts
- `Erros Comuns` --references--> `registerAdminComponents()`  [INFERRED]
  packages/create-okcms/src/templates/default/PLUGIN.md → packages/cms/admin/src/lib/component-registry.tsx
- `Segurança` --references--> `authMiddleware()`  [INFERRED]
  packages/create-okcms/src/templates/ecommerce/PLUGIN.md → packages/cms/src/server/middleware/auth.ts

## Import Cycles
- None detected.

## Communities (225 total, 101 thin omitted)

### Community 0 - "PreviewTokenModal.tsx"
Cohesion: 0.15
Nodes (14): PreviewTokenModal(), formatExpiry(), getStatusBadge(), PreviewTokenModalProps, Alert, AlertDescription, AlertTitle, alertVariants (+6 more)

### Community 1 - "ContentEditPage.tsx"
Cohesion: 0.05
Nodes (42): CollaborativeEditor(), CollaborativeEditorProps, TranslationsTab(), getStatusBadge(), TranslationsTabProps, DriverInfo, initialState, MigrationJobResponse (+34 more)

### Community 2 - "schema.ts"
Cohesion: 0.02
Nodes (89): ApiKey, apiKeyLogsRelations, apiKeysRelations, Comment, commentsRelations, commentStatusEnum, Content, ContentMeta (+81 more)

### Community 3 - "tr"
Cohesion: 0.07
Nodes (71): App(), ProtectedRoute(), PublicRoute(), BlocksEditor(), saveBlocks(), MediaMigration(), handleCancelMigration(), handleMigrate() (+63 more)

### Community 4 - "modules/api.ts"
Cohesion: 0.04
Nodes (90): @hono/zod-validator@^0.9.1, routes, getCollaborationStats(), persistDoc(), apiKeyLogs, apiKeys, blocks, content (+82 more)

### Community 5 - "ref_react"
Cohesion: 0.07
Nodes (86): BadgeProps, ButtonProps, DialogContent, DialogDescription, DialogFooter(), DialogHeader(), DialogOverlay, DialogTitle (+78 more)

### Community 6 - "page-data.ts"
Cohesion: 0.08
Nodes (36): FieldTypeGroup, FieldTypeGroupField, flattenTranslations(), loadTranslationCatalog(), BlockData, buildMenuTree(), buildPageData(), buildSeoData() (+28 more)

### Community 7 - "modules/auth.ts"
Cohesion: 0.08
Nodes (37): devTheme(), appUrl(), cookieSecure(), passwordResetTokens, previewTokens, sessions, hasPermission(), authRoutes (+29 more)

### Community 8 - "PLUGIN.md — Guia Completo de Desenvolvimento de Plugins"
Cohesion: 0.08
Nodes (24): 10. Field Types Customizados, 11. Admin Components — Widgets, Meta Boxes, Pages, 12. Serviços e Schema de Banco, 13. Build e Deploy, 14. Hooks Disponíveis no Sistema, 15. Admin SDK — API Disponível, 18. Referências, 1. Conceitos Fundamentais (+16 more)

### Community 9 - "cms"
Cohesion: 0.06
Nodes (37): context, dockerfile, target, build, command, depends_on, environment, ports (+29 more)

### Community 10 - "dependencies"
Cohesion: 0.04
Nodes (54): dependencies, argon2@^0.45.2, drizzle-orm@^0.45.4, formidable@^3.5.4, fresh@^3.0.0, @google-cloud/storage@^9.0.0, hono@^5.0.1, jose@^6.3.1 (+46 more)

### Community 11 - "layout/Header.tsx"
Cohesion: 0.12
Nodes (19): @radix-ui/react-tooltip@^1.4.4, CollaborationToolbar(), CollaborationToolbarProps, TipTapEditor, toggleCursors(), Avatar, AvatarFallback, AvatarImage (+11 more)

### Community 12 - "cms/package.json"
Cohesion: 0.05
Nodes (40): bin, okcms, @azure/storage-blob@^12.34.0, bcryptjs@^3.0.3, cookie@^2.0.2, lib0@^0.2.121, pg-boss@^12.41.0, prosemirror-dropcursor@^1.8.4 (+32 more)

### Community 13 - "jobs/index.ts"
Cohesion: 0.07
Nodes (41): PluginAPI, db, pool, auditLogs, comments, contentMeta, contentSchedules, media (+33 more)

### Community 14 - "cli/index.ts"
Cohesion: 0.07
Nodes (22): __dirname, build(), buildTheme(), createPlugin(), createTheme(), devTheme(), __dirname, migrate() (+14 more)

### Community 15 - "entry-client.tsx"
Cohesion: 0.10
Nodes (26): Archive(), ArchiveProps, BlocksArea(), BlocksAreaProps, Home(), HomeProps, NotFound(), NotFoundProps (+18 more)

### Community 16 - "dependencies"
Cohesion: 0.04
Nodes (67): dependencies, axios@^1.22.0, clsx@^2.1.1, date-fns@^4.4.0, embla-carousel-react@^8.6.0, @hookform/resolvers@^7.0.14, input-otp@^1.5.0, lucide-react@^1.90.0 (+59 more)

### Community 17 - "devDependencies"
Cohesion: 0.04
Nodes (47): devDependencies, autoprefixer@^10.7.1, clsx@^2.1.1, drizzle-kit@^0.31.11, handlebars@^4.7.10, lucide-react@^1.90.0, postcss@^8.5.35, react@^19.3.1 (+39 more)

### Community 18 - "steps"
Cohesion: 0.07
Nodes (26): jobs, publish, name, on, push, permissions, contents, id-token (+18 more)

### Community 19 - "devDependencies"
Cohesion: 0.08
Nodes (25): devDependencies, autoprefixer@^10.7.1, esbuild@^0.28.2, oxlint@^1.97.0, postcss@^8.5.35, tailwindcss@^4.3.5, @tailwindcss/postcss@^4.3.5, @types/react@^19.3.3 (+17 more)

### Community 20 - "create-okcms/package.json"
Cohesion: 0.05
Nodes (48): bin, create-okcms, dependencies, chalk@^6.0.1, @clack/prompts@^1.9.0, commander@^15.1.0, fs-extra@^11.4.1, handlebars@^4.7.10 (+40 more)

### Community 21 - "plugin-sdk/index.ts"
Cohesion: 0.06
Nodes (27): ActionLink, AdminManifest, AdminMenuItem, ContentColumn, CustomerUser, DashboardWidget, DashboardWidgetComponent, DependencyManifest (+19 more)

### Community 22 - "steps"
Cohesion: 0.11
Nodes (24): runs-on, steps, jobs, build-and-test, npm-publish-dry-run, vlt-security-audit, name, runs-on (+16 more)

### Community 23 - "services/storage.ts"
Cohesion: 0.18
Nodes (4): FileInfo, PutOptions, PutResult, UrlOptions

### Community 24 - "FUNCIONALIDADES.md"
Cohesion: 0.02
Nodes (92): 10.10 Configuração de Locale do Site, 10.11 Accessibility (a11y) + i18n, 10.1 Visão Geral, 10.2 Locales Suportados (14), 10.3 Arquitetura de Tradução, 10.4 Sistema de Carregamento (Lazy + Cache), 10.5 Detecção e Troca de Locale, 10.6 Suporte RTL (Right-to-Left) Completo (+84 more)

### Community 25 - "plugin-system.ts"
Cohesion: 0.13
Nodes (17): version, activatePlugin(), deactivatePlugin(), PluginManifest, pluginDependencies, plugins, pluginSlots, pluginConfigSchema (+9 more)

### Community 27 - "init.ts"
Cohesion: 0.15
Nodes (17): __dirname, getProjectConfig(), initCommand(), initGit(), runInstall(), templateCommand, __dirname, program (+9 more)

### Community 28 - "default/src/App.tsx"
Cohesion: 0.11
Nodes (18): App(), ThemePageData, Footer(), FooterProps, Header(), HeaderProps, MobileNavItem(), NavItem() (+10 more)

### Community 29 - "component-registry.tsx"
Cohesion: 0.11
Nodes (22): byPriority(), componentListeners, emptyRegistry, failedBundles, getAdminComponent(), loadedBundles, loadingBundles, loadPluginAdminBundle() (+14 more)

### Community 30 - "MenusPage"
Cohesion: 0.09
Nodes (11): collectDescendantIds(), CONTENT_ITEM_TYPES, ContentOption, emptyItemForm, emptyMenuForm, Menu, MenuItem, MenuItemType (+3 more)

### Community 31 - "server/index.ts"
Cohesion: 0.06
Nodes (48): authorizeCollaborationAccess(), awarenessStore, broadcastAwareness(), clientStore, CollaborationWSData, createCollaborationWebSocketHandler(), docStore, getAwareness() (+40 more)

### Community 33 - "README.md"
Cohesion: 0.03
Nodes (76): 1. Lint + TypeCheck, 2. Unit + Integration tests, 3. Build, 4. Docker build (dev/prod), 5. Deploy preview, 6. On tag: npm publish + GitHub Release, Access Points, 🙏 Acknowledgments (+68 more)

### Community 34 - "compilerOptions"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+12 more)

### Community 35 - "ref_fs"
Cohesion: 0.17
Nodes (17): buildPlugin(), installPlugin(), adminGlobalName(), buildAdminBundle(), buildPlugin(), copyServerFiles(), copyRecursive(), __dirname (+9 more)

### Community 36 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+11 more)

### Community 37 - "PLUGIN.md"
Cohesion: 0.03
Nodes (63): 10. Admin Components — Widgets, Meta Boxes, Pages, 11. Services — Lógica de Negócio, 12. Schema de Banco (Drizzle ORM), 13. Locales do Plugin, 14. Build e Deploy, 15. Hooks Disponíveis no Sistema, 16. Permissões, 17. Admin SDK — API Disponível (+55 more)

### Community 38 - "package.json"
Cohesion: 0.05
Nodes (43): devDependencies, @changesets/cli@^3.2.0, oxlint@^1.97.0, @playwright/test@^1.66.0, prettier@^3.10.2, @types/bun@^1.4.5, @types/node@^26.6.12, typescript@^7.0.2 (+35 more)

### Community 39 - "Logger"
Cohesion: 0.15
Nodes (10): requireSecret(), csrfMiddleware(), EXEMPT_PATHS, MUTATION_METHODS, CsrfRequest, getCsrfTokenFromRequest(), SECRET, tokens (+2 more)

### Community 40 - "theme-sdk/index.ts"
Cohesion: 0.11
Nodes (9): Block, BlockData, ContentPage, CustomerUser, MenuData, MenuItemData, SeoData, SiteSettings (+1 more)

### Community 41 - "content.ts"
Cohesion: 0.12
Nodes (22): getPublicRoutes(), hono, ContextVariableMap, PublicRouteDefinition, publicRoutes, registerPublicRoute(), clearHooks(), emitHook() (+14 more)

### Community 42 - ".eslintrc.json"
Cohesion: 0.12
Nodes (16): extends, ignorePatterns, parser, parserOptions, ecmaVersion, project, sourceType, plugins (+8 more)

### Community 43 - "{{projectName}}"
Cohesion: 0.07
Nodes (26): Access Points, Admin Interface, 📚 API Documentation, 🏗️ Architecture, CLI & DevOps, Collaborative Editing (Yjs/CRDT), 🔧 Configuration, 🤝 Contributing (+18 more)

### Community 44 - "sync-version.ts"
Cohesion: 0.39
Nodes (8): bumpVersion(), PACKAGES, PKG_ROOT, readJson(), readVersion(), ROOT, syncVersion(), writeVersion()

### Community 45 - "compilerOptions"
Cohesion: 0.12
Nodes (17): compilerOptions, allowImportingTsExtensions, allowSyntheticDefaultImports, composite, declaration, declarationMap, esModuleInterop, forceConsistentCasingInFileNames (+9 more)

### Community 46 - "THEME.md"
Cohesion: 0.03
Nodes (57): 10. Build e Deploy, 11. Configuração do Tema (Settings), 12. Traduções do Tema, 13. Blocks — Componentes Reutilizáveis, 14. Boas Práticas, 15. Debug e Troubleshooting, 16. Checklist de Entrega, 17. Referências (+49 more)

### Community 47 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowSyntheticDefaultImports, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module, moduleResolution (+8 more)

### Community 48 - "main.tsx"
Cohesion: 0.16
Nodes (8): useCurrentUser(), ModalContext, ModalContextType, ModalProvider(), useModal(), useModalState(), globals, queryClient

### Community 49 - "scroll-area.tsx"
Cohesion: 0.50
Nodes (4): @radix-ui/react-scroll-area@^1.4.3, ScrollArea, ScrollBar, @radix-ui/react-scroll-area

### Community 50 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, esModuleInterop, jsx, lib, module, moduleResolution, noEmit, resolveJsonModule (+6 more)

### Community 51 - "Button"
Cohesion: 0.13
Nodes (34): UserMenu(), Badge(), badgeVariants, Button, buttonVariants, DropdownMenuContent, DropdownMenuItem, useCurrentLocale() (+26 more)

### Community 52 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, db:seed, dev, lint, migrate, plugin:build, plugin:install (+6 more)

### Community 53 - "static.ts"
Cohesion: 0.18
Nodes (11): adminDir, faviconSvg, firstExisting(), pluginsDir, resolveAdminDir(), resolveFaviconSvg(), resolvePluginsDir(), resolveThemesDir() (+3 more)

### Community 54 - "useToast.tsx"
Cohesion: 0.08
Nodes (29): class-variance-authority@^0.7.1, Toast, ToastAction, ToastActionElement, ToastClose, ToastDescription, ToastProps, ToastTitle (+21 more)

### Community 55 - "S3StorageDriver"
Cohesion: 0.28
Nodes (5): @aws-sdk/client-s3@^3.1189.0, @aws-sdk/s3-request-presigner@^3.1189.0, S3StorageDriver, @aws-sdk/client-s3, @aws-sdk/s3-request-presigner

### Community 56 - "BlockRenderer.tsx"
Cohesion: 0.18
Nodes (15): BlockRenderer(), BlockRendererProps, CtaBlock(), CtaContent, firstString(), GalleryBlock(), GalleryContent, GenericBlock() (+7 more)

### Community 57 - "updates"
Cohesion: 0.17
Nodes (11): registries, vlt-mirror, interval, updates, directory, package-ecosystem, registries, schedule (+3 more)

### Community 58 - "users.ts"
Cohesion: 0.12
Nodes (23): seed(), seed(), contentTypeTaxonomy, fieldTypeExtensions, permissions, rolePermissions, roles, taxonomies (+15 more)

### Community 60 - "{{projectName}}"
Cohesion: 0.08
Nodes (25): Access Points, Admin Interface, 🏗️ Architecture, CLI & DevOps, Collaborative Editing (Yjs/CRDT), 🔧 Configuration, 🤝 Contributing, Core CMS (+17 more)

### Community 61 - "{{projectName}}"
Cohesion: 0.08
Nodes (24): Access Points, Admin Interface, 🏗️ Architecture, CLI & DevOps, 🔧 Configuration, 🤝 Contributing, Core CMS, 🚀 Deployment (+16 more)

### Community 62 - "THEME.md — Guia Completo de Desenvolvimento de Temas"
Cohesion: 0.05
Nodes (39): 10. Build e Deploy, 11. Configuração do Tema (Settings), 12. Traduções do Tema, 13. Blocks — Componentes Reutilizáveis, 14. Boas Práticas, 16. Checklist de Entrega, 17. Referências, 1. Estrutura de Pastas do Tema (+31 more)

### Community 64 - "providers/ThemeProvider.tsx"
Cohesion: 0.29
Nodes (6): getSystemTheme(), Theme, ThemeContext, ThemeContextType, ThemeProvider(), useTheme()

### Community 65 - "CLI.md"
Cohesion: 0.04
Nodes (47): ===========================================, 10. Comandos Disponíveis no `create-okcms`, 11. Publicação no npm, 12. Fluxo Completo do Usuário, 13. Checklist do `create-okcms`, 14. Referências, 1. Cria projeto, 1. Visão Geral (+39 more)

### Community 67 - "exports"
Cohesion: 0.20
Nodes (10): import, types, exports, ./admin-sdk, ./plugin-sdk, ./theme-sdk, import, types (+2 more)

### Community 68 - "VERSIONING.md"
Cohesion: 0.05
Nodes (36): 1.0.1 → 1.1.0, 1.1.0 → 2.0.0, Atualiza CHANGELOG.md de cada pacote, Atualiza package.json versions, Bump Major (Breaking Change), Bump Minor (Nova Feature), Bump Patch (Bugfix), 📋 Checklist de Release (+28 more)

### Community 69 - "CONTRIBUTING.md"
Cohesion: 0.06
Nodes (33): Build, Bump version, Clone the repository, 📋 Code of Conduct, Code Style, 📝 Coding Standards, Commit and tag, Contributing to OkCMS (+25 more)

### Community 70 - ".oxlintrc.json"
Cohesion: 0.22
Nodes (8): categories, correctness, env, builtin, plugins, rules, no-unused-vars, $schema

### Community 71 - "admin/.oxlintrc.json"
Cohesion: 0.22
Nodes (8): categories, correctness, env, builtin, plugins, rules, no-unused-vars, $schema

### Community 72 - "AuthProvider.tsx"
Cohesion: 0.22
Nodes (4): AuthContext, AuthContextType, AuthProvider(), User

### Community 73 - "useSettings.tsx"
Cohesion: 0.25
Nodes (7): DEFAULT_SETTINGS, Settings, SettingsContext, SettingsContextType, SettingsProvider(), useSettings(), useSiteSetting()

### Community 74 - "THEME.md — Guia Completo de Desenvolvimento de Temas"
Cohesion: 0.05
Nodes (39): 10. Build e Deploy, 11. Configuração do Tema (Settings), 12. Traduções do Tema, 13. Blocks — Componentes Reutilizáveis, 14. Boas Práticas, 16. Checklist de Entrega, 17. Referências, 1. Estrutura de Pastas do Tema (+31 more)

### Community 75 - "compilerOptions"
Cohesion: 0.22
Nodes (8): compilerOptions, allowSyntheticDefaultImports, composite, module, moduleResolution, skipLibCheck, strict, include

### Community 77 - "cms/.oxlintrc.json"
Cohesion: 0.22
Nodes (8): categories, correctness, env, builtin, plugins, rules, no-unused-vars, $schema

### Community 78 - "compilerOptions"
Cohesion: 0.22
Nodes (8): compilerOptions, allowSyntheticDefaultImports, composite, module, moduleResolution, skipLibCheck, strict, include

### Community 79 - "create-okcms/.oxlintrc.json"
Cohesion: 0.22
Nodes (8): categories, correctness, env, builtin, plugins, rules, no-unused-vars, $schema

### Community 80 - "sync-version.mjs"
Cohesion: 0.31
Nodes (7): bumpVersion(), main(), PACKAGES, PKG_ROOT, readVersion(), ROOT, writeVersion()

### Community 81 - "THEME.md — Guia Completo de Desenvolvimento de Temas"
Cohesion: 0.05
Nodes (39): 10. Build e Deploy, 11. Configuração do Tema (Settings), 12. Traduções do Tema, 13. Blocks — Componentes Reutilizáveis, 14. Boas Práticas, 16. Checklist de Entrega, 17. Referências, 1. Estrutura de Pastas do Tema (+31 more)

### Community 82 - "useDraftMode.tsx"
Cohesion: 0.25
Nodes (4): DraftModeContext, DraftModeContextType, DraftModeProvider(), useDraftMode()

### Community 83 - "render.ts"
Cohesion: 0.36
Nodes (10): deleteTemplate(), getAvailableTemplates(), getTemplateSource(), isValidTemplateName(), saveTemplate(), templateCache, TemplateData, templatePath() (+2 more)

### Community 84 - "graphify_semantic_docs.py"
Cohesion: 0.24
Nodes (5): add_link(), add_node(), node_id(), process_md(), process_mmd()

### Community 85 - "cn"
Cohesion: 0.04
Nodes (80): Block, BlocksEditorProps, BlockType, FieldTypeExtension, coerceNumber(), DynamicFields(), DynamicFieldsProps, evaluateCondition() (+72 more)

### Community 87 - "conditional-logic.ts"
Cohesion: 0.43
Nodes (6): coerceNumber(), ConditionalLogic, conditionalLogicSchema, evaluateCondition(), toArray(), validateConditionalLogic()

### Community 88 - "paths"
Cohesion: 0.29
Nodes (7): paths, @/admin/*, @/components/*, @/hooks/*, @/lib/*, @oktis-works/okcms/*, @/pages/*

### Community 89 - "create-okcms/tsconfig.json"
Cohesion: 0.29
Nodes (5): exclude, extends, include, exclude, include

### Community 90 - "compilerOptions"
Cohesion: 0.29
Nodes (7): compilerOptions, composite, declaration, declarationMap, outDir, rootDir, sourceMap

### Community 91 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, typecheck

### Community 92 - "THEME.md — Guia Completo de Desenvolvimento de Temas"
Cohesion: 0.05
Nodes (39): 10. Build e Deploy, 11. Configuração do Tema (Settings), 12. Traduções do Tema, 13. Blocks — Componentes Reutilizáveis, 14. Boas Práticas, 16. Checklist de Entrega, 17. Referências, 1. Estrutura de Pastas do Tema (+31 more)

### Community 93 - "customer-auth/plugin.json"
Cohesion: 0.06
Nodes (31): admin, actionLinks, columns, dashboardWidgets, editors, metaBoxes, sidebar, author (+23 more)

### Community 94 - "CHANGELOG.md"
Cohesion: 0.15
Nodes (12): [0.0.0] - 2026-12-09, [1.0.0] - 2026-12-10, [1.0.11] - 2026-12-11, [2.0.0] - 2026-12-12, Added, Changed, Changelog, Deprecated (+4 more)

### Community 95 - "{{projectName}}"
Cohesion: 0.08
Nodes (24): Access Points, Admin Interface, 🏗️ Architecture, CLI & DevOps, 🔧 Configuration, 🤝 Contributing, Core CMS, 🚀 Deployment (+16 more)

### Community 96 - "TranslationProvider"
Cohesion: 0.50
Nodes (4): TranslationProvider(), loadTranslations(), setLocaleFn(), setTranslationCatalog()

### Community 97 - "SlotWrapper"
Cohesion: 0.31
Nodes (7): renderActionLinks(), renderColumnExtensions(), renderDashboardWidgets(), renderMetaBoxes(), SlotErrorBoundary, SlotWrapper(), useSlotRegistry()

### Community 98 - "theme/package.json"
Cohesion: 0.12
Nodes (21): description, devDependencies, autoprefixer@^10.7.1, postcss@^8.5.35, tailwindcss@^4.3.5, @tailwindcss/postcss@^4.3.5, vite@^8.4.2, @vitejs/plugin-react@^6.3.1 (+13 more)

### Community 99 - "cms/tsconfig.json"
Cohesion: 0.50
Nodes (3): exclude, extends, include

### Community 100 - "Sidebar.tsx"
Cohesion: 0.38
Nodes (6): Location, navigation, NavigationItem, NavItem(), Sidebar(), renderSidebarSlots()

### Community 101 - "theme/src/App.tsx"
Cohesion: 0.13
Nodes (11): App(), ThemePageData, Footer(), Header(), root, LocaleContext, LocaleContextType, LocaleProvider() (+3 more)

### Community 102 - "AGENTS.md"
Cohesion: 0.40
Nodes (4): Code language, Git identity, graphify, Language

### Community 103 - "docs/SECRETS_ROTATION.md"
Cohesion: 0.40
Nodes (4): Em produção, Procedimento de rotação, Rotação de Secrets — OkCMS, Secrets que devem ser rotacionados periodicamente

### Community 104 - "theme/src/entry-server.tsx"
Cohesion: 0.17
Nodes (13): Archive(), Home(), NotFound(), Page(), Post(), Search(), payload, root (+5 more)

### Community 108 - "plugin.json"
Cohesion: 0.10
Nodes (20): author, compatibility, cms, dependencies, description, entrypoints, admin, server (+12 more)

### Community 109 - "THEME.md — Guia Completo de Desenvolvimento de Temas"
Cohesion: 0.10
Nodes (19): 10. Configuração do Tema (Settings), 11. Traduções do Tema, 12. Checklist de Entrega, 13. Referências, 1. Estrutura de Pastas do Tema, 2. theme.json — Manifesto Obrigatório, 3. entry-server.tsx — SSR Entry Point, 4. entry-client.tsx — Hidratação Client-Side (+11 more)

### Community 110 - "theme-runtime.ts"
Cohesion: 0.12
Nodes (23): CustomerUser, PageData, buildThemeInDev(), clearThemeCache(), getThemeRenderer(), preloadThemes(), renderTheme(), resolveThemeEntry() (+15 more)

### Community 111 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, allowImportingTsExtensions, allowSyntheticDefaultImports, esModuleInterop, forceConsistentCasingInFileNames, isolateModules, jsx, lib (+7 more)

### Community 112 - "PLUGIN.md — Guia Completo de Desenvolvimento de Plugins"
Cohesion: 0.07
Nodes (28): 10. Admin Components — Widgets, Meta Boxes, Pages, 11. Services — Lógica de Negócio, 12. Schema de Banco (Drizzle ORM), 13. Locales do Plugin, 15. Hooks Disponíveis no Sistema, 16. Permissões, 17. Admin SDK — API Disponível, 19. Debug e Troubleshooting (+20 more)

### Community 113 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, allowImportingTsExtensions, allowSyntheticDefaultImports, esModuleInterop, forceConsistentCasingInFileNames, isolateModules, jsx, lib (+7 more)

### Community 114 - "plugin/package.json"
Cohesion: 0.16
Nodes (13): description, devDependencies, vite@^8.4.2, @vitejs/plugin-react@^6.3.1, vite, @vitejs/plugin-react, name, private (+5 more)

### Community 115 - "PLUGIN.md — Guia Completo de Desenvolvimento de Plugins"
Cohesion: 0.07
Nodes (28): 10. Admin Components — Widgets, Meta Boxes, Pages, 11. Services — Lógica de Negócio, 12. Schema de Banco (Drizzle ORM), 13. Locales do Plugin, 15. Hooks Disponíveis no Sistema, 16. Permissões, 17. Admin SDK — API Disponível, 19. Debug e Troubleshooting (+20 more)

### Community 116 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, allowImportingTsExtensions, allowSyntheticDefaultImports, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module (+5 more)

### Community 117 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, allowImportingTsExtensions, allowSyntheticDefaultImports, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module (+5 more)

### Community 118 - "PLUGIN.md — Guia Completo de Desenvolvimento de Plugins"
Cohesion: 0.07
Nodes (28): 10. Admin Components — Widgets, Meta Boxes, Pages, 11. Services — Lógica de Negócio, 12. Schema de Banco (Drizzle ORM), 13. Locales do Plugin, 15. Hooks Disponíveis no Sistema, 16. Permissões, 17. Admin SDK — API Disponível, 19. Debug e Troubleshooting (+20 more)

### Community 119 - "PLUGIN.md — Guia Completo de Desenvolvimento de Plugins"
Cohesion: 0.07
Nodes (28): 10. Admin Components — Widgets, Meta Boxes, Pages, 11. Services — Lógica de Negócio, 12. Schema de Banco (Drizzle ORM), 13. Locales do Plugin, 15. Hooks Disponíveis no Sistema, 16. Permissões, 17. Admin SDK — API Disponível, 19. Debug e Troubleshooting (+20 more)

### Community 120 - "admin"
Cohesion: 0.18
Nodes (11): admin, actionLinks, columns, dashboardWidgets, editors, metaBoxes, sidebar, icon (+3 more)

### Community 128 - "providers/LocaleProvider.tsx"
Cohesion: 0.25
Nodes (4): LocaleContext, LocaleContextType, LocaleProvider(), LOCALES

### Community 129 - "Blog Template"
Cohesion: 0.33
Nodes (5): Blog Template, Content Types, Features, Getting Started, Theme

### Community 130 - "flattenForReorder"
Cohesion: 0.67
Nodes (3): flattenForReorder(), handleMoveItem(), moveAmongSiblings()

### Community 132 - "i18n-translations.ts"
Cohesion: 0.83
Nodes (3): flatten(), i18nTranslationRoutes, readCatalog()

### Community 133 - "media.ts"
Cohesion: 0.15
Nodes (15): apiLimiter, authLimiter, rateLimitMiddleware(), MAX_FILE_SIZE, mediaMigrateSchema, mediaQuerySchema, mediaRoutes, mediaUpdateSchema (+7 more)

### Community 134 - "authMiddleware"
Cohesion: 0.12
Nodes (17): authenticateApiKey(), authMiddleware(), buildAuthUser(), 16. Boas Práticas, 17. Checklist de Entrega, Performance, Segurança, Versionamento (+9 more)

### Community 139 - "14. Build e Deploy"
Cohesion: 0.33
Nodes (6): 14. Build e Deploy, Build Produção, Desenvolvimento, Instalação no CMS, Scripts de Ativação/Desativação, Version Compatibility Check

### Community 141 - "14. Build e Deploy"
Cohesion: 0.33
Nodes (6): 14. Build e Deploy, Build Produção, Desenvolvimento, Instalação no CMS, Scripts de Ativação/Desativação, Version Compatibility Check

### Community 142 - "14. Build e Deploy"
Cohesion: 0.33
Nodes (6): 14. Build e Deploy, Build Produção, Desenvolvimento, Instalação no CMS, Scripts de Ativação/Desativação, Version Compatibility Check

### Community 143 - "14. Build e Deploy"
Cohesion: 0.33
Nodes (6): 14. Build e Deploy, Build Produção, Desenvolvimento, Instalação no CMS, Scripts de Ativação/Desativação, Version Compatibility Check

### Community 145 - "18. Boas Práticas"
Cohesion: 0.40
Nodes (5): 18. Boas Práticas, Performance, Segurança, Testes, Versionamento

### Community 152 - "18. Boas Práticas"
Cohesion: 0.40
Nodes (5): 18. Boas Práticas, Performance, Segurança, Testes, Versionamento

### Community 198 - "18. Boas Práticas"
Cohesion: 0.40
Nodes (5): 18. Boas Práticas, Performance, Segurança, Testes, Versionamento

## Knowledge Gaps
- **426 isolated node(s):** `plugin:prettier/recommended`, `plugin:@typescript-eslint/recommended`, `Code language`, `Git identity`, `graphify` (+421 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 2025 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **101 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `authMiddleware()` connect `authMiddleware` to `modules/api.ts`, `18. Boas Práticas`, `modules/auth.ts`, `18. Boas Práticas`, `18. Boas Práticas`, `server/index.ts`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **What connects `plugin:prettier/recommended`, `plugin:@typescript-eslint/recommended`, `Code language` to the rest of the system?**
  _426 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `ContentEditPage.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.0471841704718417 - nodes in this community are weakly interconnected._
- **Why does `PageData` connect `theme-runtime.ts` to `page-data.ts`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.022222222222222223 - nodes in this community are weakly interconnected._
- **Why does `renderTheme()` connect `theme-runtime.ts` to `modules/auth.ts`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Should `tr` be split into smaller, more focused modules?**
  _Cohesion score 0.0673655600854203 - nodes in this community are weakly interconnected._