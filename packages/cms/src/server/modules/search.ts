import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { content, contentTypes, taxonomies, taxonomyTerms, media, users } from '../db/schema';
import { eq, ilike, or, and, desc, asc, count, SQL } from 'drizzle-orm';



const searchQuerySchema = z.object({
  q: z.string().min(1).max(200),
  type: z.enum(['all', 'content', 'taxonomies', 'media']).default('all'),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  contentType: z.string().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'TRASHED', 'PENDING']).optional(),
});

const searchContentSchema = z.object({
  q: z.string().min(1).max(200),
  contentType: z.string().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'TRASHED', 'PENDING']).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export const searchRoutes = new Hono()

  // GET /api/v1/search - Global search across content, taxonomies, media
  .get('/', zValidator('query', searchQuerySchema), async (c) => {
    const { q, type, page, limit, contentType, status } = c.req.valid('query');
    const offset = (page - 1) * limit;
    const searchTerm = `%${q}%`;

    const results: {
      content?: Array<{ id: string; title: string; slug: string; excerpt: string | null; contentType: { name: string; slug: string }; status: string; publishedAt: string | null; featuredImage: { url: string; altText: string | null } | null }>;
      taxonomies?: Array<{ id: string; name: string; slug: string; type: string; termsCount: number }>;
      media?: Array<{ id: string; filename: string; originalFilename: string; mimeType: string; url: string; sizeBytes: number }>;
      total: number;
    } = { total: 0 };

    const searchConditions: SQL[] = [
      or(
        ilike(content.title, searchTerm),
        ilike(content.excerpt, searchTerm),
        ilike(content.slug, searchTerm)
      )!
    ];

    if (contentType) {
      searchConditions.push(eq(content.contentTypeId, contentType));
    }
    if (status) {
      searchConditions.push(eq(content.status, status));
    }

    if (type === 'all' || type === 'content') {
      const [contentItems, totalResult] = await Promise.all([
        db.select({
          id: content.id,
          title: content.title,
          slug: content.slug,
          excerpt: content.excerpt,
          contentTypeName: contentTypes.name,
          contentTypeSlug: contentTypes.slug,
          status: content.status,
          publishedAt: content.publishedAt,
          featuredImageId: content.featuredImageId,
        })
          .from(content)
          .leftJoin(contentTypes, eq(content.contentTypeId, contentTypes.id))
          .where(and(...searchConditions))
          .orderBy(desc(content.publishedAt), desc(content.updatedAt))
          .limit(limit)
          .offset(offset),
        db.select({ count: count() }).from(content).where(and(...searchConditions)),
      ]);

      // Fetch featured images for content items
      const featuredImageIds = contentItems
        .map(item => item.featuredImageId)
        .filter((id): id is string => id !== null);

      let featuredImages: Map<string, { url: string; altText: string | null }> = new Map();
      if (featuredImageIds.length > 0) {
        const images = await db.select({
          id: media.id,
          url: media.url,
          altText: media.altText,
        }).from(media).where(and(...featuredImageIds.map(id => eq(media.id, id))));
        featuredImages = new Map(images.map(img => [img.id, { url: img.url, altText: img.altText }]));
      }

      results.content = contentItems.map(item => ({
        id: item.id,
        title: item.title,
        slug: item.slug,
        excerpt: item.excerpt,
        contentType: { name: item.contentTypeName || '', slug: item.contentTypeSlug || '' },
        status: item.status,
        publishedAt: item.publishedAt?.toISOString() || null,
        featuredImage: item.featuredImageId ? featuredImages.get(item.featuredImageId) || null : null,
      }));
      results.total += Number(totalResult[0]?.count || 0);
    }

    if (type === 'all' || type === 'taxonomies') {
      const taxonomyConditions: SQL[] = [
        or(
          ilike(taxonomies.name, searchTerm),
          ilike(taxonomies.slug, searchTerm)
        )!
      ];

      const taxonomyItems = await db.select({
        id: taxonomies.id,
        name: taxonomies.name,
        slug: taxonomies.slug,
      })
        .from(taxonomies)
        .where(and(...taxonomyConditions))
        .orderBy(asc(taxonomies.name))
        .limit(limit)
        .offset(offset);

      // Get terms count for each taxonomy
      const taxonomyIds = taxonomyItems.map(t => t.id);
      let termsCountMap: Map<string, number> = new Map();
      if (taxonomyIds.length > 0) {
        const termsCounts = await db.select({
          taxonomyId: taxonomyTerms.taxonomyId,
          count: count(),
        })
          .from(taxonomyTerms)
          .where(and(...taxonomyIds.map(id => eq(taxonomyTerms.taxonomyId, id))))
          .groupBy(taxonomyTerms.taxonomyId);
        termsCountMap = new Map(termsCounts.map(t => [t.taxonomyId, Number(t.count)]));
      }

      results.taxonomies = taxonomyItems.map(t => ({
        id: t.id,
        name: t.name,
        slug: t.slug,
        type: 'custom', // fallback since type column may not exist in schema
        termsCount: termsCountMap.get(t.id) || 0,
      }));
      // Note: total for taxonomies not added to avoid double counting in global search
    }

    if (type === 'all' || type === 'media') {
      const mediaConditions: SQL[] = [
        or(
          ilike(media.filename, searchTerm),
          ilike(media.originalFilename, searchTerm),
          ilike(media.mimeType, searchTerm)
        )!
      ];

      const mediaItems = await db.select({
        id: media.id,
        filename: media.filename,
        originalFilename: media.originalFilename,
        mimeType: media.mimeType,
        url: media.url,
        sizeBytes: media.sizeBytes,
      })
        .from(media)
        .where(and(...mediaConditions))
        .orderBy(desc(media.createdAt))
        .limit(limit)
        .offset(offset);

      results.media = mediaItems;
    }

    return c.json({ data: results, pagination: { page, limit, total: results.total, totalPages: Math.ceil(results.total / limit) } });
  })

  // GET /api/v1/search/content - Search content only (for admin)
  .get('/content', zValidator('query', searchContentSchema), async (c) => {
    const { q, contentType, status, page, limit } = c.req.valid('query');
    const offset = (page - 1) * limit;
    const searchTerm = `%${q}%`;

    const conditions: SQL[] = [
      or(
        ilike(content.title, searchTerm),
        ilike(content.excerpt, searchTerm),
        ilike(content.slug, searchTerm)
      )!
    ];

    if (contentType) {
      conditions.push(eq(content.contentTypeId, contentType));
    }
    if (status) {
      conditions.push(eq(content.status, status));
    }

    const [items, totalResult] = await Promise.all([
      db.select({
        id: content.id,
        title: content.title,
        slug: content.slug,
        excerpt: content.excerpt,
        status: content.status,
        contentType: { name: contentTypes.name, slug: contentTypes.slug },
        author: { name: users.name },
        publishedAt: content.publishedAt,
        updatedAt: content.updatedAt,
      })
        .from(content)
        .leftJoin(contentTypes, eq(content.contentTypeId, contentTypes.id))
        .leftJoin(users, eq(content.authorId, users.id))
        .where(and(...conditions))
        .orderBy(desc(content.publishedAt), desc(content.updatedAt))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(content).where(and(...conditions)),
    ]);

    return c.json({ data: items, pagination: { page, limit, total: Number(totalResult[0]?.count || 0), totalPages: Math.ceil(Number(totalResult[0]?.count || 0) / limit) } });
  });