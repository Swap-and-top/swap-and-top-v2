/** Browse listings and read one. Both public, and never with contact details. */

import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';
import { and, eq, notInArray } from 'drizzle-orm';
import * as t from '../db/schema';
import { feedPage, loadListings, searchPage } from '../listings';
import { ErrorSchema, ListingPageSchema, ListingSchema, SearchPageSchema } from '../schemas';

export const listingRoutes = new OpenAPIHono();

const browse = createRoute({
  method: 'get',
  path: '/listings',
  tags: ['Listings'],
  summary: 'Browse listings',
  description:
    'The feed: live listings only, newest first, from accounts in good standing. Never includes contact details.',
  request: {
    query: z.object({
      type: z.enum(['sale', 'swap', 'request']).optional().openapi({
        description: 'sale, swap, or request (a Wanted listing)',
      }),
      category: z
        .enum(['phones', 'laptops', 'desktops', 'consoles', 'parts', 'accessories', 'other'])
        .optional(),
      location: z.string().optional().openapi({ description: 'Part of an area name, e.g. Avondale' }),
      limit: z.coerce.number().int().min(1).max(50).default(20),
      cursor: z.string().optional().openapi({
        description: 'The nextCursor from the page before',
      }),
    }),
  },
  responses: {
    200: {
      description: 'A page of listings',
      content: { 'application/json': { schema: ListingPageSchema } },
    },
  },
});

listingRoutes.openapi(browse, async (c) => {
  return c.json(await feedPage(c.req.valid('query')), 200);
});

const search = createRoute({
  method: 'get',
  path: '/search',
  tags: ['Listings'],
  summary: 'Search listings',
  description:
    'Live listings matching what was typed, by type, category and price, a page at a time, with item names to suggest.',
  request: {
    query: z.object({
      q: z.string().max(60).optional(),
      type: z.enum(['sale', 'swap', 'request']).optional(),
      category: z
        .enum(['phones', 'laptops', 'desktops', 'consoles', 'parts', 'accessories', 'other'])
        .optional(),
      min: z.string().max(12).optional(),
      max: z.string().max(12).optional(),
      limit: z.coerce.number().int().min(1).max(50).default(20),
      offset: z.coerce.number().int().min(0).default(0),
    }),
  },
  responses: {
    200: {
      description: 'A page of results',
      content: { 'application/json': { schema: SearchPageSchema } },
    },
  },
});

listingRoutes.openapi(search, async (c) => {
  return c.json(await searchPage(c.req.valid('query')), 200);
});

const bySlug = createRoute({
  method: 'get',
  path: '/listings/{slug}',
  tags: ['Listings'],
  summary: 'Get a listing',
  description: 'One listing by its address. Drafts and removed listings are not found.',
  request: {
    params: z.object({
      slug: z.string().openapi({ example: 'thinkpad-t480-i5-8gb-256gb' }),
    }),
  },
  responses: {
    200: {
      description: 'The listing',
      content: { 'application/json': { schema: ListingSchema } },
    },
    404: {
      description: 'No such listing',
      content: { 'application/json': { schema: ErrorSchema } },
    },
  },
});

listingRoutes.openapi(bySlug, async (c) => {
  const { slug } = c.req.valid('param');
  const [listing] = await loadListings(
    and(eq(t.listings.slug, slug), notInArray(t.listings.status, ['draft', 'removed'])),
    1,
  );
  if (!listing) return c.json({ error: 'Listing not found' }, 404);
  return c.json(listing, 200);
});
