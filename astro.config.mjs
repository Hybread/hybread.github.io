import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://hybread.github.io',
  compressHTML: true,
  markdown: { shikiConfig: { theme: 'vesper' } },
});
