import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { options, optionHistory, content, contentTypes, taxonomies, locales, taxonomyTerms } from '../db/schema';
import { eq, sql, and } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { requirePermission } from '../middleware/auth';
import { tracedFetch, withSpan } from '../tracing';

const seoConfigSchema = z.object({
  enabled: z.boolean().default(true),
  includeLocaleInUrl: z.boolean().default(true),
  defaultChangefreq: z.enum(['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never']).default('weekly'),
  defaultPriority: z.number().min(0).max(1).default(0.5),
  excludedContentTypes: z.array(z.string()).default([]),
  excludedTaxonomies: z.array(z.string()).default([]),
  maxUrlsPerSitemap: z.number().default(50000),
  pingSearchEngines: z.boolean().default(true),
});

export const seoRoutes = new Hono()

  // GET /api/v1/seo/config - Get SEO config
  .get('/config', requirePermission('settings:read'), async (c) => {
    const configOption = await db.query.options.findFirst({
      where: eq(options.optionKey, 'seo.config'),
    });

    const config = configOption?.optionValue as z.infer<typeof seoConfigSchema> || seoConfigSchema.parse({});

    return c.json({ data: config });
  })

  // PUT /api/v1/seo/config - Update SEO config
  .put('/config', requirePermission('settings:write'), zValidator('json', seoConfigSchema), async (c) => {
    const config = c.req.valid('json');
    const user = c.get('user');
    const requestId = c.get('requestId');

    const existing = await db.query.options.findFirst({
      where: eq(options.optionKey, 'seo.config'),
    });

    if (existing) {
      await db.insert(optionHistory).values({
        optionId: existing.id,
        oldValue: existing.optionValue,
        newValue: config,
        changedBy: user.id,
      });
      await db.update(options)
        .set({ optionValue: config, updatedAt: new Date() })
        .where(eq(options.optionKey, 'seo.config'));
    } else {
      await db.insert(options).values({
        optionKey: 'seo.config',
        optionValue: config,
        group: 'seo',
        type: 'json',
        visibility: 'admin',
      });
    }

    logger.info('seo.config.updated', 'SEO config updated', { requestId });

    return c.json({ success: true });
  })

  // POST /api/v1/seo/sitemap/generate - Generate sitemap
  .post('/sitemap/generate', requirePermission('settings:write'), async (c) => {
    const requestId = c.get('requestId');

    try {
      await generateSitemaps();
      logger.info('seo.sitemap.generated', 'Sitemaps generated', { requestId });
      return c.json({ success: true, message: 'Sitemaps generated successfully' });
    } catch (error) {
      logger.error('seo.sitemap.generate', 'Sitemap generation failed', error as Error, { requestId });
      return c.json({ error: 'Sitemap generation failed' }, 500);
    }
  })

  // GET /api/v1/seo/robots - Get robots.txt config
  .get('/robots', requirePermission('settings:read'), async (c) => {
    const configOption = await db.query.options.findFirst({
      where: eq(options.optionKey, 'seo.robots'),
    });

    const config = configOption?.optionValue as { rules: Array<{ userAgent: string; allow: string[]; disallow: string[] }>; sitemap: string } || {
      rules: [{ userAgent: '*', allow: ['/'], disallow: ['/admin/', '/api/'] }],
      sitemap: '',
    };

    return c.json({ data: config });
  })

  // PUT /api/v1/seo/robots - Update robots.txt config
  .put('/robots', requirePermission('settings:write'), zValidator('json', z.object({
    rules: z.array(z.object({
      userAgent: z.string(),
      allow: z.array(z.string()),
      disallow: z.array(z.string()),
    })),
    sitemap: z.string().url().optional(),
  })), async (c) => {
    const config = c.req.valid('json');
    const user = c.get('user');
    const requestId = c.get('requestId');

    const existing = await db.query.options.findFirst({
      where: eq(options.optionKey, 'seo.robots'),
    });

    if (existing) {
      await db.insert(optionHistory).values({
        optionId: existing.id,
        oldValue: existing.optionValue,
        newValue: config,
        changedBy: user.id,
      });
      await db.update(options)
        .set({ optionValue: config, updatedAt: new Date() })
        .where(eq(options.optionKey, 'seo.robots'));
    } else {
      await db.insert(options).values({
        optionKey: 'seo.robots',
        optionValue: config,
        group: 'seo',
        type: 'json',
        visibility: 'admin',
      });
    }

    logger.info('seo.robots.updated', 'Robots.txt config updated', { requestId });

    return c.json({ success: true });
  });

