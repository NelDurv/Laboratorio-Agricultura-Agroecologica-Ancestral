// server/knowledge/unified-mapper.ts
//
// Traduce los resultados del KnowledgeEngine (`KnowledgeItem`) al shape que
// consume `src/components/UnifiedSearch.tsx`:
//   { chunkId, text, source, sourceType, title, tags, score }
//
// Vive en su propio modulo, sin dependencias del engine, para poder probarlo
// de forma pura (ver unified-search.contract.test.ts).

export interface HeaderSearchResult {
  chunkId: string;
  text: string;
  source: string;
  sourceType: string;
  title: string;
  tags: string[];
  score: number;
}

/** Tipos de provider que la UI agrupa bajo "biblioteca". */
const BIBLIOTECA_TYPES = new Set(['document', 'manual', 'video', 'audio']);

/**
 * Los chunks del RAG traen su origen normalizado en `metadata.sourceType`
 * (`course`, `course32`, `receta`, `glosario`, `comunidad`...). Se conserva
 * para que un curso recuperado por el RAG navegue al campus y no a biblioteca.
 */
const RAG_SOURCE_TYPES: Record<string, string> = {
  course: 'course',
  course32: 'course32',
  biblioteca: 'biblioteca',
  receta: 'receta',
  glosario: 'glossary',
  comunidad: 'comunidad',
  mito: 'mito',
  pilar: 'pilar',
  aprendido: 'aprendido',
  home: 'home',
};

/**
 * La UI decide la navegacion por `sourceType`:
 *   course / course32 -> /academia/<id> (o /campus si el id es `rag-*`)
 *   biblioteca        -> /biblioteca
 *   receta / glossary -> /recursos
 *   comunidad         -> /comunidad
 */
export function sourceTypeFor(type: string): string {
  switch (type) {
    case 'course':
      return 'course';
    case 'course-advanced':
      return 'course32';
    case 'recipe':
      return 'receta';
    default:
      return BIBLIOTECA_TYPES.has(type) ? 'biblioteca' : type;
  }
}

/** Prioriza `metadata.sourceType` (RAG) y cae al `type` del item. */
export function sourceTypeForItem(item: {
  type: string;
  metadata?: { sourceType?: unknown };
}): string {
  const ragType = item.metadata?.sourceType;
  if (typeof ragType === 'string') {
    const normalized = RAG_SOURCE_TYPES[ragType.trim().toLowerCase()];
    if (normalized) return normalized;
  }
  return sourceTypeFor(item.type);
}

function normalizeTags(tags: unknown): string[] {
  if (Array.isArray(tags)) {
    return tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0);
  }
  if (typeof tags === 'string' && tags.trim().length > 0) {
    return [tags.trim()];
  }
  return [];
}

function textFor(item: { summary?: string; content?: string }): string {
  const text = item.summary || item.content || '';
  return text.replace(/\s+/g, ' ').trim().slice(0, 300);
}

/**
 * El engine mezcla escalas (markdown puede dar 10.7 y el RAG 0.82). La UI pinta
 * `score * 100` como porcentaje, asi que se normaliza contra el mejor resultado
 * de la misma respuesta y se acota a [0, 1].
 */
export function normalizeScore(score: number | undefined, maxScore: number): number {
  if (typeof score !== 'number' || !Number.isFinite(score) || score <= 0) return 0;
  if (!Number.isFinite(maxScore) || maxScore <= 0) return 0;
  return Math.min(1, score / maxScore);
}

export function toHeaderResult(
  item: {
    id: string;
    type: string;
    title: string;
    content?: string;
    summary?: string;
    metadata?: { tags?: unknown; sourceType?: unknown };
    score?: number;
  },
  maxScore: number
): HeaderSearchResult {
  return {
    chunkId: item.id,
    text: textFor(item),
    source: item.id,
    sourceType: sourceTypeForItem(item),
    title: item.title,
    tags: normalizeTags(item.metadata?.tags),
    score: normalizeScore(item.score, maxScore),
  };
}

/** Clave de deduplicacion: titulo sin acentos, en minusculas y sin espacios extra. */
function titleKey(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * El engine devuelve el mismo documento desde markdown y desde el RAG con ids
 * distintos (`protocolo-bocashi` vs `rag-xxxx`). En el dropdown eso son dos
 * filas iguales, asi que se conserva la primera (la de mayor score).
 */
export function dedupeByTitle(results: HeaderSearchResult[]): HeaderSearchResult[] {
  const seen = new Set<string>();
  const unique: HeaderSearchResult[] = [];
  for (const result of results) {
    const key = titleKey(result.title);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(result);
  }
  return unique;
}

/**
 * Piso de relevancia relativo al mejor resultado. El engine puntua markdown en
 * otra escala (~10) que el RAG (~0.8): cuando hay un match markdown fuerte, los
 * aciertos del RAG quedan en ~2 % y son ruido para el dropdown. Se descartan.
 */
export const MIN_HEADER_SCORE = 0.1;

/**
 * Confianza minima de un chunk del RAG. En modo fallback el RAG devuelve
 * siempre sus 10 vecinos mas cercanos (incluso para "xyzzyq"): los que quedan
 * en ~0.32 son ruido. Los aciertos reales rondan 0.6-0.9.
 */
export const MIN_RAG_CONFIDENCE = 0.5;

/**
 * Filtra los chunks del RAG que el fallback devuelve sin relevancia real. Los
 * resultados de markdown (sin `confidence`) se conservan siempre.
 */
export function hasUsableConfidence(item: {
  id: string;
  metadata?: { confidence?: unknown };
}): boolean {
  if (!item.id.startsWith('rag-')) return true;
  const confidence = item.metadata?.confidence;
  if (typeof confidence !== 'number' || !Number.isFinite(confidence)) return true;
  return confidence >= MIN_RAG_CONFIDENCE;
}

/**
 * Recorta la lista ya normalizada y deduplicada al top `limit`, descartando el
 * ruido de la mezcla de escalas del engine.
 */
export function selectHeaderResults(
  results: HeaderSearchResult[],
  limit: number
): HeaderSearchResult[] {
  return results.filter(result => result.score >= MIN_HEADER_SCORE).slice(0, limit);
}

/** Normaliza una lista completa de resultados del engine. */
export function toHeaderResults(
  items: Array<{
    id: string;
    type: string;
    title: string;
    content?: string;
    summary?: string;
    metadata?: { tags?: unknown; sourceType?: unknown };
    score?: number;
  }>
): HeaderSearchResult[] {
  const maxScore = items.reduce((max, item) => {
    // Algunos items del engine traen `score: NaN` (JSON lo serializa como
    // `null`). Un solo NaN contagiaria `Math.max` y dejaria a cero todos los
    // porcentajes del dropdown, asi que solo cuentan los numeros finitos.
    const score = item.score;
    return typeof score === 'number' && Number.isFinite(score)
      ? Math.max(max, score)
      : max;
  }, 0);
  return dedupeByTitle(items.map(item => toHeaderResult(item, maxScore)));
}
