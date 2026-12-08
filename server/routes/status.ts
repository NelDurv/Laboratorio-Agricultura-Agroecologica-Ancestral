import { Router } from 'express';
import { performance } from 'perf_hooks';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildSitemap } from '../../shared/site';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');

export const statusRouter = Router();

/**
 * Manifiesto de endpoints realmente montados.
 * Fuente de verdad: server/routes/index.ts + las rutas sueltas de server/index.ts.
 * Lo consume `/api/status` y `server/swagger.ts` (N-21): si un router no está
 * aquí, no debe aparecer en Swagger.
 */
export const API_ENDPOINTS = [
  // server/index.ts
  { path: '/api/health', methods: ['GET'] },
  { path: '/api/metrics', methods: ['GET'] },
  { path: '/api/docs', methods: ['GET'] },
  { path: '/api/status', methods: ['GET'] },
  { path: '/api/sitemap.xml', methods: ['GET'] },

  // server/routes/rag.ts
  { path: '/api/rag/search', methods: ['GET'] },
  { path: '/api/rag/status', methods: ['GET'] },
  { path: '/api/rag/answer', methods: ['GET'] },
  { path: '/api/rag/reindex', methods: ['POST'] },
  { path: '/api/rag/learn', methods: ['POST'] },

  // server/routes/agrovoc.ts
  { path: '/api/agrovoc', methods: ['GET'] },
  { path: '/api/agrovoc/:id', methods: ['GET'] },

  // server/routes/search.ts
  { path: '/api/search/unified', methods: ['GET'] },

  // server/routes/knowledge.ts
  { path: '/api/knowledge/search', methods: ['GET'] },
  { path: '/api/knowledge/list', methods: ['GET'] },
  { path: '/api/knowledge/community-qa', methods: ['GET'] },
  { path: '/api/knowledge/community-question', methods: ['POST'] },
  { path: '/api/knowledge/courses', methods: ['GET'] },
  { path: '/api/knowledge/course/:id', methods: ['GET'] },
  { path: '/api/knowledge/document/:id', methods: ['GET'] },
  { path: '/api/knowledge/status', methods: ['GET'] },
  { path: '/api/knowledge/ask', methods: ['POST'] },
] as const;

statusRouter.get('/health', (_req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    version: process.env.npm_package_version || '2.5.0',
  });
});

statusRouter.get('/sitemap.xml', (_req, res) => {
  try {
    const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
    if (fs.existsSync(sitemapPath)) {
      const sitemap = fs.readFileSync(sitemapPath, 'utf-8');
      res.set('Content-Type', 'application/xml');
      res.send(sitemap);
    } else {
      // Generar dinámicamente si no existe el archivo (N-69: misma fuente que el build).
      res.set('Content-Type', 'application/xml');
      res.send(buildSitemap());
    }
  } catch (error) {
    console.error('Error generando sitemap:', error);
    res.status(500).json({ error: 'Error generando sitemap' });
  }
});

// Manifiesto de endpoints realmente montados.
// Fuente de verdad: server/routes/index.ts + las rutas sueltas de server/index.ts.
// Al añadir/eliminar un router hay que actualizar ambas cosas (N-03).
statusRouter.get('/status', (_req, res) => {
  res.json({
    status: 'ok',
    name: 'Laboratorio Respaldo Terra API',
    version: '1.0.0',
    inLanguage: 'es',
    endpoints: API_ENDPOINTS,
  });
});
