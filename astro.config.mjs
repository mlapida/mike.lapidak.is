// @ts-check
import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import rehypePostImages from './src/lib/rehype-post-images.mjs';

export default defineConfig({
  site: 'https://mike.lapidak.is',
  output: 'static',
  // Preserve HTML-aware spacing between inline elements (the Astro 6 default).
  compressHTML: true,
  image: {
    // Photos are hotlinked from Glass's CDN and optimised at build time.
    domains: ['cdn.glass.photo'],
  },
  markdown: {
    processor: unified({ rehypePlugins: [rehypePostImages] }),
  },
  integrations: [
    sitemap({
      // Exclude .md companion routes and llms.txt — they duplicate or supplement
      // content already covered by canonical HTML routes.
      filter: page =>
        !page.endsWith('.md') &&
        !page.endsWith('/llms.txt') &&
        !page.endsWith('/rss.xml'),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    server: {
      allowedHosts: ['.ts.net'],
    },
  },
});
