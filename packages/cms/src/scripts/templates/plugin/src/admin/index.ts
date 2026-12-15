// Re-exported so the file keeps a live symbol and the example below has a
// ready import to copy when registering components.
import { registerAdminComponents } from '@oktis-works/okcms/admin-sdk';
export { registerAdminComponents };

// Register the plugin components here:
// registerAdminComponents({
//   '{{slug}}:MyField': MyField,
//   '{{slug}}:MyWidget': MyWidget,
// });

// NEW: Export admin pages for full-page routes at /plugins/{{slug}}/dashboard, /plugins/{{slug}}/settings, etc.
// Each key becomes a route. The component receives no props by default.
// export const adminPages = {
//   dashboard: DashboardPage,
//   settings: SettingsPage,
// };