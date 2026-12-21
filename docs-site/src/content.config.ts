import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const docs = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/docs' }),
  schema: z.object({
    title: z.string(),
    /** Meta description and search snippet. Keep it under ~160 characters. */
    description: z.string().max(200),
    /** Shorter label for the sidebar, when the title is long. */
    sidebarLabel: z.string().optional(),
  }),
});

export const collections = { docs };
