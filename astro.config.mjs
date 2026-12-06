// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// URL canônica do site. Defina SITE_URL no ambiente de deploy.
const site = process.env.SITE_URL ?? 'https://feitodeafeto.com.br';

// Cloudflare Pages: o build da branch main é a produção (feitodeafeto.com.br) e é indexado; as prévias
// das outras branches seguem com noindex. CF_PAGES e CF_PAGES_BRANCH vêm do próprio Cloudflare.
if (process.env.CF_PAGES === '1' && process.env.CF_PAGES_BRANCH === 'main') {
  process.env.PUBLIC_INDEXABLE ??= 'true';
}

export default defineConfig({
  site,
  trailingSlash: 'never',
  // CSS embutido no HTML: página única, evita a requisição que bloqueia a renderização.
  build: { format: 'file', inlineStylesheets: 'always' },
  integrations: [sitemap({ filter: (page) => !page.includes('/404') })],
  vite: { plugins: [tailwindcss()] },
});
