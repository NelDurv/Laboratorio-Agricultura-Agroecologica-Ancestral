import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build } from 'vite';
import { buildSitemap, SITE_URL, SITEMAP_ROUTES } from '../shared/site';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');

const PRERENDER_ROUTES = SITEMAP_ROUTES;

async function prerender() {
  console.log('🔨 Iniciando prerender de', PRERENDER_ROUTES.length, 'rutas...');
  
  // Build client
  await build({
    configFile: path.resolve(__dirname, '../vite.config.ts'),
    mode: 'production',
    build: {
      outDir: 'dist/client',
      rollupOptions: {
        input: path.resolve(__dirname, '../index.html'),
      },
    },
  });
  
  // Build SSR entry
  await build({
    configFile: path.resolve(__dirname, '../vite.config.ts'),
    mode: 'production',
    build: {
      ssr: 'src/entry-server.tsx',
      outDir: 'dist/server',
      rollupOptions: {
        input: 'src/entry-server.tsx',
        output: { format: 'esm' },
      },
    },
  });
  
  // Importar el entry server compilado
  const { renderApp } = await import(path.resolve(__dirname, '../dist/server/entry-server.js'));
  
  // Renderizar cada ruta
  for (const route of PRERENDER_ROUTES) {
    try {
      const html = await renderApp(route);
      
      // Crear directorio y escribir archivo
      const routePath = route === '/' ? 'index.html' : `${route.replace(/^\//, '')}/index.html`;
      const filePath = path.join(ROOT, 'dist', routePath);
      const dir = path.dirname(filePath);
      
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      fs.writeFileSync(filePath, html);
      console.log(`✅ ${route} → ${routePath}`);
    } catch (error) {
      console.error(`❌ Error prerenderizando ${route}:`, error);
    }
  }
  
  // Generar sitemap.xml
  generateSitemap();
  
  console.log('✅ Prerender completado');
}

function generateSitemap() {
  // N-64: dominio único y configurable (antes estaba fijo en .org).
  const sitemap = buildSitemap(SITE_URL);

  fs.writeFileSync(path.join(ROOT, 'dist', 'sitemap.xml'), sitemap);
  console.log(`✅ sitemap.xml generado (${SITE_URL})`);
}

prerender().catch(console.error);