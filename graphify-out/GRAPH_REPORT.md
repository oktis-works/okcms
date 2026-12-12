# Graph Report - proposal-cms-dev  (2026-12-12)

## Corpus Check
- 277 files · ~198,892 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 109 file(s) not represented in the graph (top: .map 70, .mmd 16, .hbs 12)
- WARNING: 109 of 413 files seen (26%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 2293 nodes · 5724 edges · 189 communities (98 shown, 91 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 38 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2aa0509c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Button
- cn
- schema.ts
- useTranslation
- modules/api.ts
- useToast
- page-data.ts
- middleware/auth.ts
- FieldGroupsPage.tsx
- cms
- dependencies
- CollaborationToolbar.tsx
- cms/package.json
- Card
- cli/index.ts
- entry-client.tsx
- dependencies
- devDependencies
- steps
- devDependencies
- create-okcms/package.json
- plugin-sdk/index.ts
- steps
- Layout.tsx
- plugin-system.ts
- jobs/index.ts
- StorageService
- init.ts
- default/src/App.tsx
- component-registry.tsx
- admin/package.json
- server/index.ts
- users.ts
- compilerOptions
- ref_fs
- compilerOptions
- LocalStorageDriver
- package.json
- utils/rate-limit.ts
- theme-sdk/index.ts
- content.ts
- .eslintrc.json
- scripts
- sync-version.ts
- compilerOptions
- revisions.ts
- compilerOptions
- main.tsx
- Logger
- compilerOptions
- toast.tsx
- scripts
- static.ts
- baseToast
- S3StorageDriver
- BlockRenderer.tsx
- updates
- config.ts
- FailingDriver
- devDependencies
- SchedulingListPage
- theme-runtime.ts
- MenusPage.tsx
- cn
- Page.tsx
- useToast.d.ts
- exports
- AzureStorageDriver
- GCSStorageDriver
- .oxlintrc.json
- admin/.oxlintrc.json
- AuthProvider.tsx
- useSettings.tsx
- default/src/lib/utils.ts
- compilerOptions
- services/storage.ts
- cms/.oxlintrc.json
- compilerOptions
- create-okcms/.oxlintrc.json
- sync-version.mjs
- providers/LocaleProvider.tsx
- useDraftMode.tsx
- render.ts
- CollaborativeEditor.tsx
- layout/Header.tsx
- useAuth.tsx
- conditional-logic.ts
- paths
- create-okcms/tsconfig.json
- compilerOptions
- scripts
- @playwright/test
- scripts
- oxlint
- @types/node
- TranslationProvider
- @tiptap/extension-task-list@^3.35.2
- ref_path
- cms/tsconfig.json
- engines
- lucide-react
- react-dom
- tailwind-merge
- useDraftMode.d.ts
- repository
- publishConfig
- axios
- input-otp@^1.5.0
- @radix-ui/react-aspect-ratio@^1.2.3
- @radix-ui/react-checkbox
- @radix-ui/react-hover-card@^1.2.4
- @radix-ui/react-menubar@^1.2.4
- @radix-ui/react-navigation-menu@^1.4.4
- @radix-ui/react-popover@^1.3.4
- @radix-ui/react-progress
- @radix-ui/react-slider@^1.6.4
- @radix-ui/react-slot
- @radix-ui/react-tabs
- @radix-ui/react-tooltip@^1.4.4
- react-resizable-panels@^4.27.2
- vaul@^1.1.2
- Header.d.ts
- useTranslation.d.ts
- argon2
- @aws-sdk/s3-request-presigner
- bcryptjs
- Post.tsx
- flattenForReorder
- csrf
- @google-cloud/storage
- lib0
- negotiator@^1.1.0
- on-finished@^2.4.2
- lowlight@^3.3.0
- mime-types
- ms@^2.1.3
- prosemirror-model@^1.25.13
- serve-static@^2.2.1
- prosemirror-history@^1.5.3
- prosemirror-inputrules@^1.7.0
- prosemirror-keymap@^1.2.3
- sharp@^0.35.6
- @tiptap/core@3.35.2
- @tiptap/extension-font-family@^3.35.2
- @tiptap/extension-highlight@^3.35.2
- @tiptap/extension-font-size@3.0.0-next.3
- @tiptap/extension-table-cell@^3.35.2
- @tiptap/extension-task-item@^3.35.2
- @tiptap/extension-underline@^3.35.2
- @tiptap/extension-text-style@^3.35.2
- @tiptap/starter-kit@3.35.2
- @tiptap/react@3.35.2
- ws@^8.23.2
- @types/semver@^7.8.0
- y-protocols

## God Nodes (most connected - your core abstractions)
1. `cn()` - 95 edges
2. `Button` - 88 edges
3. `Card` - 82 edges
4. `CardContent` - 82 edges
5. `useTranslation()` - 72 edges
6. `Badge()` - 66 edges
7. `useToast()` - 61 edges
8. `CardTitle` - 60 edges
9. `CardHeader` - 58 edges
10. `Input` - 54 edges

## Surprising Connections (you probably didn't know these)
- `typescript@^7.0.2` --declares--> `typescript`  [EXTRACTED]
  packages/cms/admin/package.json → package.json
- `typescript@^7.0.2` --declares--> `typescript`  [EXTRACTED]
  packages/create-okcms/package.json → package.json
- `@types/bun@^1.4.5` --declares--> `@types/bun`  [EXTRACTED]
  packages/cms/package.json → package.json
- `@types/bun@^1.4.5` --declares--> `@types/bun`  [EXTRACTED]
  packages/create-okcms/package.json → package.json
- `oxlint@^1.97.0` --declares--> `oxlint`  [EXTRACTED]
  packages/cms/admin/package.json → package.json

## Import Cycles
- None detected.

## Communities (189 total, 91 thin omitted)

### Community 0 - "Button"
Cohesion: 0.08
Nodes (58): Button, ButtonProps, buttonVariants, DropdownMenuContent, DropdownMenuItem, ConfirmContext, ConfirmContextType, ConfirmOptions (+50 more)

### Community 1 - "cn"
Cohesion: 0.05
Nodes (53): Block, BlocksEditor(), BlocksEditorProps, BlockType, coerceNumber(), DynamicFields(), DynamicFieldsProps, evaluateCondition() (+45 more)

### Community 2 - "schema.ts"
Cohesion: 0.02
Nodes (89): ApiKey, apiKeyLogsRelations, apiKeysRelations, Comment, commentsRelations, commentStatusEnum, Content, ContentMeta (+81 more)

### Community 3 - "useTranslation"
Cohesion: 0.10
Nodes (52): Badge(), BadgeProps, badgeVariants, CardHeader, CardTitle, Table, TableBody, TableCell (+44 more)

### Community 4 - "modules/api.ts"
Cohesion: 0.05
Nodes (72): getCollaborationStats(), apiKeyLogs, apiKeys, blocks, content, contentTerms, menus, optionHistory (+64 more)

### Community 5 - "useToast"
Cohesion: 0.11
Nodes (28): App(), ProtectedRoute(), PublicRoute(), CardDescription, CardFooter, Input, Label, labelVariants (+20 more)

### Community 6 - "page-data.ts"
Cohesion: 0.08
Nodes (36): contentMeta, FieldTypeGroup, FieldTypeGroupField, fieldTypeGroups, menuItems, BlockData, buildMenuTree(), buildPageData() (+28 more)

### Community 7 - "middleware/auth.ts"
Cohesion: 0.09
Nodes (38): jose@^6.3.1, passwordResetTokens, sessions, authenticateApiKey(), authMiddleware(), buildAuthUser(), hasPermission(), authRoutes (+30 more)

### Community 8 - "FieldGroupsPage.tsx"
Cohesion: 0.10
Nodes (9): emptyForm, FieldGroup, FieldGroupField, FieldGroupFormState, FieldGroupListResponse, FieldGroupsPage(), FieldType, LocationRule (+1 more)

### Community 9 - "cms"
Cohesion: 0.06
Nodes (37): context, dockerfile, target, build, command, depends_on, environment, ports (+29 more)

### Community 10 - "dependencies"
Cohesion: 0.06
Nodes (40): dependencies, @azure/storage-blob@^12.34.0, cookie@^2.0.2, drizzle-orm@^0.45.4, etag@^2.0.0, formidable@^3.5.4, hono@^5.0.1, @hono/node-server@^2.1.11 (+32 more)

### Community 11 - "CollaborationToolbar.tsx"
Cohesion: 0.09
Nodes (32): CollaborationToolbar(), CollaborationToolbarProps, TipTapEditor, toggleCursors(), Avatar, AvatarFallback, AvatarFallbackProps, AvatarImage (+24 more)

### Community 12 - "cms/package.json"
Cohesion: 0.06
Nodes (34): bin, okcms, diff@^9.0.0, fresh@^3.0.0, pg-boss@^12.41.0, prosemirror-dropcursor@^1.8.4, prosemirror-schema-list@^1.6.1, prosemirror-view@^1.44.3 (+26 more)

### Community 13 - "Card"
Cohesion: 0.14
Nodes (17): Card, CardContent, ApiKeyCardSkeleton(), StatCard(), ActivityItem(), DashboardPage(), DashboardStats, PluginCardSkeleton() (+9 more)

### Community 14 - "cli/index.ts"
Cohesion: 0.11
Nodes (15): activatePlugin(), build(), deactivatePlugin(), __dirname, migrate(), pkgJson, program, ROOT (+7 more)

### Community 15 - "entry-client.tsx"
Cohesion: 0.15
Nodes (18): ThemePageData, Archive(), ArchiveProps, BlocksArea(), Home(), HomeProps, NotFound(), NotFoundProps (+10 more)

### Community 16 - "dependencies"
Cohesion: 0.07
Nodes (28): dependencies, clsx@^2.1.1, cmdk@^1.1.1, date-fns@^4.4.0, embla-carousel-react@^8.6.0, @hookform/resolvers@^7.0.14, @radix-ui/react-accordion@^1.3.4, @radix-ui/react-avatar@^1.3.4 (+20 more)

### Community 17 - "devDependencies"
Cohesion: 0.07
Nodes (25): devDependencies, clsx@^2.1.1, dotenv@^18.0.10, drizzle-kit@^0.31.11, postcss@^8.5.35, react@^19.3.1, @types/bcryptjs@^3.0.0, @types/cookie@^1.0.0 (+17 more)

### Community 18 - "steps"
Cohesion: 0.07
Nodes (26): jobs, publish, name, on, push, permissions, contents, id-token (+18 more)

### Community 19 - "devDependencies"
Cohesion: 0.07
Nodes (27): devDependencies, autoprefixer@^10.7.1, esbuild@^0.28.2, postcss@^8.5.35, tailwindcss@^4.3.5, @tailwindcss/postcss@^4.3.5, @types/react@^19.3.3, @types/react-dom@^19.3.0 (+19 more)

### Community 20 - "create-okcms/package.json"
Cohesion: 0.09
Nodes (26): commander@^15.1.0, handlebars@^4.7.10, commander, handlebars, bin, create-okcms, dependencies, chalk@^6.0.1 (+18 more)

### Community 21 - "plugin-sdk/index.ts"
Cohesion: 0.07
Nodes (23): ActionLink, AdminManifest, AdminMenuItem, ContentColumn, DashboardWidget, DashboardWidgetComponent, DependencyManifest, Editor (+15 more)

### Community 22 - "steps"
Cohesion: 0.11
Nodes (24): runs-on, steps, jobs, build-and-test, npm-publish-dry-run, vlt-security-audit, name, runs-on (+16 more)

### Community 23 - "Layout.tsx"
Cohesion: 0.31
Nodes (8): Layout(), LocaleSelector(), Location, navigation, NavigationItem, NavItem(), UserMenu(), UserMenuUser

### Community 24 - "plugin-system.ts"
Cohesion: 0.18
Nodes (15): PluginManifest, pluginDependencies, plugins, pluginSlots, pluginConfigSchema, pluginInstallSchema, pluginQuerySchema, pluginSystemRoutes (+7 more)

### Community 25 - "jobs/index.ts"
Cohesion: 0.08
Nodes (31): db, pool, auditLogs, comments, contentSchedules, media, webhookLogs, webhooks (+23 more)

### Community 27 - "init.ts"
Cohesion: 0.16
Nodes (17): __dirname, getProjectConfig(), initCommand(), initGit(), runInstall(), templateCommand, __dirname, program (+9 more)

### Community 28 - "default/src/App.tsx"
Cohesion: 0.12
Nodes (15): App(), ThemePageData, Footer(), FooterProps, Header(), HeaderProps, MobileNavItem(), NavItem() (+7 more)

### Community 29 - "component-registry.tsx"
Cohesion: 0.07
Nodes (35): Location, navigation, NavigationItem, NavItem(), Sidebar(), byPriority(), componentListeners, emptyRegistry (+27 more)

### Community 30 - "admin/package.json"
Cohesion: 0.09
Nodes (21): next-themes@^0.4.6, @radix-ui/react-dialog@^1.3.4, @radix-ui/react-label@^2.1.20, @radix-ui/react-scroll-area@^1.4.3, @radix-ui/react-select@^2.4.4, @radix-ui/react-separator@^1.2.3, react@^19.3.1, sonner@^2.0.8 (+13 more)

### Community 31 - "server/index.ts"
Cohesion: 0.08
Nodes (35): authorizeCollaborationAccess(), awarenessStore, broadcastAwareness(), clientStore, CollaborationWSData, createCollaborationWebSocketHandler(), docStore, getAwareness() (+27 more)

### Community 33 - "users.ts"
Cohesion: 0.16
Nodes (18): seed(), contentTypeTaxonomy, fieldTypeExtensions, locales, permissions, rolePermissions, roles, userRoles (+10 more)

### Community 34 - "compilerOptions"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+12 more)

### Community 35 - "ref_fs"
Cohesion: 0.17
Nodes (17): buildPlugin(), installPlugin(), adminGlobalName(), buildAdminBundle(), buildPlugin(), copyServerFiles(), copyRecursive(), __dirname (+9 more)

### Community 36 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+11 more)

### Community 38 - "package.json"
Cohesion: 0.13
Nodes (18): devDependencies, @changesets/cli@^3.2.0, @playwright/test@^1.66.0, prettier@^3.10.2, typescript@^7.0.2, vitest@^5.1.2, prettier, typescript (+10 more)

### Community 39 - "utils/rate-limit.ts"
Cohesion: 0.11
Nodes (23): trustProxy(), clientIpMiddleware(), hono, ContextVariableMap, apiLimiter, authLimiter, rateLimitMiddleware(), MAX_FILE_SIZE (+15 more)

### Community 40 - "theme-sdk/index.ts"
Cohesion: 0.11
Nodes (9): Block, BlockData, ContentPage, MenuData, MenuItemData, SeoData, SiteSettings, TranslationMap (+1 more)

### Community 41 - "content.ts"
Cohesion: 0.12
Nodes (21): contentTypes, contentCreateSchema, contentQuerySchema, contentRoutes, contentUpdateSchema, syncContentMeta(), clearHooks(), emitHook() (+13 more)

### Community 42 - ".eslintrc.json"
Cohesion: 0.12
Nodes (16): extends, ignorePatterns, parser, parserOptions, ecmaVersion, project, sourceType, plugins (+8 more)

### Community 43 - "scripts"
Cohesion: 0.12
Nodes (17): scripts, build, db:seed, dev, dev:admin, dev:theme, lint, migrate (+9 more)

### Community 44 - "sync-version.ts"
Cohesion: 0.33
Nodes (9): syncVersion(), bumpVersion(), PACKAGES, PKG_ROOT, readJson(), readVersion(), ROOT, syncVersion() (+1 more)

### Community 45 - "compilerOptions"
Cohesion: 0.12
Nodes (17): compilerOptions, allowImportingTsExtensions, allowSyntheticDefaultImports, composite, declaration, declarationMap, esModuleInterop, forceConsistentCasingInFileNames (+9 more)

### Community 46 - "revisions.ts"
Cohesion: 0.28
Nodes (8): contentRevisions, DiffResult, diffToString(), generateDiff(), restoreSchema, RevisionData, revisionQuerySchema, revisionsRoutes

### Community 47 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowSyntheticDefaultImports, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module, moduleResolution (+8 more)

### Community 48 - "main.tsx"
Cohesion: 0.14
Nodes (8): ConfirmProvider(), ModalContext, ModalContextType, ModalProvider(), useModal(), useModalState(), globals, queryClient

### Community 49 - "Logger"
Cohesion: 0.15
Nodes (10): requireSecret(), csrfMiddleware(), EXEMPT_PATHS, MUTATION_METHODS, CsrfRequest, getCsrfTokenFromRequest(), SECRET, tokens (+2 more)

### Community 50 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, esModuleInterop, jsx, lib, module, moduleResolution, noEmit, resolveJsonModule (+6 more)

### Community 51 - "toast.tsx"
Cohesion: 0.15
Nodes (13): class-variance-authority@^0.7.1, @radix-ui/react-toast@^1.3.4, Toast, ToastAction, ToastActionElement, ToastClose, ToastDescription, ToastProps (+5 more)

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
Cohesion: 0.19
Nodes (13): BlockRenderer(), BlockRendererProps, CtaBlock(), CtaContent, GalleryBlock(), GalleryContent, HeroBlock(), HeroContent (+5 more)

### Community 57 - "updates"
Cohesion: 0.17
Nodes (11): registries, vlt-mirror, interval, updates, directory, package-ecosystem, registries, schedule (+3 more)

### Community 58 - "config.ts"
Cohesion: 0.15
Nodes (14): devTheme(), devTheme(), appUrl(), cookieSecure(), corsOrigins(), isDevelopment(), isProduction(), mailTransport() (+6 more)

### Community 60 - "devDependencies"
Cohesion: 0.18
Nodes (11): @types/bun@^1.4.5, @types/bun, @types/bun@^1.4.5, devDependencies, prettier@^3.10.2, @types/bun@^1.4.5, @types/fs-extra@^11.0.4, vitest@^5.1.2 (+3 more)

### Community 61 - "SchedulingListPage"
Cohesion: 0.38
Nodes (5): SchedulingListPage(), cancelSchedule(), getStatusBadge(), loadSchedules(), retrySchedule()

### Community 62 - "theme-runtime.ts"
Cohesion: 0.23
Nodes (10): buildTheme(), PageData, buildThemeInDev(), clearThemeCache(), getThemeRenderer(), preloadThemes(), resolveThemeEntry(), rebuild() (+2 more)

### Community 63 - "MenusPage.tsx"
Cohesion: 0.09
Nodes (11): collectDescendantIds(), CONTENT_ITEM_TYPES, ContentOption, emptyItemForm, emptyMenuForm, Menu, MenuItem, MenuItemType (+3 more)

### Community 64 - "cn"
Cohesion: 0.05
Nodes (53): TranslationsTab(), getStatusBadge(), TranslationsTabProps, DriverInfo, initialState, MediaMigration(), MigrationJobResponse, MigrationState (+45 more)

### Community 65 - "Page.tsx"
Cohesion: 0.60
Nodes (4): NotFound(), Page(), PageProps, renderFlexibleContent()

### Community 67 - "exports"
Cohesion: 0.20
Nodes (10): import, types, exports, ./admin-sdk, ./plugin-sdk, ./theme-sdk, import, types (+2 more)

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

### Community 76 - "services/storage.ts"
Cohesion: 0.18
Nodes (4): FileInfo, PutOptions, PutResult, UrlOptions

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

### Community 81 - "providers/LocaleProvider.tsx"
Cohesion: 0.25
Nodes (4): LocaleContext, LocaleContextType, LocaleProvider(), LOCALES

### Community 82 - "useDraftMode.tsx"
Cohesion: 0.25
Nodes (4): DraftModeContext, DraftModeContextType, DraftModeProvider(), useDraftMode()

### Community 83 - "render.ts"
Cohesion: 0.28
Nodes (7): getAvailableTemplates(), getTemplateSource(), saveTemplate(), templateCache, TemplateData, TEMPLATES_DIR, emailTemplatesRoutes

### Community 84 - "CollaborativeEditor.tsx"
Cohesion: 0.29
Nodes (6): CollaborativeEditor(), CollaborativeEditorProps, y-websocket@^3.1.0, yjs@^13.6.33, y-websocket, yjs

### Community 85 - "layout/Header.tsx"
Cohesion: 0.18
Nodes (11): Header(), HeaderProps, HeaderUserMenuUser, NotificationItem(), UserMenu(), getSystemTheme(), Theme, ThemeContext (+3 more)

### Community 86 - "useAuth.tsx"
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

### Community 93 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, test, typecheck

### Community 94 - "oxlint"
Cohesion: 0.50
Nodes (4): oxlint@^1.97.0, oxlint, oxlint@^1.97.0, oxlint@^1.97.0

### Community 95 - "@types/node"
Cohesion: 0.50
Nodes (4): @types/node@^26.6.12, @types/node, @types/node@^26.6.12, @types/node@^26.6.12

### Community 96 - "TranslationProvider"
Cohesion: 0.67
Nodes (3): TranslationProvider(), loadTranslations(), setLocaleFn()

### Community 98 - "ref_path"
Cohesion: 0.23
Nodes (6): __dirname, buildTheme(), flatten(), i18nTranslationRoutes, readCatalog(), __dirname

### Community 99 - "cms/tsconfig.json"
Cohesion: 0.50
Nodes (3): exclude, extends, include

### Community 100 - "engines"
Cohesion: 0.67
Nodes (3): engines, bun, node

### Community 101 - "lucide-react"
Cohesion: 0.67
Nodes (3): lucide-react@^1.90.0, lucide-react@^1.90.0, lucide-react

### Community 102 - "react-dom"
Cohesion: 0.67
Nodes (3): react-dom@^19.3.1, react-dom@^19.3.1, react-dom

### Community 103 - "tailwind-merge"
Cohesion: 0.67
Nodes (3): tailwind-merge@^3.7.3, tailwind-merge@^3.7.3, tailwind-merge

### Community 106 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 107 - "publishConfig"
Cohesion: 0.67
Nodes (3): publishConfig, access, registry

### Community 129 - "Post.tsx"
Cohesion: 0.52
Nodes (6): humanizeKey(), NotFound(), Post(), PostProps, renderFieldValue(), renderFlexibleContent()

### Community 130 - "flattenForReorder"
Cohesion: 0.67
Nodes (3): flattenForReorder(), handleMoveItem(), moveAmongSiblings()

## Knowledge Gaps
- **2 isolated node(s):** `plugin:prettier/recommended`, `plugin:@typescript-eslint/recommended`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 1052 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **91 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `hono` connect `modules/api.ts` to `users.ts`, `ref_path`, `utils/rate-limit.ts`, `middleware/auth.ts`, `content.ts`, `dependencies`, `cms/package.json`, `revisions.ts`, `Logger`, `plugin-sdk/index.ts`, `static.ts`, `plugin-system.ts`, `jobs/index.ts`, `config.ts`, `server/index.ts`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **What connects `plugin:prettier/recommended`, `plugin:@typescript-eslint/recommended` to the rest of the system?**
  _2 weakly-connected nodes found - possible missing edges._
- **Should `Button` be split into smaller, more focused modules?**
  _Cohesion score 0.0776255707762557 - nodes in this community are weakly interconnected._
- **Why does `@tanstack/react-query` connect `Button` to `cn`, `cn`, `useTranslation`, `FieldGroupsPage.tsx`, `Card`, `dependencies`, `main.tsx`, `component-registry.tsx`, `admin/package.json`, `MenusPage.tsx`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Should `cn` be split into smaller, more focused modules?**
  _Cohesion score 0.05006839945280438 - nodes in this community are weakly interconnected._
- **Why does `drizzle-orm` connect `jobs/index.ts` to `users.ts`, `schema.ts`, `modules/api.ts`, `page-data.ts`, `middleware/auth.ts`, `utils/rate-limit.ts`, `content.ts`, `dependencies`, `cms/package.json`, `revisions.ts`, `plugin-system.ts`, `server/index.ts`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.022222222222222223 - nodes in this community are weakly interconnected._