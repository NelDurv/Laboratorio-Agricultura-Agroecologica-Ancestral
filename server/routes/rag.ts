import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Router } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
import { z } from 'zod';
import { searchChunks, getCollectionStats, generateAnswer } from '../rag';
import { runIndexer } from '../rag/indexer';
import { requireApiKey } from '../middleware/auth.js';
import { adminWriteLimiter, answerLimiter } from '../middleware/rate-limit.js';

export const ragRouter = Router();

const searchSchema = z.object({
  q: z.string().min(1).max(500).transform(s => s.trim()),
  topK: z.coerce.number().int().min(1).max(50).default(10),
  type: z.string().max(40).optional(),
  tags: z.string().max(200).optional(),
});

// Límite de tamaño en el body (S-13). El chunker indexa `question. answer`,
// así que respuestas enormes no aportan y sí permiten abusar del disco.
const learnSchema = z.object({
  question: z.string().trim().min(1, 'La pregunta no puede estar vacía').max(500),
  answer: z.string().trim().min(1, 'La respuesta no puede estar vacía').max(5000),
  intent: z.string().trim().max(40).optional(),
});

const answerQuerySchema = z.object({
  q: z.string().trim().min(1).max(500),
});

ragRouter.get('/search', async (req, res) => {
  const parsed = searchSchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Parámetros inválidos', details: parsed.error.flatten().fieldErrors });
    return;
  }

  const { q, topK, type, tags } = parsed.data;
  const tagList = tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : undefined;

  try {
    const results = await searchChunks(q, topK, type, tagList);
    res.json({
      query: q,
      total: results.length,
      results: results.map(r => ({
        chunkId: r.chunkId,
        text: r.text.slice(0, 500),
        source: r.source,
        sourceType: r.sourceType,
        title: r.title,
        tags: r.tags,
        score: Math.round(r.score * 1000) / 1000,
      })),
    });
  } catch (err) {
    console.error('[RAG] Search error:', err);
    res.status(500).json({ error: 'Error en búsqueda RAG' });
  }
});

ragRouter.get('/status', async (_req, res) => {
  try {
    const stats = await getCollectionStats();
    res.json({
      status: 'ok',
      collection: stats.name,
      vectors: stats.count,
      ready: stats.count > 0,
    });
  } catch (err) {
    res.json({ status: 'error', message: String(err) });
  }
});

ragRouter.post('/reindex', requireApiKey, adminWriteLimiter, async (_req, res) => {
  try {
    const result = await runIndexer();
    res.json({
      status: 'ok',
      chunks: result.chunks,
      indexed: result.indexed,
    });
  } catch (err) {
    console.error('[RAG] Reindex error:', err);
    res.status(500).json({ error: 'Error al reindexar' });
  }
});

ragRouter.post('/learn', requireApiKey, adminWriteLimiter, async (req, res) => {
  const parsed = learnSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Parámetros inválidos', details: parsed.error.flatten().fieldErrors });
    return;
  }

  const { question, answer, intent } = parsed.data;

  try {
    const filePath = path.resolve(__dirname, '../../rag_data/auto-learned.json');
    let entries: { id: string; question: string; answer: string; intent?: string; timestamp: number }[] = [];
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      if (raw.trim() !== '') {
        try {
          const parsed = JSON.parse(raw);
          if (!Array.isArray(parsed)) throw new Error('el contenido no es un array');
          entries = parsed;
        } catch (parseErr) {
          // No sobrescribir: un JSON ilegible (p. ej. con BOM) borraría todo el histórico.
          console.error('[RAG] auto-learned.json ilegible; no se modifica:', parseErr);
          res.status(500).json({ error: 'El almacén de aprendizaje está dañado; no se ha modificado' });
          return;
        }
      }
    }

    const id = `auto-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    entries.push({ id, question, answer, intent: intent || 'qa', timestamp: Date.now() });
    fs.writeFileSync(filePath, JSON.stringify(entries, null, 2), 'utf-8');

    res.json({
      status: 'ok',
      learnedId: id,
      totalLearned: entries.length,
      note: 'Use POST /api/rag/reindex to apply changes',
    });
  } catch (err) {
    console.error('[RAG] Learn error:', err);
    res.status(500).json({ error: 'Error al guardar aprendizaje' });
  }
});

// Rate limiting para Gemini (evita agotar cuota de API) — definido en middleware/rate-limit.ts
ragRouter.get('/answer', answerLimiter, async (req, res) => {
  const parsed = answerQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Parámetro "q" requerido (máximo 500 caracteres)' });
    return;
  }

  try {
    const result = await generateAnswer(parsed.data.q);
    res.json(result);
  } catch (err) {
    console.error('[RAG] Answer error:', err);
    res.status(500).json({ error: 'Error generando respuesta' });
  }
});
