import { defineConfig } from 'astro/config';
import { rehypeRedact } from './src/lib/redact.ts';

export default defineConfig({
  output: 'static',
  markdown: { rehypePlugins: [rehypeRedact] },
});
