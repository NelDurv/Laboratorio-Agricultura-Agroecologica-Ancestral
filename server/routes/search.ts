// server/routes/search.ts
//
// GET /api/search/unified
//
// Endpoint que consume el buscador del header (`UnifiedSearch.tsx`). La UI y la
// documentacion lo anunciaban, pero nunca estuvo montado: devolvia 404 y el
// header siempre mostraba "No se encontraron resultados".
//
// Delega en el mismo KnowledgeEngine de /api/knowledge/search (markdown + RAG)
// y adapta la respuesta al shape del header con `unified-mapper.ts`.
import { Router, Request, Response } from 'express';
import { getKnowledgeEngine } from '../knowledge/engine-instance';
import { toHeaderResults, selectHeaderResults, hasUsableConfidence } from '../knowledge/unified-mapper';
import { logger } from '../observability/logger';

const router = Router();

const DEFAULT_TOP_K = 10;
const MAX_TOP_K = 20;
const MAX_QUERY_LENGTH = 200;

router.get('/unified', async (req: Request, res: Response) => {
  const { q, topK } = req.query;

  if (!q || typeof q !== 'string' || !q.trim()) {
    return res.status(400).json({ error: 'Query parameter "q" is required' });
  }

  const query = q.trim().slice(0, MAX_QUERY_LENGTH);
  const parsedTopK = parseInt(String(topK ?? DEFAULT_TOP_K), 10);
  const limit = Number.isFinite(parsedTopK)
    ? Math.min(Math.max(parsedTopK, 1), MAX_TOP_K)
    : DEFAULT_TOP_K;

  try {
    // Se piden el doble de resultados: markdown y RAG suelen devolver el mismo
    // documento y la deduplicacion por titulo consume cupo.
    const result = await getKnowledgeEngine().search(query, { limit: limit * 2 });
    const results = selectHeaderResults(
      toHeaderResults(result.results.filter(hasUsableConfidence)),
      limit
    );

    res.json({
      query,
      results,
      total: results.length,
      providersUsed: result.providersUsed,
      executionTime: result.executionTime,
    });
  } catch (error) {
    logger.error({ err: error }, '[API] Error en /api/search/unified');
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

export const searchRouter = router;
