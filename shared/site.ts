/**
 * Configuración de sitio compartida por el build, el servidor y los scripts.
 *
 * N-64/N-69: el dominio estaba duplicado y desalineado (`agricultura-antigua.org`
 * en prerender y SEOHead, `.com` en index.html/StructuredData, `.app` en Swagger).
 * Aquí queda una sola fuente, sobreescribible con SITE_URL.
 */

export const SITE_URL = (process.env.SITE_URL || 'https://agriculturaantigua.com').replace(/\/+$/, '');

/** Rutas públicas que se prerenderizan y entran en el sitemap. */
export const SITEMAP_ROUTES = [
  '/',
  '/campus',
  '/biblioteca',
  '/recursos',
  '/comunidad',
  '/instituciones',
  '/perfil',
  '/ia-ready',
] as const;

export interface SitemapEntry {
  loc: string;
  lastmod: string;
  changefreq: 'daily' | 'weekly';
  priority: string;
}

export function sitemapEntries(baseUrl: string = SITE_URL, lastmod = new Date().toISOString().slice(0, 10)): SitemapEntry[] {
  return SITEMAP_ROUTES.map((route) => ({
    loc: `${baseUrl}${route === '/' ? '/' : route}`,
    lastmod,
    changefreq: route === '/' ? 'daily' : 'weekly',
    priority: route === '/' ? '1.0' : '0.8',
  }));
}

export function buildSitemap(baseUrl: string = SITE_URL, lastmod?: string): string {
  const urls = sitemapEntries(baseUrl, lastmod)
    .map((u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;
}
