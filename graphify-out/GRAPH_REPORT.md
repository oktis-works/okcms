# Graph Report - proposal-cms-dev  (2026-12-12)

## Corpus Check
- 285 files · ~209,682 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 109 file(s) not represented in the graph (top: .map 70, .mmd 16, .hbs 12)
- WARNING: 109 of 421 files seen (26%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 2358 nodes · 6236 edges · 174 communities (86 shown, 88 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 38 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `80a6906b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ref_react
- TranslationsTab.tsx
- schema.ts
- useToast
- modules/api.ts
- Card
- page-data.ts
- modules/auth.ts
- PreviewTokenModal.tsx
- cms
- dependencies
- layout/Header.tsx
- cms/package.json
- FieldGroupsPage
- cli/index.ts
- entry-client.tsx
- admin/package.json
- devDependencies
- steps
- devDependencies
- create-okcms/package.json
- plugin-sdk/index.ts
- steps
- Layout.tsx
- i18n-translations.ts
- plugin-system.ts
- StorageService
- init.ts
- default/src/App.tsx
- component-registry.tsx
- Button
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
- @radix-ui/react-dropdown-menu
- sync-version.ts
- compilerOptions
- middleware/auth.ts
- compilerOptions
- main.tsx
- @radix-ui/react-scroll-area
- compilerOptions
- @radix-ui/react-separator
- scripts
- static.ts
- useToast.tsx
- S3StorageDriver
- BlockRenderer.tsx
- updates
- dev-theme.ts
- FailingDriver
- @radix-ui/react-slot
- loadSchedules
- theme-runtime.ts
- sonner
- providers/ThemeProvider.tsx
- entry-client.tsx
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
- loadTemplates
- cn
- AuthProvider
- conditional-logic.ts
- paths
- create-okcms/tsconfig.json
- compilerOptions
- scripts
- vaul@^1.1.2
- field-type-merger.ts
- hono
- fetchSessions
- TranslationProvider
- @tiptap/extension-task-list@^3.35.2
- vitest.setup.ts
- cms/tsconfig.json
- drizzle-kit
- bcryptjs
- formidable@^3.5.4
- mime-types
- useDraftMode.d.ts
- repository
- prosemirror-dropcursor@^1.8.4
- useApiClient.tsx
- prosemirror-gapcursor@^1.4.1
- prosemirror-history@^1.5.3
- prosemirror-inputrules@^1.7.0
- send@^1.2.1
- @tiptap/core@3.35.2
- @tiptap/extension-collaboration@3.35.2
- @tiptap/extension-font-size@3.0.0-next.3
- @tiptap/extension-table@^3.35.2
- @tiptap/extension-underline@^3.35.2
- y-prosemirror@^1.3.7
- tooltip.tsx
- Header.d.ts
- useTranslation.d.ts
- @aws-sdk/s3-request-presigner
- Post.tsx
- flattenForReorder
- csrf
- @google-cloud/storage
- lib0
- diff
- ms@^2.1.3
- fresh@^3.0.0
- pg-boss
- prosemirror-commands@^1.7.2
- @tiptap/extension-highlight@^3.35.2
- prosemirror-state@^1.4.4
- @tiptap/extension-text-style@^3.35.2
- @tiptap/starter-kit@3.35.2
- @tiptap/extension-image@^3.35.2
- @tiptap/extension-link@^3.35.2
- @tiptap/extension-placeholder@^3.35.2
- @tiptap/extension-text-align@^3.35.2
- @tiptap/pm@^3.35.2

## God Nodes (most connected - your core abstractions)
1. `cn()` - 115 edges
2. `Button` - 94 edges
3. `Card` - 82 edges
4. `CardContent` - 82 edges
5. `useTranslation()` - 72 edges
6. `Badge()` - 64 edges
7. `useToast()` - 63 edges
8. `CardTitle` - 60 edges
9. `Input` - 58 edges
10. `CardHeader` - 58 edges

## Surprising Connections (you probably didn't know these)
- `PluginAPI` --references--> `db`  [EXTRACTED]
  packages/cms/src/plugin-sdk/index.ts → packages/cms/src/server/db/index.ts
- `getStatusBadge()` --calls--> `Badge()`  [EXTRACTED]
  packages/cms/admin/src/components/i18n/TranslationsTab.tsx → packages/cms/admin/src/components/ui/badge.tsx
- `formatScheduledAt()` --calls--> `formatDate()`  [EXTRACTED]
  packages/cms/admin/src/components/scheduler/PublishScheduler.tsx → packages/cms/admin/src/lib/utils.ts
- `getStatusBadge()` --calls--> `Badge()`  [EXTRACTED]
  packages/cms/admin/src/components/scheduler/PublishScheduler.tsx → packages/cms/admin/src/components/ui/badge.tsx
- `SheetFooter()` --calls--> `cn()`  [EXTRACTED]
  packages/cms/admin/src/components/ui/sheet.tsx → packages/cms/admin/src/lib/utils.ts

## Import Cycles
- None detected.

## Communities (174 total, 88 thin omitted)

### Community 0 - "ref_react"
Cohesion: 0.06
Nodes (70): BadgeProps, badgeVariants, Checkbox, DialogContent, DialogDescription, DialogFooter(), DialogHeader(), DialogOverlay (+62 more)

### Community 1 - "TranslationsTab.tsx"
Cohesion: 0.24
Nodes (7): TranslationsTab(), getStatusBadge(), TranslationsTabProps, SUPPORTED_LOCALES, TranslationLocale, TranslationsResponse, useTranslations()

### Community 2 - "schema.ts"
Cohesion: 0.02
Nodes (95): ApiKey, apiKeyLogsRelations, apiKeysRelations, Comment, commentsRelations, commentStatusEnum, Content, ContentMeta (+87 more)

### Community 3 - "useToast"
Cohesion: 0.17
Nodes (22): CardDescription, CardFooter, Input, InputProps, Label, labelVariants, useAuth(), useToast() (+14 more)

### Community 4 - "modules/api.ts"
Cohesion: 0.05
Nodes (75): db, pool, blocks, comments, content, contentSchedules, contentTypes, contentTypeTaxonomy (+67 more)

### Community 5 - "Card"
Cohesion: 0.10
Nodes (62): App(), ProtectedRoute(), PublicRoute(), Card, CardContent, CardHeader, CardTitle, Table (+54 more)

### Community 6 - "page-data.ts"
Cohesion: 0.10
Nodes (28): contentMeta, fieldTypeGroups, menuItems, BlockData, buildMenuTree(), buildPageData(), buildSeoData(), ContentPage (+20 more)

### Community 7 - "modules/auth.ts"
Cohesion: 0.10
Nodes (35): jose@^6.3.1, cookieSecure(), passwordResetTokens, sessions, hasPermission(), authRoutes, loginSchema, registerSchema (+27 more)

### Community 8 - "PreviewTokenModal.tsx"
Cohesion: 0.21
Nodes (10): PreviewTokenModal(), formatExpiry(), getStatusBadge(), PreviewTokenModalProps, Alert, AlertDescription, AlertTitle, alertVariants (+2 more)

### Community 9 - "cms"
Cohesion: 0.06
Nodes (37): context, dockerfile, target, build, command, depends_on, environment, ports (+29 more)

### Community 10 - "dependencies"
Cohesion: 0.04
Nodes (48): dependencies, argon2@^0.45.2, cookie@^2.0.2, drizzle-orm@^0.45.4, etag@^2.0.0, hono@^5.0.1, @hono/node-server@^2.1.11, @hono/zod-validator@^0.9.1 (+40 more)

### Community 11 - "layout/Header.tsx"
Cohesion: 0.11
Nodes (20): @radix-ui/react-avatar@^1.3.4, @radix-ui/react-popover@^1.3.4, CollaborationToolbar(), CollaborationToolbarProps, TipTapEditor, toggleCursors(), Avatar, AvatarFallback (+12 more)

### Community 12 - "cms/package.json"
Cohesion: 0.06
Nodes (32): bin, okcms, @azure/storage-blob@^12.34.0, commander@^15.1.0, prosemirror-model@^1.25.13, prosemirror-view@^1.44.3, sharp@^0.35.6, @tiptap/extension-collaboration-cursor@2.26.2 (+24 more)

### Community 14 - "cli/index.ts"
Cohesion: 0.09
Nodes (19): __dirname, activatePlugin(), build(), buildTheme(), deactivatePlugin(), __dirname, migrate(), pkgJson (+11 more)

### Community 15 - "entry-client.tsx"
Cohesion: 0.21
Nodes (12): Archive(), ArchiveProps, BlocksArea(), BlocksAreaProps, Home(), HomeProps, NotFound(), NotFoundProps (+4 more)

### Community 16 - "admin/package.json"
Cohesion: 0.04
Nodes (69): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, cmdk@^1.1.1, date-fns@^4.4.0, embla-carousel-react@^8.6.0, @hookform/resolvers@^7.0.14, input-otp@^1.5.0 (+61 more)

### Community 17 - "devDependencies"
Cohesion: 0.04
Nodes (45): devDependencies, autoprefixer@^10.7.1, clsx@^2.1.1, handlebars@^4.7.10, lucide-react@^1.90.0, postcss@^8.5.35, react@^19.3.1, react-dom@^19.3.1 (+37 more)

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
Nodes (23): ActionLink, AdminManifest, AdminMenuItem, ContentColumn, DashboardWidget, DashboardWidgetComponent, DependencyManifest, Editor (+15 more)

### Community 22 - "steps"
Cohesion: 0.11
Nodes (24): runs-on, steps, jobs, build-and-test, npm-publish-dry-run, vlt-security-audit, name, runs-on (+16 more)

### Community 23 - "Layout.tsx"
Cohesion: 0.16
Nodes (18): Layout(), LocaleSelector(), Location, navigation, NavigationItem, NavItem(), SidebarContent(), SidebarContentProps (+10 more)

### Community 24 - "i18n-translations.ts"
Cohesion: 0.83
Nodes (3): flatten(), i18nTranslationRoutes, readCatalog()

### Community 25 - "plugin-system.ts"
Cohesion: 0.16
Nodes (15): PluginManifest, pluginDependencies, plugins, pluginSlots, pluginConfigSchema, pluginInstallSchema, pluginQuerySchema, pluginSystemRoutes (+7 more)

### Community 27 - "init.ts"
Cohesion: 0.15
Nodes (17): __dirname, getProjectConfig(), initCommand(), initGit(), runInstall(), templateCommand, __dirname, program (+9 more)

### Community 28 - "default/src/App.tsx"
Cohesion: 0.12
Nodes (15): App(), ThemePageData, Footer(), FooterProps, Header(), HeaderProps, MobileNavItem(), NavItem() (+7 more)

### Community 29 - "component-registry.tsx"
Cohesion: 0.08
Nodes (35): Location, navigation, NavigationItem, NavItem(), Sidebar(), byPriority(), componentListeners, emptyRegistry (+27 more)

### Community 30 - "Button"
Cohesion: 0.09
Nodes (26): UserMenu(), Badge(), Button, DropdownMenuContent, DropdownMenuItem, formatDate(), formatRelativeTime(), ApiKeyCard() (+18 more)

### Community 31 - "server/index.ts"
Cohesion: 0.08
Nodes (35): authorizeCollaborationAccess(), awarenessStore, broadcastAwareness(), clientStore, CollaborationWSData, createCollaborationWebSocketHandler(), docStore, getAwareness() (+27 more)

### Community 33 - "users.ts"
Cohesion: 0.18
Nodes (16): seed(), fieldTypeExtensions, permissions, rolePermissions, roles, userRoles, passwordChangeSchema, userCreateSchema (+8 more)

### Community 34 - "compilerOptions"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+12 more)

### Community 35 - "ref_fs"
Cohesion: 0.16
Nodes (18): buildPlugin(), installPlugin(), adminGlobalName(), buildAdminBundle(), buildPlugin(), copyServerFiles(), copyRecursive(), __dirname (+10 more)

### Community 36 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+11 more)

### Community 38 - "package.json"
Cohesion: 0.05
Nodes (43): devDependencies, @changesets/cli@^3.2.0, oxlint@^1.97.0, @playwright/test@^1.66.0, prettier@^3.10.2, @types/bun@^1.4.5, @types/node@^26.6.12, typescript@^7.0.2 (+35 more)

### Community 39 - "utils/rate-limit.ts"
Cohesion: 0.07
Nodes (33): requireSecret(), auditLogs, AUDIT_METHODS, AUDIT_PATHS, auditMiddleware(), csrfMiddleware(), EXEMPT_PATHS, MUTATION_METHODS (+25 more)

### Community 40 - "theme-sdk/index.ts"
Cohesion: 0.11
Nodes (9): Block, BlockData, ContentPage, MenuData, MenuItemData, SeoData, SiteSettings, TranslationMap (+1 more)

### Community 41 - "content.ts"
Cohesion: 0.13
Nodes (22): contentTerms, contentCreateSchema, contentQuerySchema, contentRoutes, contentUpdateSchema, syncContentMeta(), syncContentTerms(), clearHooks() (+14 more)

### Community 42 - ".eslintrc.json"
Cohesion: 0.12
Nodes (16): extends, ignorePatterns, parser, parserOptions, ecmaVersion, project, sourceType, plugins (+8 more)

### Community 44 - "sync-version.ts"
Cohesion: 0.33
Nodes (9): syncVersion(), bumpVersion(), PACKAGES, PKG_ROOT, readJson(), readVersion(), ROOT, syncVersion() (+1 more)

### Community 45 - "compilerOptions"
Cohesion: 0.12
Nodes (17): compilerOptions, allowImportingTsExtensions, allowSyntheticDefaultImports, composite, declaration, declarationMap, esModuleInterop, forceConsistentCasingInFileNames (+9 more)

### Community 46 - "middleware/auth.ts"
Cohesion: 0.09
Nodes (27): getCollaborationStats(), persistDoc(), apiKeyLogs, apiKeys, contentRevisions, users, authenticateApiKey(), authMiddleware() (+19 more)

### Community 47 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowSyntheticDefaultImports, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module, moduleResolution (+8 more)

### Community 48 - "main.tsx"
Cohesion: 0.13
Nodes (11): AuthContext, AuthContextType, useCurrentUser(), User, ModalContext, ModalContextType, ModalProvider(), useModal() (+3 more)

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
Cohesion: 0.05
Nodes (38): PublishScheduler(), formatScheduledAt(), getStatusBadge(), handleDaysOfWeekChange(), handleRecurrenceChange(), handleSubmit(), isFormValid(), Toast (+30 more)

### Community 55 - "S3StorageDriver"
Cohesion: 0.35
Nodes (3): @aws-sdk/client-s3@^3.1189.0, S3StorageDriver, @aws-sdk/client-s3

### Community 56 - "BlockRenderer.tsx"
Cohesion: 0.18
Nodes (15): BlockRenderer(), BlockRendererProps, CtaBlock(), CtaContent, firstString(), GalleryBlock(), GalleryContent, GenericBlock() (+7 more)

### Community 57 - "updates"
Cohesion: 0.17
Nodes (11): registries, vlt-mirror, interval, updates, directory, package-ecosystem, registries, schedule (+3 more)

### Community 58 - "dev-theme.ts"
Cohesion: 0.25
Nodes (3): devTheme(), devTheme(), appUrl()

### Community 61 - "loadSchedules"
Cohesion: 0.67
Nodes (3): cancelSchedule(), loadSchedules(), retrySchedule()

### Community 62 - "theme-runtime.ts"
Cohesion: 0.16
Nodes (20): corsOrigins(), isDevelopment(), isProduction(), mailTransport(), PACKAGE_ROOT, renderTemplate(), validateProductionConfig(), PageData (+12 more)

### Community 64 - "providers/ThemeProvider.tsx"
Cohesion: 0.29
Nodes (6): getSystemTheme(), Theme, ThemeContext, ThemeContextType, ThemeProvider(), useTheme()

### Community 65 - "entry-client.tsx"
Cohesion: 0.18
Nodes (11): ThemePageData, NotFound(), Page(), PageProps, renderFlexibleContent(), payload, root, templates (+3 more)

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
Cohesion: 0.36
Nodes (10): deleteTemplate(), getAvailableTemplates(), getTemplateSource(), isValidTemplateName(), saveTemplate(), templateCache, TemplateData, templatePath() (+2 more)

### Community 84 - "loadTemplates"
Cohesion: 0.67
Nodes (3): deleteTemplate(), loadTemplates(), saveTemplate()

### Community 85 - "cn"
Cohesion: 0.04
Nodes (85): Block, BlocksEditor(), BlocksEditorProps, BlockType, FieldTypeExtension, CollaborativeEditor(), CollaborativeEditorProps, coerceNumber() (+77 more)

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

### Community 93 - "field-type-merger.ts"
Cohesion: 0.24
Nodes (7): FieldTypeGroup, FieldTypeGroupField, getFieldDefaultValue(), mergeFieldTypeGroupsWithValues(), ResolvedField, resolveFieldValue(), validateFieldValue()

### Community 94 - "hono"
Cohesion: 0.14
Nodes (13): trustProxy(), menus, clientIpMiddleware(), hono, ContextVariableMap, menuCreateSchema, menuItemCreateSchema, menuItemUpdateSchema (+5 more)

### Community 95 - "fetchSessions"
Cohesion: 0.67
Nodes (3): fetchSessions(), refreshSessions(), terminateSession()

### Community 96 - "TranslationProvider"
Cohesion: 0.67
Nodes (3): TranslationProvider(), loadTranslations(), setLocaleFn()

### Community 99 - "cms/tsconfig.json"
Cohesion: 0.50
Nodes (3): exclude, extends, include

### Community 106 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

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
- **2 isolated node(s):** `plugin:prettier/recommended`, `plugin:@typescript-eslint/recommended`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 1058 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **88 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@clack/prompts` connect `create-okcms/package.json` to `init.ts`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **What connects `plugin:prettier/recommended`, `plugin:@typescript-eslint/recommended` to the rest of the system?**
  _2 weakly-connected nodes found - possible missing edges._
- **Should `ref_react` be split into smaller, more focused modules?**
  _Cohesion score 0.05798969072164949 - nodes in this community are weakly interconnected._
- **Why does `dependencies` connect `dependencies` to `csrf`, `@google-cloud/storage`, `lib0`, `modules/auth.ts`, `diff`, `ms@^2.1.3`, `cms/package.json`, `fresh@^3.0.0`, `pg-boss`, `prosemirror-commands@^1.7.2`, `@tiptap/extension-highlight@^3.35.2`, `prosemirror-state@^1.4.4`, `@tiptap/extension-text-style@^3.35.2`, `@tiptap/starter-kit@3.35.2`, `@tiptap/extension-image@^3.35.2`, `@tiptap/extension-link@^3.35.2`, `S3StorageDriver`, `@tiptap/extension-placeholder@^3.35.2`, `@tiptap/extension-text-align@^3.35.2`, `@tiptap/pm@^3.35.2`, `@tiptap/extension-task-list@^3.35.2`, `bcryptjs`, `formidable@^3.5.4`, `mime-types`, `prosemirror-dropcursor@^1.8.4`, `prosemirror-gapcursor@^1.4.1`, `prosemirror-history@^1.5.3`, `prosemirror-inputrules@^1.7.0`, `send@^1.2.1`, `@tiptap/core@3.35.2`, `@tiptap/extension-collaboration@3.35.2`, `@tiptap/extension-font-size@3.0.0-next.3`, `@tiptap/extension-table@^3.35.2`, `@tiptap/extension-underline@^3.35.2`, `y-prosemirror@^1.3.7`, `@aws-sdk/s3-request-presigner`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.021262886597938145 - nodes in this community are weakly interconnected._
- **Why does `yjs` connect `dependencies` to `layout/Header.tsx`, `cms/package.json`, `cn`, `server/index.ts`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Should `modules/api.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0469177361666316 - nodes in this community are weakly interconnected._