// Sitemap generation function
export async function generateSitemaps() {
  return withSpan('seo.sitemap.generate', {}, () => generateSitemapsInternal());
}

async function generateSitemapsInternal() {
  const configOption = await db.query.options.findFirst({
    where: eq(options.optionKey, 'seo.config'),
  });

  const config = configOption?.optionValue as z.infer<typeof seoConfigSchema> || seoConfigSchema.parse({});

  if (!config.enabled) return;

  const siteUrl = process.env.APP_URL || 'http://localhost:3000';
  const storageDir = process.env.SITEMAP_STORAGE_DIR || './storage/sitemaps';

  // Ensure storage directory exists
  const fs = await import('fs/promises');
  await fs.mkdir(storageDir, { recursive: true });

  // Get active locales
  const activeLocales = await db.query.locales.findMany({
    where: eq(locales.isActive, true),
    columns: { code: true },
  });
  const localeCodes = activeLocales.map(l => l.code);
  const defaultLocale = localeCodes[0] || 'en';

  // Build URLs
  const urls: Array<{ url: string; lastmod: string; changefreq: string; priority: number; alternates: Record<string, string> }> = [];

  // Home page
  for (const locale of localeCodes) {
    const homeUrl = config.includeLocaleInUrl && locale !== defaultLocale 
      ? `${siteUrl}/${locale}` 
      : siteUrl;
    
    const alternates: Record<string, string> = {};
    for (const altLocale of localeCodes) {
      const altUrl = config.includeLocaleInUrl && altLocale !== defaultLocale
        ? `${siteUrl}/${altLocale}`
        : siteUrl;
      alternates[altLocale] = altUrl;
    }
    alternates['x-default'] = siteUrl;

    urls.push({
      url: homeUrl,
      lastmod: new Date().toISOString(),
      changefreq: 'daily',
      priority: 1.0,
      alternates,
    });
  }

  // Content types with archive
  const contentTypesList = await db.query.contentTypes.findMany({
    where: and(
      eq(contentTypes.hasArchive, true),
      sql`${contentTypes.slug} NOT IN (${config.excludedContentTypes.map(s => `'${s}'`).join(',') || "''"})`
    ),
  });

  for (const ct of contentTypesList) {
    // Get published content for this type
    const publishedContent = await db.query.content.findMany({
      where: and(
        eq(content.contentTypeId, ct.id),
        eq(content.status, 'PUBLISHED'),
        sql`${content.locale} IN (${localeCodes.map(l => `'${l}'`).join(',')})`
      ),
      columns: { id: true, slug: true, locale: true, updatedAt: true, publishedAt: true },
    });

    for (const item of publishedContent) {
      const basePath = `/${ct.slug}/${item.slug}`;
      
      for (const locale of localeCodes) {
        const itemUrl = config.includeLocaleInUrl && locale !== defaultLocale
          ? `${siteUrl}/${locale}${basePath}`
          : `${siteUrl}${basePath}`;

        const alternates: Record<string, string> = {};
        for (const altLocale of localeCodes) {
          const altUrl = config.includeLocaleInUrl && altLocale !== defaultLocale
            ? `${siteUrl}/${altLocale}${basePath}`
            : `${siteUrl}${basePath}`;
          alternates[altLocale] = altUrl;
        }
        alternates['x-default'] = `${siteUrl}${basePath}`;

        urls.push({
          url: itemUrl,
          lastmod: (item.updatedAt || item.publishedAt || new Date()).toISOString(),
          changefreq: config.defaultChangefreq,
          priority: config.defaultPriority,
          alternates,
        });
      }
    }
  }

  // Taxonomies
  const taxonomiesList = await db.query.taxonomies.findMany({
    where: sql`${taxonomies.slug} NOT IN (${config.excludedTaxonomies.map(s => `'${s}'`).join(',') || "''"})`,
  });

  for (const tax of taxonomiesList) {
    const terms = await db.query.taxonomyTerms.findMany({
      where: eq(taxonomyTerms.taxonomyId, tax.id),
      columns: { id: true, slug: true },
    });

    for (const term of terms) {
      const basePath = `/${tax.slug}/${term.slug}`;
      
      for (const locale of localeCodes) {
        const termUrl = config.includeLocaleInUrl && locale !== defaultLocale
          ? `${siteUrl}/${locale}${basePath}`
          : `${siteUrl}${basePath}`;

        const alternates: Record<string, string> = {};
        for (const altLocale of localeCodes) {
          const altUrl = config.includeLocaleInUrl && altLocale !== defaultLocale
            ? `${siteUrl}/${altLocale}${basePath}`
            : `${siteUrl}${basePath}`;
          alternates[altLocale] = altUrl;
        }
        alternates['x-default'] = `${siteUrl}${basePath}`;

        urls.push({
          url: termUrl,
          lastmod: new Date().toISOString(),
          changefreq: config.defaultChangefreq,
          priority: config.defaultPriority * 0.8,
          alternates,
        });
      }
    }
  }

  // Split into chunks
  const chunks: typeof urls[] = [];
  for (let i = 0; i < urls.length; i += config.maxUrlsPerSitemap) {
    chunks.push(urls.slice(i, i + config.maxUrlsPerSitemap));
  }

  // Generate sitemap index
  let sitemapIndex = '<?xml version="1.0" encoding="UTF-8"?>\n';
  sitemapIndex += '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

  // Generate each sitemap
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const filename = i === 0 ? 'sitemap.xml' : `sitemap-${i + 1}.xml`;
    const filepath = `${storageDir}/${filename}`;

    let sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n';
    sitemap += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n';

    for (const url of chunk) {
      sitemap += `  <url>\n`;
      sitemap += `    <loc>${escapeXml(url.url)}</loc>\n`;
      sitemap += `    <lastmod>${url.lastmod.split('T')[0]}</lastmod>\n`;
      sitemap += `    <changefreq>${url.changefreq}</changefreq>\n`;
      sitemap += `    <priority>${url.priority.toFixed(1)}</priority>\n`;
      
      for (const [lang, altUrl] of Object.entries(url.alternates)) {
        sitemap += `    <xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(altUrl)}" />\n`;
      }
      
      sitemap += `  </url>\n`;
    }

    sitemap += '</urlset>';
    await fs.writeFile(filepath, sitemap);

    const sitemapUrl = `${siteUrl}/${filename}`;
    sitemapIndex += `  <sitemap>\n`;
    sitemapIndex += `    <loc>${escapeXml(sitemapUrl)}</loc>\n`;
    sitemapIndex += `    <lastmod>${new Date().toISOString().split('T')[0]}</lastmod>\n`;
    sitemapIndex += `  </sitemap>\n`;
  }

  sitemapIndex += '</sitemapindex>';
  await fs.writeFile(`${storageDir}/sitemap-index.xml`, sitemapIndex);

  // Generate locale-specific sitemaps
  for (const locale of localeCodes) {
    const localeUrls = urls.filter(u => u.alternates[locale]);
    if (localeUrls.length === 0) continue;

    let localeSitemap = '<?xml version="1.0" encoding="UTF-8"?>\n';
    localeSitemap += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n';

    for (const url of localeUrls) {
      localeSitemap += `  <url>\n`;
      localeSitemap += `    <loc>${escapeXml(url.alternates[locale])}</loc>\n`;
      localeSitemap += `    <lastmod>${url.lastmod.split('T')[0]}</lastmod>\n`;
      localeSitemap += `    <changefreq>${url.changefreq}</changefreq>\n`;
      localeSitemap += `    <priority>${url.priority.toFixed(1)}</priority>\n`;
      
      for (const [lang, altUrl] of Object.entries(url.alternates)) {
        localeSitemap += `    <xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(altUrl)}" />\n`;
      }
      
      localeSitemap += `  </url>\n`;
    }

    localeSitemap += '</urlset>';
    await fs.writeFile(`${storageDir}/sitemap-${locale}.xml`, localeSitemap);
  }

  // Generate content-type sitemaps (sitemap-{type}.xml)
  for (const ct of contentTypesList) {
    const ctUrls = urls.filter(u => {
      const basePath = `/${ct.slug}/`;
      return u.url.includes(basePath) && !u.url.includes(`${siteUrl}/${localeCodes[0]}/${ct.slug}/`);
    });
    if (ctUrls.length === 0) continue;

    let ctSitemap = '<?xml version="1.0" encoding="UTF-8"?>\n';
    ctSitemap += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n';

    for (const url of ctUrls) {
      ctSitemap += `  <url>\n`;
      ctSitemap += `    <loc>${escapeXml(url.url)}</loc>\n`;
      ctSitemap += `    <lastmod>${url.lastmod.split('T')[0]}</lastmod>\n`;
      ctSitemap += `    <changefreq>${url.changefreq}</changefreq>\n`;
      ctSitemap += `    <priority>${url.priority.toFixed(1)}</priority>\n`;
      
      for (const [lang, altUrl] of Object.entries(url.alternates)) {
        ctSitemap += `    <xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(altUrl)}" />\n`;
      }
      
      ctSitemap += `  </url>\n`;
    }

    ctSitemap += '</urlset>';
    await fs.writeFile(`${storageDir}/sitemap-${ct.slug}.xml`, ctSitemap);

    // Add to sitemap index
    sitemapIndex += `  <sitemap>\n`;
    sitemapIndex += `    <loc>${escapeXml(`${siteUrl}/sitemap-${ct.slug}.xml`)}</loc>\n`;
    sitemapIndex += `    <lastmod>${new Date().toISOString().split('T')[0]}</lastmod>\n`;
    sitemapIndex += `  </sitemap>\n`;
  }

  // Generate locale+type sitemaps (sitemap-{locale}-{type}.xml)
  for (const locale of localeCodes) {
    for (const ct of contentTypesList) {
      const ltUrls = urls.filter(u => {
        const basePath = `/${ct.slug}/`;
        return u.alternates[locale] && u.alternates[locale].includes(basePath);
      });
      if (ltUrls.length === 0) continue;

      let ltSitemap = '<?xml version="1.0" encoding="UTF-8"?>\n';
      ltSitemap += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n';

      for (const url of ltUrls) {
        ltSitemap += `  <url>\n`;
        ltSitemap += `    <loc>${escapeXml(url.alternates[locale])}</loc>\n`;
        ltSitemap += `    <lastmod>${url.lastmod.split('T')[0]}</lastmod>\n`;
        ltSitemap += `    <changefreq>${url.changefreq}</changefreq>\n`;
        ltSitemap += `    <priority>${url.priority.toFixed(1)}</priority>\n`;
        
        for (const [lang, altUrl] of Object.entries(url.alternates)) {
          ltSitemap += `    <xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(altUrl)}" />\n`;
        }
        
        ltSitemap += `  </url>\n`;
      }

      ltSitemap += '</urlset>';
      await fs.writeFile(`${storageDir}/sitemap-${locale}-${ct.slug}.xml`, ltSitemap);

      // Add to sitemap index
      sitemapIndex += `  <sitemap>\n`;
      sitemapIndex += `    <loc>${escapeXml(`${siteUrl}/sitemap-${locale}-${ct.slug}.xml`)}</loc>\n`;
      sitemapIndex += `    <lastmod>${new Date().toISOString().split('T')[0]}</lastmod>\n`;
      sitemapIndex += `  </sitemap>\n`;
    }
  }

  // Generate robots.txt
  const robotsOption = await db.query.options.findFirst({
    where: eq(options.optionKey, 'seo.robots'),
  });

  const robotsConfig = robotsOption?.optionValue as { rules: Array<{ userAgent: string; allow: string[]; disallow: string[] }>; sitemap: string } || {
    rules: [{ userAgent: '*', allow: ['/'], disallow: ['/admin/', '/api/'] }],
    sitemap: '',
  };

  let robots = '';
  for (const rule of robotsConfig.rules) {
    robots += `User-agent: ${rule.userAgent}\n`;
    for (const allow of rule.allow) {
      robots += `Allow: ${allow}\n`;
    }
    for (const disallow of rule.disallow) {
      robots += `Disallow: ${disallow}\n`;
    }
    robots += '\n';
  }

  const sitemapUrl = robotsConfig.sitemap || `${siteUrl}/sitemap-index.xml`;
  robots += `Sitemap: ${sitemapUrl}\n`;

  await fs.writeFile(`${storageDir}/robots.txt`, robots);

  // Ping search engines
  if (config.pingSearchEngines) {
    const pingUrls = [
      `https://www.google.com/ping?sitemap=${encodeURIComponent(sitemapUrl)}`,
      `https://www.bing.com/ping?sitemap=${encodeURIComponent(sitemapUrl)}`,
    ];

    for (const pingUrl of pingUrls) {
      try {
        // Never let an unreachable search engine delay startup.
        await tracedFetch(
          pingUrl,
          { signal: AbortSignal.timeout(5000) },
          { system: 'seo', operation: 'ping', propagate: false }
        );
      } catch {
        // Ignore ping failures
      }
    }
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}