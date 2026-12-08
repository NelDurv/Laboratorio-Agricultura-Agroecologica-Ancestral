import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildSitemap, SITE_URL } from '../shared/site';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');

/**
 * Genera `dist/sitemap.xml` en cada build normal (npm postbuild).
 * Antes solo lo generaba `build:prerender`, así que la imagen Docker salía sin
 * sitemap y `robots.txt` apuntaba a un archivo inexistente (N-68/N-69).
 */
function main(): void {
  if (!fs.existsSync(DIST_DIR)) {
    console.warn('[sitemap] dist/ no existe; se omite la generación');
    return;
  }

  const target = path.join(DIST_DIR, 'sitemap.xml');
  fs.writeFileSync(target, buildSitemap(SITE_URL), 'utf-8');
  console.log(`✅ sitemap.xml generado (${SITE_URL})`);
}

main();
