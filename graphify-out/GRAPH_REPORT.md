# Graph Report - proposal-cms-dev  (2026-12-12)

## Corpus Check
- 281 files · ~199,448 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 109 file(s) not represented in the graph (top: .map 70, .mmd 16, .hbs 12)
- WARNING: 109 of 417 files seen (26%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 2340 nodes · 6157 edges · 195 communities (90 shown, 105 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 38 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `524c835d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ref_react
- cn
- schema.ts
- useTranslation
- modules/api.ts
- Button
- page-data.ts
- modules/auth.ts
- FieldGroupsPage.tsx
- cms
- dependencies
- layout/Header.tsx
- cms/package.json
- field-groups.ts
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
- next-themes@^0.4.6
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
- ssr.ts
- sync-version.ts
- compilerOptions
- revisions.ts
- compilerOptions
- main.tsx
- Logger
- compilerOptions
- class-variance-authority
- scripts
- static.ts
- useToast.tsx
- S3StorageDriver
- BlockRenderer.tsx
- updates
- config.ts
- FailingDriver
- middleware/auth.ts
- loadSchedules
- theme-runtime.ts
- MenusPage.tsx
- useToast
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
- collaboration/index.ts
- render.ts
- useCollaboration.ts
- ContentListPage.tsx
- useAuth.tsx
- conditional-logic.ts
- paths
- create-okcms/tsconfig.json
- compilerOptions
- scripts
- src/index.ts
- field-type-merger.ts
- vitest.setup.ts
- fetchSessions
- TranslationProvider
- @tiptap/extension-task-list@^3.35.2
- ref_path
- cms/tsconfig.json
- drizzle-kit
- clsx@^2.1.1
- embla-carousel-react@^8.6.0
- tailwind-merge@^3.7.3
- useDraftMode.d.ts
- repository
- @radix-ui/react-avatar
- useApiClient.tsx
- input-otp@^1.5.0
- @radix-ui/react-aspect-ratio@^1.2.3
- @radix-ui/react-checkbox
- @radix-ui/react-context-menu@^2.4.4
- @radix-ui/react-menubar@^1.2.4
- @radix-ui/react-label
- @radix-ui/react-popover@^1.3.4
- @radix-ui/react-progress
- @radix-ui/react-slider@^1.6.4
- @radix-ui/react-slot
- @radix-ui/react-tabs
- @radix-ui/react-tooltip@^1.4.4
- @radix-ui/react-scroll-area
- vaul@^1.1.2
- Header.d.ts
- useTranslation.d.ts
- @radix-ui/react-select
- @radix-ui/react-separator
- @aws-sdk/s3-request-presigner
- bcryptjs
- Post.tsx
- flattenForReorder
- csrf
- @google-cloud/storage
- lib0
- react-day-picker@^10.0.2
- sonner
- diff
- mime-types
- ms@^2.1.3
- formidable@^3.5.4
- fresh@^3.0.0
- prosemirror-history@^1.5.3
- prosemirror-inputrules@^1.7.0
- pg-boss
- prosemirror-commands@^1.7.2
- @tiptap/core@3.35.2
- prosemirror-dropcursor@^1.8.4
- @tiptap/extension-highlight@^3.35.2
- @tiptap/extension-font-size@3.0.0-next.3
- prosemirror-gapcursor@^1.4.1
- prosemirror-state@^1.4.4
- @tiptap/extension-underline@^3.35.2
- @tiptap/extension-text-style@^3.35.2
- @tiptap/starter-kit@3.35.2
- send@^1.2.1
- @tiptap/extension-collaboration@3.35.2
- @tiptap/extension-image@^3.35.2
- @tiptap/extension-link@^3.35.2
- @tiptap/extension-placeholder@^3.35.2
- @tiptap/extension-table@^3.35.2
- @tiptap/extension-text-align@^3.35.2
- @tiptap/pm@^3.35.2
- y-prosemirror@^1.3.7

## God Nodes (most connected - your core abstractions)
1. `cn()` - 115 edges
2. `Button` - 94 edges
3. `Card` - 82 edges
4. `CardContent` - 82 edges
5. `useTranslation()` - 72 edges
6. `Badge()` - 64 edges
7. `useToast()` - 61 edges
8. `CardTitle` - 60 edges
9. `CardHeader` - 58 edges
10. `Input` - 58 edges

## Surprising Connections (you probably didn't know these)
- `getStatusBadge()` --calls--> `Badge()`  [EXTRACTED]
  packages/cms/admin/src/components/i18n/TranslationsTab.tsx → packages/cms/admin/src/components/ui/badge.tsx
- `getStatusBadge()` --calls--> `Badge()`  [EXTRACTED]
  packages/cms/admin/src/components/scheduler/PublishScheduler.tsx → packages/cms/admin/src/components/ui/badge.tsx
- `DropdownMenuSubTrigger` --calls--> `cn()`  [EXTRACTED]
  packages/cms/admin/src/components/ui/dropdown-menu.tsx → packages/cms/admin/src/lib/utils.ts
- `DropdownMenuSubContent` --calls--> `cn()`  [EXTRACTED]
  packages/cms/admin/src/components/ui/dropdown-menu.tsx → packages/cms/admin/src/lib/utils.ts
- `DropdownMenuCheckboxItem` --calls--> `cn()`  [EXTRACTED]
  packages/cms/admin/src/components/ui/dropdown-menu.tsx → packages/cms/admin/src/lib/utils.ts

## Import Cycles
- None detected.

## Communities (195 total, 105 thin omitted)

### Community 0 - "ref_react"
Cohesion: 0.06
Nodes (83): PreviewTokenModalProps, Alert, AlertDescription, AlertTitle, alertVariants, BadgeProps, ButtonProps, DialogContent (+75 more)

### Community 1 - "cn"
Cohesion: 0.05
Nodes (72): Block, BlocksEditor(), BlocksEditorProps, BlockType, CollaborativeEditor(), CollaborativeEditorProps, coerceNumber(), DynamicFields() (+64 more)

### Community 2 - "schema.ts"
Cohesion: 0.02
Nodes (89): ApiKey, apiKeyLogsRelations, apiKeysRelations, Comment, commentsRelations, commentStatusEnum, Content, ContentMeta (+81 more)

### Community 3 - "useTranslation"
Cohesion: 0.09
Nodes (60): App(), Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle, Table (+52 more)

### Community 4 - "modules/api.ts"
Cohesion: 0.07
Nodes (39): locales, menus, optionHistory, themeConfigHistory, themes, requirePermission(), auditQuerySchema, auditRoutes (+31 more)

### Community 5 - "Button"
Cohesion: 0.12
Nodes (32): Badge(), badgeVariants, Button, buttonVariants, DropdownMenuContent, DropdownMenuItem, useCurrentLocale(), useTranslation() (+24 more)

### Community 6 - "page-data.ts"
Cohesion: 0.09
Nodes (29): contentMeta, fieldTypeGroups, menuItems, BlockData, buildMenuTree(), buildPageData(), buildSeoData(), ContentPage (+21 more)

### Community 7 - "modules/auth.ts"
Cohesion: 0.15
Nodes (22): passwordResetTokens, sessions, renderTemplate(), hasPermission(), authRoutes, loginSchema, registerSchema, MailMessage (+14 more)

### Community 9 - "cms"
Cohesion: 0.06
Nodes (37): context, dockerfile, target, build, command, depends_on, environment, ports (+29 more)

### Community 10 - "dependencies"
Cohesion: 0.04
Nodes (48): dependencies, argon2@^0.45.2, cookie@^2.0.2, drizzle-orm@^0.45.4, etag@^2.0.0, hono@^5.0.1, @hono/node-server@^2.1.11, @hono/zod-validator@^0.9.1 (+40 more)

### Community 11 - "layout/Header.tsx"
Cohesion: 0.13
Nodes (20): CollaborationToolbar(), TipTapEditor, toggleCursors(), Header(), HeaderProps, HeaderUserMenuUser, NotificationItem(), UserMenu() (+12 more)

### Community 12 - "cms/package.json"
Cohesion: 0.06
Nodes (32): bin, okcms, @azure/storage-blob@^12.34.0, commander@^15.1.0, prosemirror-model@^1.25.13, prosemirror-view@^1.44.3, sharp@^0.35.6, @tiptap/extension-collaboration-cursor@2.26.2 (+24 more)

### Community 13 - "field-groups.ts"
Cohesion: 0.09
Nodes (22): blocks, contentTerms, contentTypeTaxonomy, fieldTypeExtensions, taxonomies, taxonomyTerms, fieldGroupCreateSchema, fieldGroupQuerySchema (+14 more)

### Community 14 - "cli/index.ts"
Cohesion: 0.09
Nodes (17): activatePlugin(), build(), buildPlugin(), buildTheme(), deactivatePlugin(), __dirname, migrate(), pkgJson (+9 more)

### Community 15 - "entry-client.tsx"
Cohesion: 0.15
Nodes (18): ThemePageData, Archive(), ArchiveProps, BlocksArea(), Home(), HomeProps, NotFound(), NotFoundProps (+10 more)

### Community 16 - "dependencies"
Cohesion: 0.07
Nodes (30): dependencies, cmdk@^1.1.1, date-fns@^4.4.0, @hookform/resolvers@^7.0.14, lucide-react@^1.90.0, @radix-ui/react-accordion@^1.3.4, @radix-ui/react-dialog@^1.3.4, @radix-ui/react-dropdown-menu@^2.2.4 (+22 more)

### Community 17 - "devDependencies"
Cohesion: 0.04
Nodes (45): devDependencies, autoprefixer@^10.7.1, clsx@^2.1.1, handlebars@^4.7.10, lucide-react@^1.90.0, postcss@^8.5.35, react@^19.3.1, react-dom@^19.3.1 (+37 more)

### Community 18 - "steps"
Cohesion: 0.07
Nodes (26): jobs, publish, name, on, push, permissions, contents, id-token (+18 more)

### Community 19 - "devDependencies"
Cohesion: 0.10
Nodes (28): devDependencies, autoprefixer@^10.7.1, esbuild@^0.28.2, oxlint@^1.97.0, postcss@^8.5.35, tailwindcss@^4.3.5, @tailwindcss/postcss@^4.3.5, @types/react@^19.3.3 (+20 more)

### Community 20 - "create-okcms/package.json"
Cohesion: 0.05
Nodes (48): bin, create-okcms, dependencies, chalk@^6.0.1, @clack/prompts@^1.9.0, commander@^15.1.0, fs-extra@^11.4.1, handlebars@^4.7.10 (+40 more)

### Community 21 - "plugin-sdk/index.ts"
Cohesion: 0.07
Nodes (23): ActionLink, AdminManifest, AdminMenuItem, ContentColumn, DashboardWidget, DashboardWidgetComponent, DependencyManifest, Editor (+15 more)

### Community 22 - "steps"
Cohesion: 0.11
Nodes (24): runs-on, steps, jobs, build-and-test, npm-publish-dry-run, vlt-security-audit, name, runs-on (+16 more)

### Community 23 - "Layout.tsx"
Cohesion: 0.16
Nodes (18): Layout(), LocaleSelector(), Location, navigation, NavigationItem, NavItem(), SidebarContent(), SidebarContentProps (+10 more)

### Community 24 - "plugin-system.ts"
Cohesion: 0.20
Nodes (15): PluginManifest, pluginDependencies, plugins, pluginSlots, pluginConfigSchema, pluginInstallSchema, pluginQuerySchema, pluginSystemRoutes (+7 more)

### Community 25 - "jobs/index.ts"
Cohesion: 0.09
Nodes (27): db, pool, auditLogs, comments, content, contentSchedules, webhookLogs, webhooks (+19 more)

### Community 27 - "init.ts"
Cohesion: 0.27
Nodes (10): __dirname, getProjectConfig(), initCommand(), initGit(), runInstall(), copyCoreTheme(), copyDir(), CopyDirOptions (+2 more)

### Community 28 - "default/src/App.tsx"
Cohesion: 0.12
Nodes (15): App(), ThemePageData, Footer(), FooterProps, Header(), HeaderProps, MobileNavItem(), NavItem() (+7 more)

### Community 29 - "component-registry.tsx"
Cohesion: 0.08
Nodes (35): Location, navigation, NavigationItem, NavItem(), Sidebar(), byPriority(), componentListeners, emptyRegistry (+27 more)

### Community 31 - "server/index.ts"
Cohesion: 0.12
Nodes (25): authorizeCollaborationAccess(), createCollaborationWebSocketHandler(), startAutoPersist(), isProduction(), mailTransport(), requireSecret(), closePool(), testConnection() (+17 more)

### Community 33 - "users.ts"
Cohesion: 0.18
Nodes (16): seed(), contentTypes, permissions, rolePermissions, roles, userRoles, passwordChangeSchema, userCreateSchema (+8 more)

### Community 34 - "compilerOptions"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+12 more)

### Community 35 - "ref_fs"
Cohesion: 0.18
Nodes (16): installPlugin(), adminGlobalName(), buildAdminBundle(), buildPlugin(), copyServerFiles(), copyRecursive(), __dirname, PluginManifest (+8 more)

### Community 36 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+11 more)

### Community 38 - "package.json"
Cohesion: 0.05
Nodes (43): devDependencies, @changesets/cli@^3.2.0, oxlint@^1.97.0, @playwright/test@^1.66.0, prettier@^3.10.2, @types/bun@^1.4.5, @types/node@^26.6.12, typescript@^7.0.2 (+35 more)

### Community 39 - "utils/rate-limit.ts"
Cohesion: 0.10
Nodes (25): media, options, apiLimiter, authLimiter, rateLimitMiddleware(), MAX_FILE_SIZE, mediaMigrateSchema, mediaQuerySchema (+17 more)

### Community 40 - "theme-sdk/index.ts"
Cohesion: 0.11
Nodes (9): Block, BlockData, ContentPage, MenuData, MenuItemData, SeoData, SiteSettings, TranslationMap (+1 more)

### Community 41 - "content.ts"
Cohesion: 0.14
Nodes (20): contentCreateSchema, contentQuerySchema, contentRoutes, contentUpdateSchema, syncContentMeta(), clearHooks(), emitHook(), getLoadedPlugins() (+12 more)

### Community 42 - ".eslintrc.json"
Cohesion: 0.12
Nodes (16): extends, ignorePatterns, parser, parserOptions, ecmaVersion, project, sourceType, plugins (+8 more)

### Community 43 - "ssr.ts"
Cohesion: 0.15
Nodes (17): jose@^6.3.1, previewTokens, extractLocaleFromPath(), getActiveTheme(), renderPage(), ssrRoutes, resolveTemplateKey(), getTokenExpiry() (+9 more)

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
Cohesion: 0.09
Nodes (13): getSystemTheme(), ThemeProvider(), DraftModeContext, DraftModeContextType, DraftModeProvider(), useDraftMode(), ModalContext, ModalContextType (+5 more)

### Community 49 - "Logger"
Cohesion: 0.16
Nodes (9): csrfMiddleware(), EXEMPT_PATHS, MUTATION_METHODS, CsrfRequest, getCsrfTokenFromRequest(), SECRET, tokens, validateCsrfToken() (+1 more)

### Community 50 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, esModuleInterop, jsx, lib, module, moduleResolution, noEmit, resolveJsonModule (+6 more)

### Community 51 - "class-variance-authority"
Cohesion: 0.14
Nodes (8): class-variance-authority@^0.7.1, @radix-ui/react-toast@^1.3.4, react-resizable-panels@^4.27.2, zod@^4.6.7, zod, class-variance-authority, @radix-ui/react-toast, react-resizable-panels

### Community 52 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, db:seed, dev, lint, migrate, plugin:build, plugin:install (+6 more)

### Community 53 - "static.ts"
Cohesion: 0.18
Nodes (11): adminDir, faviconSvg, firstExisting(), pluginsDir, resolveAdminDir(), resolveFaviconSvg(), resolvePluginsDir(), resolveThemesDir() (+3 more)

### Community 54 - "useToast.tsx"
Cohesion: 0.07
Nodes (31): Toast, ToastAction, ToastActionElement, ToastClose, ToastDescription, ToastProps, ToastTitle, toastVariants (+23 more)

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
Cohesion: 0.14
Nodes (11): devTheme(), devTheme(), appUrl(), cookieSecure(), corsOrigins(), isDevelopment(), PACKAGE_ROOT, trustProxy() (+3 more)

### Community 60 - "middleware/auth.ts"
Cohesion: 0.13
Nodes (16): apiKeyLogs, apiKeys, users, authenticateApiKey(), authMiddleware(), AuthUser, buildAuthUser(), hono (+8 more)

### Community 61 - "loadSchedules"
Cohesion: 0.67
Nodes (3): cancelSchedule(), loadSchedules(), retrySchedule()

### Community 62 - "theme-runtime.ts"
Cohesion: 0.29
Nodes (10): PageData, buildThemeInDev(), clearThemeCache(), getThemeRenderer(), preloadThemes(), renderTheme(), resolveThemeEntry(), rebuild() (+2 more)

### Community 64 - "useToast"
Cohesion: 0.10
Nodes (17): TranslationsTab(), getStatusBadge(), TranslationsTabProps, PreviewTokenModal(), formatExpiry(), getStatusBadge(), Checkbox, PreviewToken (+9 more)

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

### Community 82 - "collaboration/index.ts"
Cohesion: 0.16
Nodes (15): awarenessStore, broadcastAwareness(), clientStore, CollaborationWSData, docStore, getAwareness(), getCollaborationStats(), getContentIdFromWs() (+7 more)

### Community 83 - "render.ts"
Cohesion: 0.36
Nodes (10): deleteTemplate(), getAvailableTemplates(), getTemplateSource(), isValidTemplateName(), saveTemplate(), templateCache, TemplateData, templatePath() (+2 more)

### Community 84 - "useCollaboration.ts"
Cohesion: 0.20
Nodes (10): CollaborationToolbarProps, Tooltip(), TooltipContent, TooltipProps, getCsrfToken(), getUserColor(), useCollaboration(), UseCollaborationOptions (+2 more)

### Community 85 - "ContentListPage.tsx"
Cohesion: 0.17
Nodes (10): DropdownMenuCheckboxItem, DropdownMenuRadioItem, DropdownMenuShortcut(), DropdownMenuSubContent, DropdownMenuSubTrigger, ItemProps, LabelProps, SubTriggerProps (+2 more)

### Community 86 - "useAuth.tsx"
Cohesion: 0.14
Nodes (8): ProtectedRoute(), PublicRoute(), AuthContext, AuthContextType, AuthProvider(), useAuth(), useCurrentUser(), User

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

### Community 92 - "src/index.ts"
Cohesion: 0.27
Nodes (7): templateCommand, __dirname, program, __dirname, getTemplatePath(), getTemplates(), Template

### Community 93 - "field-type-merger.ts"
Cohesion: 0.36
Nodes (7): FieldTypeGroup, FieldTypeGroupField, getFieldDefaultValue(), mergeFieldTypeGroupsWithValues(), ResolvedField, resolveFieldValue(), validateFieldValue()

### Community 95 - "fetchSessions"
Cohesion: 0.67
Nodes (3): fetchSessions(), refreshSessions(), terminateSession()

### Community 96 - "TranslationProvider"
Cohesion: 0.67
Nodes (3): TranslationProvider(), loadTranslations(), setLocaleFn()

### Community 98 - "ref_path"
Cohesion: 0.32
Nodes (3): __dirname, buildTheme(), __dirname

### Community 99 - "cms/tsconfig.json"
Cohesion: 0.50
Nodes (3): exclude, extends, include

### Community 106 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 129 - "Post.tsx"
Cohesion: 0.52
Nodes (6): humanizeKey(), NotFound(), Post(), PostProps, renderFieldValue(), renderFlexibleContent()

### Community 130 - "flattenForReorder"
Cohesion: 0.67
Nodes (3): flattenForReorder(), handleMoveItem(), moveAmongSiblings()

## Knowledge Gaps
- **2 isolated node(s):** `plugin:@typescript-eslint/recommended`, `plugin:prettier/recommended`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 1048 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **105 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `hono` connect `modules/api.ts` to `users.ts`, `utils/rate-limit.ts`, `modules/auth.ts`, `content.ts`, `dependencies`, `ssr.ts`, `cms/package.json`, `field-groups.ts`, `revisions.ts`, `Logger`, `render.ts`, `plugin-sdk/index.ts`, `static.ts`, `plugin-system.ts`, `jobs/index.ts`, `config.ts`, `middleware/auth.ts`, `server/index.ts`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **What connects `plugin:@typescript-eslint/recommended`, `plugin:prettier/recommended` to the rest of the system?**
  _2 weakly-connected nodes found - possible missing edges._
- **Should `ref_react` be split into smaller, more focused modules?**
  _Cohesion score 0.05564738292011019 - nodes in this community are weakly interconnected._
- **Why does `yjs` connect `dependencies` to `cn`, `collaboration/index.ts`, `useCollaboration.ts`, `cms/package.json`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Should `cn` be split into smaller, more focused modules?**
  _Cohesion score 0.04751557293930175 - nodes in this community are weakly interconnected._
- **Why does `dependencies` connect `dependencies` to `bcryptjs`, `csrf`, `@google-cloud/storage`, `lib0`, `diff`, `mime-types`, `ms@^2.1.3`, `formidable@^3.5.4`, `cms/package.json`, `fresh@^3.0.0`, `prosemirror-history@^1.5.3`, `pg-boss`, `prosemirror-commands@^1.7.2`, `prosemirror-inputrules@^1.7.0`, `prosemirror-dropcursor@^1.8.4`, `@tiptap/core@3.35.2`, `@tiptap/extension-font-size@3.0.0-next.3`, `prosemirror-gapcursor@^1.4.1`, `prosemirror-state@^1.4.4`, `@tiptap/extension-highlight@^3.35.2`, `@tiptap/extension-text-style@^3.35.2`, `@tiptap/extension-underline@^3.35.2`, `send@^1.2.1`, `@tiptap/extension-collaboration@3.35.2`, `@tiptap/extension-image@^3.35.2`, `@tiptap/extension-link@^3.35.2`, `@tiptap/starter-kit@3.35.2`, `ssr.ts`, `S3StorageDriver`, `@tiptap/extension-placeholder@^3.35.2`, `@tiptap/extension-table@^3.35.2`, `@tiptap/extension-text-align@^3.35.2`, `@tiptap/pm@^3.35.2`, `y-prosemirror@^1.3.7`, `@tiptap/extension-task-list@^3.35.2`, `@aws-sdk/s3-request-presigner`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.022222222222222223 - nodes in this community are weakly interconnected._