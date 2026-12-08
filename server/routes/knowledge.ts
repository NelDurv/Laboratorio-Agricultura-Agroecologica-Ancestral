// server/routes/knowledge.ts
// Endpoint del Knowledge Engine

import { Router, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { getKnowledgeEngine } from '../knowledge/engine-instance';
import { buildCoursesCatalog } from '../knowledge/catalog';
import { encryptPII } from '../utils/crypto';
import { logger } from '../observability/logger';
import { answerLimiter, communityQuestionLimiter, readRateLimitHeaders } from '../middleware/rate-limit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const router = Router();

// El rate limiting de `community-question` vive en middleware/rate-limit.ts.
// El Map local anterior nunca se purgaba y no sobrevivía a un reinicio (S-11).

const COMMUNITY_CONTACT_TYPES = ['correo', 'whatsapp', 'telegram', 'tiktok', 'instagram'] as const;

// Límites de tamaño explícitos (S-14): el formulario público no debe aceptar
// textos arbitrarios que acaben cifrados y persistidos en disco.
const communityQuestionSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(80),
  contactType: z.enum(COMMUNITY_CONTACT_TYPES, { message: 'El campo "contactType" no es válido' }),
  contact: z.string().trim().min(1, 'El contacto es obligatorio').max(120),
  phone: z.string().trim().max(30).optional().default(''),
  question: z.string().trim().min(1, 'La pregunta es obligatoria').max(1000),
});

const askSchema = z.object({
  query: z.string().trim().min(1).max(500),
  profile: z.enum(['beginner', 'technical', 'community']).default('community'),
});

// El middleware de API Key vive en `server/middleware/auth.ts` para que `routes/rag.ts`
// pueda importarlo sin crear un ciclo de dependencias con este router (S-08).
// El Engine es una instancia unica compartida con `routes/search.ts`.

// ---------------------------------------------------------------------------
// Caché del export de campus
// ---------------------------------------------------------------------------
// `agricultura-antigua-export.json` (~250 KB) se releía y parseaba en cada
// request a /course/:id (S-16). Se cachea por mtime+tamaño: si el build lo
// regenera, la siguiente petición lo recarga sin reiniciar el proceso.
interface CampusExport {
  campus?: any[];
}

let exportCache: { data: CampusExport; mtimeMs: number; size: number } | null = null;

function loadCampusExport(): CampusExport | null {
  const exportPath = path.resolve(ROOT, 'agricultura-antigua-export.json');
  if (!fs.existsSync(exportPath)) return null;

  const stat = fs.statSync(exportPath);
  if (exportCache && exportCache.mtimeMs === stat.mtimeMs && exportCache.size === stat.size) {
    return exportCache.data;
  }

  const data = JSON.parse(fs.readFileSync(exportPath, 'utf-8')) as CampusExport;
  exportCache = { data, mtimeMs: stat.mtimeMs, size: stat.size };
  return data;
}

