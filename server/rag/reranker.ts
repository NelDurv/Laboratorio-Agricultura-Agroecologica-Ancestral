import { withTimeout } from './timeout';

/**
 * Re-ranking opcional con un cross-encoder (N-43/N-44).
 *
 * Antes el módulo importaba `@xenova/transformers` en top-level (decenas de MB
 * y una descarga de modelo al importar, aunque nadie pidiera reranking), no
 * tenía timeout y convertía cualquier resultado inválido en `0` con `?? 0`,
 * mezclando documentos sin puntuar con los peores de verdad. Ahora:
 *  - El modelo se importa y se carga en el primer uso.
 *  - La inferencia está acotada por `RERANKER_TIMEOUT_MS` (15 s por defecto).
 *  - Un score inválido conserva el score de recuperación del documento.
 *  - `setRerankerForTests` permite probar sin descargar el modelo.
 */

const RERANKER_MODEL = process.env.RERANKER_MODEL || 'Xenova/ms-marco-MiniLM-L-6-v2';

function readTimeout(raw: string | undefined, fallback: number): number {
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export const RERANKER_TIMEOUT_MS = readTimeout(process.env.RERANKER_TIMEOUT_MS, 15_000);

export interface RerankDocument {
  id: string;
  text: string;
  score: number;
  metadata?: any;
}

export interface RerankOptions {
  query: string;
  documents: RerankDocument[];
  topK?: number;
}

export type RerankResult = RerankDocument & { rerankScore: number };

type RerankPipe = (
  pairs: string[],
  options: { topK: number },
) => Promise<unknown>;

let rerankPipe: RerankPipe | null = null;

async function getReranker(): Promise<RerankPipe> {
  if (!rerankPipe) {
    // Import dinámico: el paquete y el modelo solo se pagan al usar reranking.
    const { pipeline } = await import('@xenova/transformers');
    console.log(`[ReRanker] Loading: ${RERANKER_MODEL}...`);
    rerankPipe = (await pipeline('text-classification', RERANKER_MODEL)) as unknown as RerankPipe;
    console.log('[ReRanker] Loaded');
  }
  return rerankPipe;
}

/** Solo tests: inyecta un pipe falso (o `null` para volver al real). */
export function setRerankerForTests(pipe: RerankPipe | null): void {
  rerankPipe = pipe;
}

/**
 * Normaliza la salida del pipeline: puede ser `{score}`, un arreglo de
 * etiquetas por par o un número. Devuelve `null` si no hay score usable.
 */
function readScore(result: unknown): number | null {
  if (typeof result === 'number') return Number.isFinite(result) ? result : null;
  if (Array.isArray(result)) {
    for (const entry of result) {
      const score = readScore(entry);
      if (score !== null) return score;
    }
    return null;
  }
  if (result && typeof result === 'object' && 'score' in result) {
    const score = Number((result as { score: unknown }).score);
    return Number.isFinite(score) ? score : null;
  }
  return null;
}

export async function rerankResults(opts: RerankOptions): Promise<RerankResult[]> {
  const { query, documents, topK = 10 } = opts;
  if (documents.length === 0) return [];

  const pipe = await getReranker();

  const pairs = documents.map(d => `${query} [SEP] ${d.text}`);
  const results = await withTimeout(
    'reranker.score',
    () => pipe(pairs, { topK: pairs.length }),
    RERANKER_TIMEOUT_MS,
  );

  const list = Array.isArray(results) ? results : [];

  const reranked: RerankResult[] = documents.map((doc, i) => ({
    ...doc,
    // Sin score válido se mantiene el score de recuperación: nunca se hunde un
    // documento por un fallo de formato del modelo.
    rerankScore: readScore(list[i]) ?? doc.score,
  }));

  /*
   * Si el modelo no discrimina, su orden es ruido. Con `Xenova/ms-marco-MiniLM`
   * sobre texto en español la pipeline `text-classification` devuelve `score: 1`
   * para todos los pares (la relevancia queda en el logit y se descarta), así
   * que el re-ranking aplastaba la señal: todos los resultados salían con
   * 1.0 y el orden pasaba a ser el del modelo, no el de la recuperación.
   */
  const scores = reranked.map(r => r.rerankScore);
  const spread = Math.max(...scores) - Math.min(...scores);
  if (!Number.isFinite(spread) || spread < 0.01) {
    console.warn(
      `[ReRanker] Scores sin discriminación (spread=${spread.toFixed(4)}); ` +
      'se conserva el ranking de recuperación',
    );
    return documents.slice(0, topK).map(doc => ({ ...doc, rerankScore: doc.score }));
  }

  reranked.sort((a, b) => b.rerankScore - a.rerankScore);
  return reranked.slice(0, topK);
}
