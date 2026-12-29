import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { GLOW } from './site';

const writeups = defineCollection({
  // src/content/write-ups/boh-ransom/index.md becomes /write-ups/boh-ransom/
  loader: glob({
    pattern: '*/index.md',
    base: './src/content/write-ups',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: z.object({
    title: z.string(),
    event: z.string(),
    category: z.enum(Object.keys(GLOW) as [string, ...string[]]),
    description: z.string(),
    order: z.number(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { writeups };
