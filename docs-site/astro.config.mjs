// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { codeMeta } from './src/lib/shiki-code-meta.mjs';

/**
 * Canonical origin of the documentation site. Used for canonical URLs, Open Graph
 * tags, the sitemap and robots.txt. Override with SITE_URL in the deploy environment
 * (e.g. for a preview domain).
 */
const SITE_URL = process.env.SITE_URL || 'https://satim-node.khalilbnd.site';

export default defineConfig({
  site: SITE_URL,
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [mdx(), sitemap({ filter: (page) => !page.includes('/404') })],
  markdown: {
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark-dimmed' },
      defaultColor: false,
      wrap: false,
      transformers: [codeMeta()],
    },
  },
});
