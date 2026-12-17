/**
 * Minimal Theme - Headless setup without public theme.
 *
 * This theme provides only the API + Admin surface. No public SSR theme
 * components are included. Consumers (mobile apps, SPAs, etc.) should
 * consume the OkCMS API directly.
 */

export interface MinimalThemeConfig {
  siteTitle: string;
  apiBaseUrl: string;
}

export const defaultConfig: MinimalThemeConfig = {
  siteTitle: 'OkCMS Headless',
  apiBaseUrl: '/api/v1',
};

export default defaultConfig;
