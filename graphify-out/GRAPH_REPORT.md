# Graph Report - proposal-cms-dev  (2026-12-12)

## Corpus Check
- 349 files · ~209,689 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 109 file(s) not represented in the graph (top: .map 70, .mmd 16, .hbs 12)
- WARNING: 109 of 461 files seen (24%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 3195 nodes · 7302 edges · 215 communities (108 shown, 107 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 479 edges (avg confidence: 0.98)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1602d8f1`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ref_react
- tr
- schema.ts
- useToast
- modules/api.ts
- Card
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
- @azure/storage-blob
- scripts
- static.ts
- baseToast
- S3StorageDriver
- BlockRenderer.tsx
- updates
- users.ts
- FailingDriver
- {{projectName}}
- {{projectName}}
- ref_path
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
- default/src/lib/utils.ts
- compilerOptions
- FieldGroupsPage.tsx
- cms/.oxlintrc.json
- compilerOptions
- create-okcms/.oxlintrc.json
- sync-version.mjs
- Layout.tsx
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
- vaul@^1.1.2
- repository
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
- @radix-ui/react-menubar@^1.2.4
- compilerOptions
- plugin/package.json
- @radix-ui/react-toast
- compilerOptions
- compilerOptions
- y-prosemirror@^1.3.7
- @radix-ui/react-select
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
- lib0
- prosemirror-commands@^1.7.2
- @radix-ui/react-checkbox
- prosemirror-state@^1.4.4
- send@^1.2.1
- @radix-ui/react-popover
- argon2
- @types/ws@^8.18.2
- formidable@^3.5.4
- fresh@^3.0.0
- @tiptap/extension-task-item@^3.35.2
- @tiptap/extension-task-list@^3.35.2
- @google-cloud/storage
- @tiptap/extension-underline@^3.35.2
- lowlight@^3.3.0
- negotiator@^1.1.0
- pg
- pg-boss
- prosemirror-gapcursor@^1.4.1
- prosemirror-history@^1.5.3
- prosemirror-schema-basic@^1.2.5
- serve-static@^2.2.1
- @tiptap/extension-color@^3.35.2
- @tiptap/extension-font-family@^3.35.2
- @tiptap/extension-highlight@^3.35.2
- @tiptap/extension-link@^3.35.2
- @tiptap/extension-placeholder@^3.35.2
- @tiptap/extension-table@^3.35.2
- @tiptap/extension-table-header@^3.35.2
- @tiptap/starter-kit@3.35.2
- @types/semver@^7.8.0
- services.ts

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
- `17. Checklist de Entrega` --references--> `authMiddleware()`  [INFERRED]
  packages/create-okcms/src/templates/base/PLUGIN.md → packages/cms/src/server/middleware/auth.ts
- `Segurança` --references--> `authMiddleware()`  [INFERRED]
  packages/create-okcms/src/templates/base/PLUGIN.md → packages/cms/src/server/middleware/auth.ts
- `saveBlocks()` --calls--> `tr()`  [EXTRACTED]
  packages/cms/admin/src/components/blocks/BlocksEditor.tsx → packages/cms/admin/src/lib/translate.ts
- `TipTapEditor` --references--> `tr()`  [EXTRACTED]
  packages/cms/admin/src/components/collaboration/CollaborationToolbar.tsx → packages/cms/admin/src/lib/translate.ts
- `getStatusBadge()` --calls--> `Badge()`  [EXTRACTED]
  packages/cms/admin/src/components/scheduler/PublishScheduler.tsx → packages/cms/admin/src/components/ui/badge.tsx

## Import Cycles
- None detected.

## Communities (215 total, 107 thin omitted)

### Community 0 - "ref_react"
Cohesion: 0.06
Nodes (62): PreviewTokenModal(), formatExpiry(), getStatusBadge(), PreviewTokenModalProps, Alert, AlertDescription, AlertTitle, alertVariants (+54 more)

### Community 1 - "tr"
Cohesion: 0.05
Nodes (45): TranslationsTab(), getStatusBadge(), TranslationsTabProps, handleCancelMigration(), handleMigrate(), PreviewToken, usePreview(), ScheduleConfig (+37 more)

### Community 2 - "schema.ts"
Cohesion: 0.02
Nodes (89): ApiKey, apiKeyLogsRelations, apiKeysRelations, Comment, commentsRelations, commentStatusEnum, Content, ContentMeta (+81 more)

### Community 3 - "useToast"
Cohesion: 0.10
Nodes (35): App(), ProtectedRoute(), PublicRoute(), CardDescription, CardFooter, CardHeader, CardTitle, Label (+27 more)

### Community 4 - "modules/api.ts"
Cohesion: 0.04
Nodes (84): @hono/zod-validator@^0.9.1, PluginAPI, routes, getCollaborationStats(), db, apiKeyLogs, apiKeys, comments (+76 more)

### Community 5 - "Card"
Cohesion: 0.09
Nodes (78): Badge(), BadgeProps, badgeVariants, Button, Card, CardContent, DropdownMenuContent, DropdownMenuItem (+70 more)

### Community 6 - "page-data.ts"
Cohesion: 0.06
Nodes (50): blocks, contentTerms, FieldTypeGroup, FieldTypeGroupField, fieldTypeGroups, locales, fieldGroupCreateSchema, fieldGroupQuerySchema (+42 more)

### Community 7 - "modules/auth.ts"
Cohesion: 0.08
Nodes (36): devTheme(), appUrl(), cookieSecure(), passwordResetTokens, sessions, hasPermission(), authRoutes, loginSchema (+28 more)

### Community 8 - "PLUGIN.md — Guia Completo de Desenvolvimento de Plugins"
Cohesion: 0.06
Nodes (32): authenticateApiKey(), authMiddleware(), buildAuthUser(), 10. Field Types Customizados, 11. Admin Components — Widgets, Meta Boxes, Pages, 12. Serviços e Schema de Banco, 13. Build e Deploy, 14. Hooks Disponíveis no Sistema (+24 more)

### Community 9 - "cms"
Cohesion: 0.06
Nodes (37): context, dockerfile, target, build, command, depends_on, environment, ports (+29 more)

### Community 10 - "dependencies"
Cohesion: 0.04
Nodes (47): dependencies, @aws-sdk/s3-request-presigner@^3.1189.0, cookie@^2.0.2, csrf@^3.1.0, hono@^5.0.1, jose@^6.3.1, mime-types@^3.0.2, ms@^2.1.3 (+39 more)

### Community 11 - "layout/Header.tsx"
Cohesion: 0.11
Nodes (20): @radix-ui/react-tooltip@^1.4.4, CollaborationToolbar(), CollaborationToolbarProps, TipTapEditor, toggleCursors(), UserMenu(), Avatar, AvatarFallback (+12 more)

### Community 12 - "cms/package.json"
Cohesion: 0.06
Nodes (31): bin, okcms, bcryptjs@^3.0.3, diff@^9.0.0, prosemirror-inputrules@^1.7.0, @tiptap/core@3.35.2, @tiptap/extension-code-block-lowlight@^3.35.2, @tiptap/extension-font-size@3.0.0-next.3 (+23 more)

### Community 13 - "jobs/index.ts"
Cohesion: 0.09
Nodes (33): drizzle-orm@^0.45.4, pool, contentMeta, contentSchedules, notifications, webhookLogs, webhooks, cancelJob() (+25 more)

### Community 14 - "cli/index.ts"
Cohesion: 0.09
Nodes (17): build(), createPlugin(), createTheme(), __dirname, migrate(), pkgJson, program, ROOT (+9 more)

### Community 15 - "entry-client.tsx"
Cohesion: 0.12
Nodes (30): ThemePageData, App(), Archive(), ArchiveProps, BlocksArea(), BlocksAreaProps, Home(), HomeProps (+22 more)

### Community 16 - "dependencies"
Cohesion: 0.04
Nodes (69): dependencies, axios@^1.22.0, clsx@^2.1.1, cmdk@^1.1.1, date-fns@^4.4.0, embla-carousel-react@^8.6.0, @hookform/resolvers@^7.0.14, input-otp@^1.5.0 (+61 more)

### Community 17 - "devDependencies"
Cohesion: 0.04
Nodes (49): devDependencies, autoprefixer@^10.7.1, clsx@^2.1.1, dotenv@^18.0.10, drizzle-kit@^0.31.11, handlebars@^4.7.10, lucide-react@^1.90.0, postcss@^8.5.35 (+41 more)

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
Cohesion: 0.07
Nodes (25): ActionLink, AdminManifest, AdminMenuItem, ContentColumn, DashboardWidget, DashboardWidgetComponent, DependencyManifest, Editor (+17 more)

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
Nodes (14): ThemePageData, Footer(), FooterProps, Header(), HeaderProps, MobileNavItem(), NavItem(), LocaleContext (+6 more)

### Community 29 - "component-registry.tsx"
Cohesion: 0.11
Nodes (22): byPriority(), componentListeners, emptyRegistry, failedBundles, getAdminComponent(), loadedBundles, loadingBundles, loadPluginAdminBundle() (+14 more)

### Community 30 - "MenusPage"
Cohesion: 0.09
Nodes (11): collectDescendantIds(), CONTENT_ITEM_TYPES, ContentOption, emptyItemForm, emptyMenuForm, Menu, MenuItem, MenuItemType (+3 more)

### Community 31 - "server/index.ts"
Cohesion: 0.06
Nodes (49): authorizeCollaborationAccess(), awarenessStore, broadcastAwareness(), clientStore, CollaborationWSData, createCollaborationWebSocketHandler(), docStore, getAwareness() (+41 more)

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
Cohesion: 0.08
Nodes (28): auditLogs, AUDIT_METHODS, AUDIT_PATHS, auditMiddleware(), csrfMiddleware(), EXEMPT_PATHS, MUTATION_METHODS, apiLimiter (+20 more)

### Community 40 - "theme-sdk/index.ts"
Cohesion: 0.11
Nodes (8): Block, BlockData, ContentPage, MenuData, MenuItemData, SeoData, SiteSettings, UserData

### Community 41 - "content.ts"
Cohesion: 0.21
Nodes (14): clearHooks(), getLoadedPlugins(), HookHandler, HookName, listHooks(), LoadedPlugin, loadedPlugins, loadPluginModule() (+6 more)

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

### Community 52 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, db:seed, dev, lint, migrate, plugin:build, plugin:install (+6 more)

### Community 53 - "static.ts"
Cohesion: 0.18
Nodes (11): adminDir, faviconSvg, firstExisting(), pluginsDir, resolveAdminDir(), resolveFaviconSvg(), resolvePluginsDir(), resolveThemesDir() (+3 more)

### Community 54 - "baseToast"
Cohesion: 0.23
Nodes (8): addToRemoveQueue(), baseToast(), dismiss(), update(), dispatch(), genId(), reducer(), toast

### Community 55 - "S3StorageDriver"
Cohesion: 0.35
Nodes (3): @aws-sdk/client-s3@^3.1189.0, S3StorageDriver, @aws-sdk/client-s3

### Community 56 - "BlockRenderer.tsx"
Cohesion: 0.18
Nodes (15): BlockRenderer(), BlockRendererProps, CtaBlock(), CtaContent, firstString(), GalleryBlock(), GalleryContent, GenericBlock() (+7 more)

### Community 57 - "updates"
Cohesion: 0.17
Nodes (11): registries, vlt-mirror, interval, updates, directory, package-ecosystem, registries, schedule (+3 more)

### Community 58 - "users.ts"
Cohesion: 0.13
Nodes (21): seed(), seed(), contentTypes, fieldTypeExtensions, permissions, rolePermissions, roles, userRoles (+13 more)

### Community 60 - "{{projectName}}"
Cohesion: 0.08
Nodes (25): Access Points, Admin Interface, 🏗️ Architecture, CLI & DevOps, Collaborative Editing (Yjs/CRDT), 🔧 Configuration, 🤝 Contributing, Core CMS (+17 more)

### Community 61 - "{{projectName}}"
Cohesion: 0.08
Nodes (24): Access Points, Admin Interface, 🏗️ Architecture, CLI & DevOps, 🔧 Configuration, 🤝 Contributing, Core CMS, 🚀 Deployment (+16 more)

### Community 62 - "ref_path"
Cohesion: 0.21
Nodes (3): __dirname, devTheme(), __dirname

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

### Community 81 - "Layout.tsx"
Cohesion: 0.08
Nodes (32): class-variance-authority@^0.7.1, Header(), NotificationItem(), notificationParams(), Layout(), LocaleSelector(), Location, navigation (+24 more)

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
Nodes (95): Block, BlocksEditor(), saveBlocks(), BlocksEditorProps, BlockType, FieldTypeExtension, CollaborativeEditor(), CollaborativeEditorProps (+87 more)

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

### Community 93 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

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
Cohesion: 0.18
Nodes (12): Archive(), Home(), NotFound(), Page(), Post(), Search(), payload, root (+4 more)

### Community 108 - "plugin.json"
Cohesion: 0.10
Nodes (20): author, compatibility, cms, dependencies, description, entrypoints, admin, server (+12 more)

### Community 109 - "THEME.md — Guia Completo de Desenvolvimento de Temas"
Cohesion: 0.10
Nodes (19): 10. Configuração do Tema (Settings), 11. Traduções do Tema, 12. Checklist de Entrega, 13. Referências, 1. Estrutura de Pastas do Tema, 2. theme.json — Manifesto Obrigatório, 3. entry-server.tsx — SSR Entry Point, 4. entry-client.tsx — Hidratação Client-Side (+11 more)

### Community 110 - "theme-runtime.ts"
Cohesion: 0.18
Nodes (13): buildTheme(), buildTheme(), PACKAGE_ROOT, PageData, buildThemeInDev(), clearThemeCache(), getThemeRenderer(), preloadThemes() (+5 more)

### Community 111 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, allowImportingTsExtensions, allowSyntheticDefaultImports, esModuleInterop, forceConsistentCasingInFileNames, isolateModules, jsx, lib (+7 more)

### Community 113 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, allowImportingTsExtensions, allowSyntheticDefaultImports, esModuleInterop, forceConsistentCasingInFileNames, isolateModules, jsx, lib (+7 more)

### Community 114 - "plugin/package.json"
Cohesion: 0.16
Nodes (13): description, devDependencies, vite@^8.4.2, @vitejs/plugin-react@^6.3.1, vite, @vitejs/plugin-react, name, private (+5 more)

### Community 116 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, allowImportingTsExtensions, allowSyntheticDefaultImports, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module (+5 more)

### Community 117 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, allowImportingTsExtensions, allowSyntheticDefaultImports, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module (+5 more)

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

## Knowledge Gaps
- **426 isolated node(s):** `plugin:@typescript-eslint/recommended`, `plugin:prettier/recommended`, `Code language`, `Git identity`, `graphify` (+421 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1735 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **107 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `hono` connect `modules/api.ts` to `i18n-translations.ts`, `page-data.ts`, `Logger`, `modules/auth.ts`, `dependencies`, `cms/package.json`, `jobs/index.ts`, `render.ts`, `plugin-sdk/index.ts`, `static.ts`, `plugin-system.ts`, `users.ts`, `ref_path`, `server/index.ts`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **What connects `plugin:@typescript-eslint/recommended`, `plugin:prettier/recommended`, `Code language` to the rest of the system?**
  _426 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `ref_react` be split into smaller, more focused modules?**
  _Cohesion score 0.058426966292134834 - nodes in this community are weakly interconnected._
- **Why does `tr()` connect `tr` to `ref_react`, `useToast`, `Sidebar.tsx`, `Card`, `layout/Header.tsx`, `FieldGroupsPage.tsx`, `Layout.tsx`, `cn`, `component-registry.tsx`, `MenusPage`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `tr` be split into smaller, more focused modules?**
  _Cohesion score 0.05028248587570622 - nodes in this community are weakly interconnected._
- **Why does `@clack/prompts` connect `create-okcms/package.json` to `init.ts`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.022222222222222223 - nodes in this community are weakly interconnected._