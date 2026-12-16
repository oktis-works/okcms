# Plugin Development Tutorial

This tutorial builds a small OkCMS plugin with an API route, an admin page, and a sidebar entry.

## 1. Create the plugin

Start from the official scaffold:

```bash
bunx create-okcms plugin my-plugin
cd my-plugin
bun install
```

Keep the manifest in `plugin.json` and declare the permissions the plugin needs. Admin pages must use a stable `slug`, a translation key or label, and an explicit permission.

## 2. Add a server route

Register routes from the plugin server entry point. Validate request bodies with Zod and use the host permission middleware for protected data. Plugin routes are mounted below the plugin API namespace, so the browser can call them through `/api/v1/plugins/<slug>/...`.

## 3. Add an admin page

Export the page component from the admin bundle and list it in `admin.sidebar.pages`. The bundle must contain the `adminPages` export; the CMS build now rejects a manifest that advertises a page without that export.

```ts
export const adminPages = {
  overview: () => import('./pages/OverviewPage'),
};
```

Use `useTranslation`, `api`, and the shared UI components. Do not hardcode locale-specific copy in the component.

## 4. Test and package

Run:

```bash
bun test
bun run build
bun run plugin:build
```

The build validates the manifest, admin bundle, permissions, and route metadata before installation.

## 5. Runtime checklist

- Use namespaced database tables and migrations.
- Declare every permission in the manifest.
- Treat webhook deliveries as asynchronous and inspect the dead-letter queue.
- Do not store secrets in the manifest or logs.
- Add an English changelog entry when the plugin changes its public contract.