// GET /api/knowledge/search?q=suelo&limit=5&type=course
router.get('/search', async (req: Request, res: Response) => {
  try {
    const { q, limit, type, category } = req.query;

    if (!q || typeof q !== 'string') {
      return res.status(400).json({ error: 'Query parameter "q" is required' });
    }

    const searchOptions: any = {
      limit: limit ? parseInt(limit as string) : 10,
    };

    if (type) searchOptions.filters = { ...searchOptions.filters, type };
    if (category) searchOptions.filters = { ...searchOptions.filters, category };

    const knowledgeEngine = getKnowledgeEngine();
    const result = await knowledgeEngine.search(q, searchOptions);

    res.json({
      query: q,
      results: result.results,
      total: result.results.length,
      providersUsed: result.providersUsed,
      executionTime: result.executionTime,
    });
  } catch (error: any) {
    console.error('Error en /api/knowledge/search:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/knowledge/list?type=manual&limit=50
// GET /api/knowledge/list
//
// F1: los datasets de portada viven en archivos independientes. La respuesta
// los hidrata aqui para que ningun consumidor dependa de copias inline en
// `index.json`. El shape se mantiene identico al que habia antes.
const HOME_DATASET_FILES = {
  mitos: 'library/metadata/mitos.json',
  pilares: 'library/metadata/pilares.json',
  numerosClave: 'library/metadata/numeros-clave.json',
  // F2: el dueno editorial es el glosario enriquecido; la API sirve el export
  // ligero `{ termino, definicion }`, que un test mantiene identico al canonico.
  glosario: 'library/metadata/glosario-completo.json',
} as const;

function readMetadataFile(relativePath: string): any {
  return JSON.parse(fs.readFileSync(path.resolve(ROOT, relativePath), 'utf-8'));
}

function hydrateHomeDatasets(item: any): any {
  if (!item) return item;
  if (item.id === 'inicio') {
    return {
      ...item,
      mitos: readMetadataFile(HOME_DATASET_FILES.mitos),
      pilares: readMetadataFile(HOME_DATASET_FILES.pilares),
      numeros_clave: readMetadataFile(HOME_DATASET_FILES.numerosClave),
    };
  }
  if (item.id === 'glosario-completo') {
    return {
      ...item,
      glosario: readMetadataFile(HOME_DATASET_FILES.glosario),
    };
  }
  return item;
}

router.get('/list', async (req: Request, res: Response) => {
  try {
    const { type, limit } = req.query;

    const indexPath = path.resolve(ROOT, 'library/metadata/index.json');

    if (!fs.existsSync(indexPath)) {
      return res.status(500).json({ error: 'Índice de metadatos no encontrado' });
    }

    const indexData = JSON.parse(fs.readFileSync(indexPath, 'utf-8'));
    let items = (indexData.items || []).map(hydrateHomeDatasets);

    if (type) {
      items = items.filter((item: any) => item.type === type);
    }

    const limitNum = limit ? parseInt(limit as string) : 1000;
    items = items.slice(0, limitNum);

    res.json({
      total: items.length,
      items,
    });
  } catch (error: any) {
    console.error('Error en /api/knowledge/list:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/knowledge/community-qa
router.get('/community-qa', async (_req: Request, res: Response) => {
  try {
    const comQaPath = path.resolve(ROOT, 'library/metadata/comunidad-qa.json');

    if (!fs.existsSync(comQaPath)) {
      return res.json({ total: 0, items: [] });
    }

    const raw = fs.readFileSync(comQaPath, 'utf-8');
    const items = JSON.parse(raw);
    res.json({ total: items.length, items });
  } catch (error: any) {
    console.error('Error en /api/knowledge/community-qa:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/knowledge/community-question — guarda una pregunta nueva del usuario
router.post('/community-question', communityQuestionLimiter, async (req: Request, res: Response) => {
  try {
    // Validar reCAPTCHA v3 (opcional pero recomendado)
    const recaptchaToken = req.headers['x-recaptcha-token'] as string;
    if (process.env.RECAPTCHA_SECRET_KEY && recaptchaToken) {
      const { default: fetch } = await import('node-fetch');
      const verifyUrl = `https://www.google.com/recaptcha/api/siteverify?secret=${process.env.RECAPTCHA_SECRET_KEY}&response=${recaptchaToken}`;
      const recaptchaRes = await fetch(verifyUrl, { method: 'POST' });
      const recaptchaData = await recaptchaRes.json() as { success: boolean; score?: number };

      if (!recaptchaData.success || (recaptchaData.score || 0) < 0.5) {
        return res.status(403).json({ error: 'Validación de seguridad fallida. Intente de nuevo.' });
      }
    }

    const parsedBody = communityQuestionSchema.safeParse(req.body || {});
    if (!parsedBody.success) {
      return res.status(400).json({
        error: 'Datos del formulario inválidos',
        details: parsedBody.error.flatten().fieldErrors,
      });
    }

    const { name, contactType, contact, phone, question } = parsedBody.data;

    if (contactType === 'correo' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact)) {
      return res.status(400).json({ error: 'El correo electrónico no es válido' });
    }

    const storePath = path.resolve(ROOT, 'rag_data/user-questions.json');

    let entries: any[] = [];
    if (fs.existsSync(storePath)) {
      const raw = fs.readFileSync(storePath, 'utf-8');
      if (raw.trim() !== '') {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) entries = parsed;
        } catch (parseErr) {
          // No sobrescribir: un JSON ilegible borraría las preguntas ya guardadas.
          console.error('[KNOWLEDGE] user-questions.json ilegible; no se modifica:', parseErr);
          return res.status(500).json({ error: 'El almacén de preguntas está dañado; intente más tarde' });
        }
      }
    }

    const id = `user-q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const entry = {
      id,
      name: encryptPII(name),
      contactType,
      contact: encryptPII(contact),
      phone: phone ? encryptPII(phone) : undefined,
      question, // La pregunta NO es PII
      status: 'pending',
      createdAt: new Date().toISOString(),
      encrypted: true,
    };

    entries.push(entry);
    fs.writeFileSync(storePath, JSON.stringify(entries, null, 2), 'utf-8');

    // Headers reales del limitador (express-rate-limit ya escribió X-RateLimit-*).
    const rateLimitInfo = readRateLimitHeaders(res);

    res.status(201).json({ 
      status: 'ok', 
      id, 
      message: 'Pregunta recibida. La revisaremos y publicaremos pronto.',
      rateLimit: rateLimitInfo,
    });
  } catch (error: any) {
    console.error('Error en /api/knowledge/community-question:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/knowledge/courses — catálogo completo de la Academia con módulos.
// El índice de metadatos no incluye `modules`; sin este endpoint el detalle de
// un curso (`/academia/:id`) quedaba vacío y reventaba al leer `modules[0]`.
router.get('/courses', async (_req: Request, res: Response) => {
  try {
    const data = loadCampusExport();
    if (!data) {
      return res.status(404).json({ error: 'Export data not found' });
    }

    const items = buildCoursesCatalog(data);

    // El contenido docente cambia solo al regenerar el export.
    res.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=3600');

    res.json({ total: items.length, items });
  } catch (error: any) {
    console.error('Error en /api/knowledge/courses:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/knowledge/course/:id — full course content from export.json
router.get('/course/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const data = loadCampusExport();
    if (!data) {
      return res.status(404).json({ error: 'Export data not found' });
    }

    const campus = data.campus || [];

    const course = campus.find((c: any) => c.id === id);

    if (!course) {
      return res.status(404).json({ error: `Course "${id}" not found in export data` });
    }

    // El contenido de un curso no cambia entre despliegues: se puede cachear.
    res.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=3600');

    res.json({
      id: course.id,
      number: course.number,
      title: course.title,
      objective: course.objective,
      questions: course.questions || [],
      practicalTests: course.practicalTests || [],
      studyContent: course.studyContent || [],
      farmerNote: course.farmerNote || null,
    });
  } catch (error: any) {
    console.error('Error en /api/knowledge/course/:id:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/knowledge/document/:id — full raw markdown content of a document
router.get('/document/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const indexPath = path.resolve(ROOT, 'library/metadata/index.json');

    if (!fs.existsSync(indexPath)) {
      return res.status(500).json({ error: 'Índice de metadatos no encontrado' });
    }

    const indexData = JSON.parse(fs.readFileSync(indexPath, 'utf-8'));
    const item = (indexData.items || []).find((it: any) => it.id === id || it.metadata?.id === id);

    if (!item || !item.path) {
      return res.status(404).json({ error: `Documento "${id}" no encontrado en el índice` });
    }

    // Contención (S-15): el path viene del índice, pero un índice manipulado no
    // debe poder leer `../../etc/passwd`. `path.relative` es más robusto que
    // `startsWith`, que acepta prefijos engañosos (`library-evil/`).
    const libraryRoot = path.resolve(ROOT, 'library');
    const filePath = path.resolve(ROOT, item.path);
    const relativeToLibrary = path.relative(libraryRoot, filePath);

    if (relativeToLibrary.startsWith('..') || path.isAbsolute(relativeToLibrary)) {
      logger.warn({ id, docPath: item.path }, '[KNOWLEDGE] Ruta de documento fuera de library/');
      return res.status(403).json({ error: 'Ruta de documento no permitida' });
    }

    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      return res.status(404).json({ error: `Archivo no encontrado: ${item.path}` });
    }

    const raw = fs.readFileSync(filePath, 'utf-8');
    const frontmatterMatch = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const body = frontmatterMatch ? frontmatterMatch[2] : raw;

    res.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=3600');

    res.json({
      id: item.id,
      title: item.title,
      category: Array.isArray(item.category) ? item.category[0] : item.category,
      path: item.path,
      fullText: body.trim(),
    });
  } catch (error: any) {
    console.error('Error en /api/knowledge/document/:id:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/knowledge/status
router.get('/status', async (_req: Request, res: Response) => {
  try {
    const knowledgeEngine = getKnowledgeEngine();
    const healthy = await knowledgeEngine.healthcheck();
    const providers = knowledgeEngine.getProvidersInfo();

    res.json({
      healthy,
      providers,
      uptime: process.uptime(),
    });
  } catch (error: any) {
    console.error('Error en /api/knowledge/status:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/knowledge/ask — recuperación, abstención y citas en una sola ruta.
router.post('/ask', answerLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = askSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Parámetros inválidos',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const mod = await import('../../src/assistant/orchestrator');
    const orchestrator = new mod.AssistantOrchestrator();
    const response = await orchestrator.processQuery(parsed.data.query, parsed.data.profile);

    res.json(response);
  } catch (error) {
    logger.error({ err: error }, '[ASK] fallo al procesar query');
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

export default router;
