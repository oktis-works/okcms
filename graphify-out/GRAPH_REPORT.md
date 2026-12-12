# Graph Report - proposal-cms-dev  (2026-12-12)

## Corpus Check
- 305 files · ~207,233 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 109 file(s) not represented in the graph (top: .map 70, .mmd 16, .hbs 12)
- WARNING: 109 of 417 files seen (26%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 2835 nodes · 6890 edges · 196 communities (95 shown, 101 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 38 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a1f9e7c3`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ref_react
- ContentTypesPage.tsx
- schema.ts
- useToast
- modules/api.ts
- Card
- page-data.ts
- modules/auth.ts
- cn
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
- logger.ts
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
- @radix-ui/react-dropdown-menu
- sync-version.ts
- compilerOptions
- THEME.md
- compilerOptions
- main.tsx
- @radix-ui/react-scroll-area
- compilerOptions
- @azure/storage-blob
- scripts
- static.ts
- useToast.tsx
- S3StorageDriver
- BlockRenderer.tsx
- updates
- cookie
- FailingDriver
- @radix-ui/react-slot
- @radix-ui/react-accordion@^1.3.4
- ref_url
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
- src/index.ts
- TranslationProvider
- SlotWrapper
- TaxonomiesPage.tsx
- cms/tsconfig.json
- Sidebar.tsx
- build.ts
- AGENTS.md
- docs/SECRETS_ROTATION.md
- @radix-ui/react-aspect-ratio@^1.2.3
- @radix-ui/react-avatar
- useDraftMode.d.ts
- clsx@^2.1.1
- prosemirror-schema-list@^1.6.1
- @radix-ui/react-context-menu@^2.4.4
- @radix-ui/react-hover-card@^1.2.4
- @radix-ui/react-menubar@^1.2.4
- @radix-ui/react-navigation-menu@^1.4.4
- @radix-ui/react-switch
- @radix-ui/react-toast
- react-resizable-panels@^4.27.2
- recharts@^3.11.3
- y-prosemirror@^1.3.7
- @radix-ui/react-select
- tooltip.tsx
- sonner
- @radix-ui/react-tabs
- Header.d.ts
- useTranslation.d.ts
- commander@^15.1.0
- csrf
- @hono/node-server@^2.1.11
- on-finished@^2.4.2
- Post.tsx
- flattenForReorder
- @tiptap/extension-table-cell@^3.35.2
- parseurl@^1.3.3
- lib0
- prosemirror-commands@^1.7.2
- prosemirror-dropcursor@^1.8.4
- prosemirror-state@^1.4.4
- send@^1.2.1
- @tiptap/extension-collaboration-cursor@2.26.2
- @tiptap/extension-image@^3.35.2
- @types/ws@^8.18.2
- @tiptap/extension-table-row@^3.35.2
- ws@^8.23.2
- @tiptap/extension-task-item@^3.35.2
- @tiptap/extension-task-list@^3.35.2
- y-websocket
- @tiptap/extension-underline@^3.35.2
- @tiptap/extension-text-style@^3.35.2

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
- `TipTapEditor` --references--> `tr()`  [EXTRACTED]
  packages/cms/admin/src/components/collaboration/CollaborationToolbar.tsx → packages/cms/admin/src/lib/translate.ts
- `PluginAPI` --references--> `db`  [EXTRACTED]
  packages/cms/src/plugin-sdk/index.ts → packages/cms/src/server/db/index.ts
- `handleCancelMigration()` --calls--> `tr()`  [EXTRACTED]
  packages/cms/admin/src/components/media/MediaMigration.tsx → packages/cms/admin/src/lib/translate.ts
- `handleMigrate()` --calls--> `tr()`  [EXTRACTED]
  packages/cms/admin/src/components/media/MediaMigration.tsx → packages/cms/admin/src/lib/translate.ts
- `saveBlocks()` --calls--> `tr()`  [EXTRACTED]
  packages/cms/admin/src/components/blocks/BlocksEditor.tsx → packages/cms/admin/src/lib/translate.ts

## Import Cycles
- None detected.

## Communities (196 total, 101 thin omitted)

### Community 0 - "ref_react"
Cohesion: 0.05
Nodes (76): CollaborativeEditor(), CollaborativeEditorProps, PreviewTokenModal(), formatExpiry(), getStatusBadge(), PreviewTokenModalProps, Alert, AlertDescription (+68 more)

### Community 1 - "ContentTypesPage.tsx"
Cohesion: 0.09
Nodes (23): coerceNumber(), DynamicFields(), DynamicFieldsProps, evaluateCondition(), FieldDefinition, FieldGroup, fieldMatchesLogic(), Operator (+15 more)

### Community 2 - "schema.ts"
Cohesion: 0.02
Nodes (102): seed(), ApiKey, apiKeyLogsRelations, apiKeysRelations, Comment, commentsRelations, commentStatusEnum, Content (+94 more)

### Community 3 - "useToast"
Cohesion: 0.14
Nodes (31): defaults, driverLabels, DriverName, fieldsByDriver, StorageConfig, StorageSettings(), ButtonProps, buttonVariants (+23 more)

### Community 4 - "modules/api.ts"
Cohesion: 0.04
Nodes (95): db, apiKeyLogs, apiKeys, auditLogs, blocks, comments, content, contentTerms (+87 more)

### Community 5 - "Card"
Cohesion: 0.10
Nodes (70): App(), ProtectedRoute(), PublicRoute(), Badge(), Button, Card, CardContent, DropdownMenuContent (+62 more)

### Community 6 - "page-data.ts"
Cohesion: 0.05
Nodes (55): devTheme(), appUrl(), cookieSecure(), FieldTypeGroup, FieldTypeGroupField, extractLocaleFromPath(), getActiveTheme(), renderPage() (+47 more)

### Community 7 - "modules/auth.ts"
Cohesion: 0.11
Nodes (31): jose@^6.3.1, passwordResetTokens, authRoutes, loginSchema, registerSchema, usersRoutes, AUTH_COOKIES, baseOptions() (+23 more)

### Community 8 - "cn"
Cohesion: 0.10
Nodes (24): Header(), HeaderProps, HeaderUserMenuUser, Notification, NotificationItem(), notificationParams(), NotificationsResponse, UserMenu() (+16 more)

### Community 9 - "cms"
Cohesion: 0.06
Nodes (37): context, dockerfile, target, build, command, depends_on, environment, ports (+29 more)

### Community 10 - "dependencies"
Cohesion: 0.04
Nodes (54): dependencies, argon2@^0.45.2, bcryptjs@^3.0.3, diff@^9.0.0, drizzle-orm@^0.45.4, formidable@^3.5.4, fresh@^3.0.0, hono@^5.0.1 (+46 more)

### Community 11 - "layout/Header.tsx"
Cohesion: 0.13
Nodes (18): @radix-ui/react-popover@^1.3.4, CollaborationToolbar(), CollaborationToolbarProps, TipTapEditor, toggleCursors(), Avatar, AvatarFallback, AvatarImage (+10 more)

### Community 12 - "cms/package.json"
Cohesion: 0.05
Nodes (38): bin, okcms, @google-cloud/storage@^9.0.0, mime-types@^3.0.2, prosemirror-history@^1.5.3, prosemirror-inputrules@^1.7.0, prosemirror-keymap@^1.2.3, @tiptap/extension-code-block-lowlight@^3.35.2 (+30 more)

### Community 13 - "jobs/index.ts"
Cohesion: 0.08
Nodes (30): pool, contentMeta, contentRevisions, contentSchedules, sessions, webhookLogs, webhooks, cancelJob() (+22 more)

### Community 14 - "cli/index.ts"
Cohesion: 0.12
Nodes (14): activatePlugin(), buildPlugin(), buildTheme(), deactivatePlugin(), devTheme(), __dirname, migrate(), pkgJson (+6 more)

### Community 15 - "entry-client.tsx"
Cohesion: 0.13
Nodes (23): ThemePageData, Archive(), ArchiveProps, BlocksArea(), BlocksAreaProps, Home(), HomeProps, NotFound() (+15 more)

### Community 16 - "dependencies"
Cohesion: 0.05
Nodes (42): dependencies, axios@^1.22.0, class-variance-authority@^0.7.1, cmdk@^1.1.1, date-fns@^4.4.0, embla-carousel-react@^8.6.0, @hookform/resolvers@^7.0.14, input-otp@^1.5.0 (+34 more)

### Community 17 - "devDependencies"
Cohesion: 0.04
Nodes (49): devDependencies, autoprefixer@^10.7.1, clsx@^2.1.1, dotenv@^18.0.10, drizzle-kit@^0.31.11, handlebars@^4.7.10, lucide-react@^1.90.0, postcss@^8.5.35 (+41 more)

### Community 18 - "steps"
Cohesion: 0.07
Nodes (26): jobs, publish, name, on, push, permissions, contents, id-token (+18 more)

### Community 19 - "devDependencies"
Cohesion: 0.09
Nodes (30): lucide-react@^1.90.0, devDependencies, autoprefixer@^10.7.1, esbuild@^0.28.2, oxlint@^1.97.0, postcss@^8.5.35, tailwindcss@^4.3.5, @tailwindcss/postcss@^4.3.5 (+22 more)

### Community 20 - "create-okcms/package.json"
Cohesion: 0.05
Nodes (48): bin, create-okcms, dependencies, chalk@^6.0.1, @clack/prompts@^1.9.0, commander@^15.1.0, fs-extra@^11.4.1, handlebars@^4.7.10 (+40 more)

### Community 21 - "plugin-sdk/index.ts"
Cohesion: 0.07
Nodes (23): ActionLink, AdminManifest, AdminMenuItem, ContentColumn, DashboardWidget, DashboardWidgetComponent, DependencyManifest, Editor (+15 more)

### Community 22 - "steps"
Cohesion: 0.11
Nodes (24): runs-on, steps, jobs, build-and-test, npm-publish-dry-run, vlt-security-audit, name, runs-on (+16 more)

### Community 23 - "logger.ts"
Cohesion: 0.06
Nodes (36): options, apiLimiter, authLimiter, rateLimitMiddleware(), DEFAULT_LOCALES, flattenTranslations(), i18nRoutes, loadTranslationCatalog() (+28 more)

### Community 24 - "FUNCIONALIDADES.md"
Cohesion: 0.02
Nodes (92): 10.10 Configuração de Locale do Site, 10.11 Accessibility (a11y) + i18n, 10.1 Visão Geral, 10.2 Locales Suportados (14), 10.3 Arquitetura de Tradução, 10.4 Sistema de Carregamento (Lazy + Cache), 10.5 Detecção e Troca de Locale, 10.6 Suporte RTL (Right-to-Left) Completo (+84 more)

### Community 25 - "plugin-system.ts"
Cohesion: 0.19
Nodes (14): PluginManifest, pluginDependencies, pluginSlots, pluginConfigSchema, pluginInstallSchema, pluginQuerySchema, pluginSystemRoutes, downloadGitHubRepo() (+6 more)

### Community 26 - "StorageService"
Cohesion: 0.06
Nodes (6): AzureStorageDriver, GCSStorageDriver, LocalStorageDriver, StorageDriver, StorageService, toBuffer()

### Community 27 - "init.ts"
Cohesion: 0.27
Nodes (10): __dirname, getProjectConfig(), initCommand(), initGit(), runInstall(), copyCoreTheme(), copyDir(), CopyDirOptions (+2 more)

### Community 28 - "default/src/App.tsx"
Cohesion: 0.12
Nodes (15): App(), ThemePageData, Footer(), FooterProps, Header(), HeaderProps, MobileNavItem(), NavItem() (+7 more)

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
Nodes (77): 1. Lint + TypeCheck, 2. Unit + Integration tests, 3. Build, 4. Docker build (dev/prod), 5. Deploy preview, 6. On tag: npm publish + GitHub Release, Access Points, 🙏 Acknowledgments (+69 more)

### Community 34 - "compilerOptions"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+12 more)

### Community 35 - "ref_fs"
Cohesion: 0.16
Nodes (16): installPlugin(), adminGlobalName(), buildAdminBundle(), buildPlugin(), copyServerFiles(), copyRecursive(), __dirname, PluginManifest (+8 more)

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
Nodes (9): Block, BlockData, ContentPage, MenuData, MenuItemData, SeoData, SiteSettings, TranslationMap (+1 more)

### Community 41 - "content.ts"
Cohesion: 0.21
Nodes (14): clearHooks(), getLoadedPlugins(), HookHandler, HookName, listHooks(), LoadedPlugin, loadedPlugins, loadPluginModule() (+6 more)

### Community 42 - ".eslintrc.json"
Cohesion: 0.12
Nodes (16): extends, ignorePatterns, parser, parserOptions, ecmaVersion, project, sourceType, plugins (+8 more)

### Community 44 - "sync-version.ts"
Cohesion: 0.33
Nodes (9): syncVersion(), bumpVersion(), PACKAGES, PKG_ROOT, readJson(), readVersion(), ROOT, syncVersion() (+1 more)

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
Cohesion: 0.18
Nodes (7): ModalContext, ModalContextType, ModalProvider(), useModal(), useModalState(), globals, queryClient

### Community 50 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, esModuleInterop, jsx, lib, module, moduleResolution, noEmit, resolveJsonModule (+6 more)

### Community 52 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, db:seed, dev, lint, migrate, plugin:build, plugin:install (+6 more)

### Community 53 - "static.ts"
Cohesion: 0.18
Nodes (11): adminDir, faviconSvg, firstExisting(), pluginsDir, resolveAdminDir(), resolveFaviconSvg(), resolvePluginsDir(), resolveThemesDir() (+3 more)

### Community 54 - "useToast.tsx"
Cohesion: 0.08
Nodes (27): Toast, ToastAction, ToastActionElement, ToastClose, ToastDescription, ToastProps, ToastTitle, toastVariants (+19 more)

### Community 55 - "S3StorageDriver"
Cohesion: 0.28
Nodes (5): @aws-sdk/client-s3@^3.1189.0, @aws-sdk/s3-request-presigner@^3.1189.0, S3StorageDriver, @aws-sdk/client-s3, @aws-sdk/s3-request-presigner

### Community 56 - "BlockRenderer.tsx"
Cohesion: 0.18
Nodes (15): BlockRenderer(), BlockRendererProps, CtaBlock(), CtaContent, firstString(), GalleryBlock(), GalleryContent, GenericBlock() (+7 more)

### Community 57 - "updates"
Cohesion: 0.17
Nodes (11): registries, vlt-mirror, interval, updates, directory, package-ecosystem, registries, schedule (+3 more)

### Community 62 - "ref_url"
Cohesion: 0.32
Nodes (3): __dirname, buildTheme(), __dirname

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

### Community 76 - "FieldGroupsPage.tsx"
Cohesion: 0.10
Nodes (9): emptyForm, FieldGroup, FieldGroupField, FieldGroupFormState, FieldGroupListResponse, FieldGroupsPage(), FieldType, LocationRule (+1 more)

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
Cohesion: 0.11
Nodes (22): Layout(), LocaleSelector(), Location, navigation, NavigationItem, NavItem(), SidebarContent(), SidebarContentProps (+14 more)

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
Nodes (68): Block, BlocksEditor(), saveBlocks(), BlocksEditorProps, BlockType, FieldTypeExtension, TranslationsTab(), getStatusBadge() (+60 more)

### Community 86 - "AuthProvider"
Cohesion: 0.17
Nodes (5): AuthContext, AuthContextType, AuthProvider(), useCurrentUser(), User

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

### Community 95 - "src/index.ts"
Cohesion: 0.27
Nodes (7): templateCommand, __dirname, program, __dirname, getTemplatePath(), getTemplates(), Template

### Community 96 - "TranslationProvider"
Cohesion: 0.50
Nodes (4): TranslationProvider(), loadTranslations(), setLocaleFn(), setTranslationCatalog()

### Community 97 - "SlotWrapper"
Cohesion: 0.29
Nodes (8): renderActionLinks(), renderColumnExtensions(), renderDashboardWidgets(), renderMetaBoxes(), renderSidebarSlots(), SlotErrorBoundary, SlotWrapper(), useSlotRegistry()

### Community 98 - "TaxonomiesPage.tsx"
Cohesion: 0.29
Nodes (6): emptyTaxonomyForm, emptyTermForm, Taxonomy, TaxonomyListResponse, Term, TermListResponse

### Community 99 - "cms/tsconfig.json"
Cohesion: 0.50
Nodes (3): exclude, extends, include

### Community 100 - "Sidebar.tsx"
Cohesion: 0.40
Nodes (5): Location, navigation, NavigationItem, NavItem(), Sidebar()

### Community 101 - "build.ts"
Cohesion: 0.33
Nodes (4): build(), __dirname, DIST_DIR, ROOT

### Community 102 - "AGENTS.md"
Cohesion: 0.40
Nodes (4): Code language, Git identity, graphify, Language

### Community 103 - "docs/SECRETS_ROTATION.md"
Cohesion: 0.40
Nodes (4): Em produção, Procedimento de rotação, Rotação de Secrets — OkCMS, Secrets que devem ser rotacionados periodicamente

### Community 120 - "tooltip.tsx"
Cohesion: 0.40
Nodes (5): @radix-ui/react-tooltip@^1.4.4, Tooltip(), TooltipContent, TooltipProps, @radix-ui/react-tooltip

### Community 129 - "Post.tsx"
Cohesion: 0.52
Nodes (6): humanizeKey(), NotFound(), Post(), PostProps, renderFieldValue(), renderFlexibleContent()

### Community 130 - "flattenForReorder"
Cohesion: 0.67
Nodes (3): flattenForReorder(), handleMoveItem(), moveAmongSiblings()

## Knowledge Gaps
- **427 isolated node(s):** `plugin:prettier/recommended`, `plugin:@typescript-eslint/recommended`, `graphify`, `Language`, `Code language` (+422 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1494 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **101 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@clack/prompts` connect `create-okcms/package.json` to `init.ts`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **What connects `plugin:prettier/recommended`, `plugin:@typescript-eslint/recommended`, `graphify` to the rest of the system?**
  _427 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `ref_react` be split into smaller, more focused modules?**
  _Cohesion score 0.05339805825242718 - nodes in this community are weakly interconnected._
- **Why does `tr()` connect `ref_react` to `ContentTypesPage.tsx`, `SlotWrapper`, `useToast`, `Sidebar.tsx`, `Card`, `TaxonomiesPage.tsx`, `cn`, `layout/Header.tsx`, `FieldGroupsPage.tsx`, `Layout.tsx`, `cn`, `component-registry.tsx`, `MenusPage`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Should `ContentTypesPage.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08571428571428572 - nodes in this community are weakly interconnected._
- **Why does `yjs` connect `cms/package.json` to `ref_react`, `layout/Header.tsx`, `server/index.ts`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.021245421245421246 - nodes in this community are weakly interconnected._