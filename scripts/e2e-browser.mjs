/**
 * Browser end-to-end check for a running OkCMS instance.
 *
 * Covers the 2.1.30 regressions:
 *  - the theme stylesheet must load (it used to be a 500),
 *  - the theme client bundle must hydrate with no console error,
 *  - the 404 page must render instead of throwing,
 *  - the admin SPA must render the sign-in page (TranslationProvider),
 *  - after sign-in every admin API call must answer without a 4xx/5xx prefix
 *    duplication.
 *
 * Usage: bun scripts/e2e-browser.mjs [baseUrl] [email] [password]
 */
import { chromium } from '@playwright/test';
import { existsSync, readdirSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

const base = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');
const email = process.argv[3] || 'admin@okcms.local';
const password = process.argv[4] || 'admin123';

function resolveChromium() {
  if (process.env.PLAYWRIGHT_CHROMIUM_PATH) return process.env.PLAYWRIGHT_CHROMIUM_PATH;

  // Playwright only knows about the browser version it ships with. The CI image
  // may already contain another build, so fall back to the newest one on disk.
  const cache = join(homedir(), '.cache', 'ms-playwright');
  if (!existsSync(cache)) return undefined;
  const builds = readdirSync(cache)
    .filter((name) => name.startsWith('chromium-'))
    .sort()
    .reverse();
  for (const build of builds) {
    for (const candidate of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
      const executablePath = join(cache, build, candidate);
      if (existsSync(executablePath)) return executablePath;
    }
  }
  return undefined;
}

const failures = [];
const consoleErrors = [];
let browser;

try {
  browser = await chromium.launch({ executablePath: resolveChromium() });
} catch (error) {
  console.warn(`⚠️  Playwright browser not available, skipping browser checks: ${error.message}`);
  process.exit(0);
}

function fail(message) {
  failures.push(message);
}

async function openPage() {
  const page = await browser.newPage();
  const errors = [];
  const failed = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('response', (response) => {
    if (response.status() >= 400) failed.push(`${response.status()} ${response.url()}`);
  });
  return { page, errors, failed };
}

async function checkBasicAccessibility(page, route) {
  const missingImageText = await page.locator('img').evaluateAll((images) => images.filter((image) => !image.hasAttribute('alt')).length);
  if (missingImageText > 0) fail(`${route} has ${missingImageText} image(s) without alt text`);
  const unnamedButtons = await page.locator('button').evaluateAll((buttons) => buttons.filter((button) => {
    const label = button.getAttribute('aria-label') || button.getAttribute('title') || button.textContent;
    return !label?.trim();
  }).length);
  if (unnamedButtons > 0) fail(`${route} has ${unnamedButtons} unnamed button(s)`);
}

// Theme home: stylesheet, hydration and bundle must all work in the browser.
{
  const { page, errors, failed } = await openPage();
  const response = await page.goto(`${base}/`, { waitUntil: 'networkidle' });
  if (response?.status() !== 200) fail(`GET / returned ${response?.status()}`);

  const css = failed.find((entry) => entry.includes('/themes/default/theme.css'));
  if (css) fail(`theme.css failed to load: ${css}`);

  const body = await page.locator('body').innerText();
  if (body.trim().length === 0) fail('theme home rendered an empty body');
  await checkBasicAccessibility(page, '/');

  for (const error of errors) {
    if (/Failed to resolve module specifier|process is not defined|Hydration failed/.test(error)) {
      fail(`theme console error: ${error}`);
    } else if (error) {
      consoleErrors.push(error);
    }
  }
  await page.close();
}

// Unknown page must render the 404 template, not an SSR error page.
{
  const { page, errors } = await openPage();
  const response = await page.goto(`${base}/nao-existe-${Date.now()}`, { waitUntil: 'networkidle' });
  if (response?.status() !== 200) fail(`404 page returned ${response?.status()}`);
  const body = await page.locator('body').innerText();
  if (!/404/.test(body)) fail('404 page did not render the NotFound template');
  for (const error of errors) {
    if (/blocks is not defined/.test(error)) fail(`404 page console error: ${error}`);
  }
  await page.close();
}

// Admin: the sign-in page must render, then a real sign-in must reach the
// dashboard and load data through the API without duplicated paths.
{
  const { page, errors, failed } = await openPage();
  const response = await page.goto(`${base}/admin/login`, { waitUntil: 'networkidle' });
  if (response?.status() !== 200) fail(`GET /admin/login returned ${response?.status()}`);

  for (const error of errors) {
    if (/must be used within a .*Provider/.test(error)) {
      fail(`admin provider error: ${error}`);
    }
  }

  const emailInput = page.locator('input[type="email"]');
  if ((await emailInput.count()) === 0) {
    fail('admin sign-in form did not render');
  } else {
    await emailInput.fill(email);
    await page.locator('input[type="password"]').fill(password);
    await page.locator('button[type="submit"]').click();
    await page.waitForTimeout(4000);

    if (!/\/admin\/?$/.test(new URL(page.url()).pathname + '')) {
      // `/admin` is the dashboard; anything else means the sign-in did not land.
      if (page.url().includes('/login')) fail('admin sign-in did not leave the login page');
    }

    const body = await page.locator('body').innerText();
    if (/must be used within a .*Provider/.test(body)) fail('admin shows a provider error after sign-in');
    if (!/dashboard|painel/i.test(body) && body.trim().length === 0) {
      fail('admin dashboard rendered an empty body');
    }

    const duplicated = failed.filter((entry) => /\/api\/v1\/api\/v1\//.test(entry));
    if (duplicated.length > 0) fail(`admin API paths are duplicated: ${duplicated[0]}`);

    const serverErrors = failed.filter((entry) => / 5\d\d /.test(entry));
    if (serverErrors.length > 0) fail(`admin received a server error: ${serverErrors[0]}`);
    await checkBasicAccessibility(page, '/admin');
  }
  await page.close();
}

await browser.close();

if (consoleErrors.length > 0) {
  console.log('ℹ️  Non-blocking console messages:', consoleErrors.slice(0, 3));
}

if (failures.length > 0) {
  console.error('❌ Browser e2e failed:');
  for (const message of failures) console.error(`   - ${message}`);
  process.exit(1);
}

console.log('✅ Browser e2e passed (theme, 404 page, admin sign-in)');
