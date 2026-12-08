import type { RagChunk } from './types';

/**
 * Metadatos que se persisten junto a cada vector (F6.5).
 *
 * Es la única construcción de los metadatos de índice: `chroma.ts` la usa al
 * indexar, `scripts/reconcile-rag-vectors.ts` al reconstruir entradas y
 * `scripts/verify-rag-vectors.ts` al comprobar que el índice sigue igual que
 * el chunker. Con tres copias del mismo objeto, cualquier campo nuevo acababa
 * desfasado entre el índice y la comprobación.
 *
 * `fullText` se copia aquí para que la búsqueda léxica (BM25) pueda leer el
 * cuerpo desde los metadatos; los campos propios del chunk se añaden después y
 * `fullText` propio se descarta para no pisar el texto canónico.
 */
export function buildStoredMetadata(chunk: RagChunk): Record<string, string> {
  return {
    source: chunk.source,
    sourceType: chunk.sourceType,
    title: chunk.title,
    tags: chunk.tags.join(','),
    fullText: chunk.text,
    ...Object.fromEntries(
      Object.entries(chunk.metadata).filter(([key]) => key !== 'fullText'),
    ),
  };
}
