import { metrics } from '../observability/metrics';
import { logger } from '../observability/logger';

/**
 * Señales del fallback de ChromaDB (B-05).
 *
 * Antes, cuando Chroma no respondía, `chroma-client.ts` solo hacía
 * `console.log`: el servicio seguía funcionando con el JSON local y nadie se
 * enteraba (ni Prometheus ni los logs estructurados). Ahora cada caída deja una
 * métrica y un `warn` único para no inundar el log en cada request.
 */

export type ChromaFallbackReason = 'heartbeat' | 'query' | 'add' | 'count' | 'collection';

let fallbackWarned = false;

export function recordChromaFallback(reason: ChromaFallbackReason, detail?: string): void {
  metrics.increment('rag_chroma_fallback_total', 1, { reason });
  metrics.gauge('rag_chroma_available', 0);

  if (!fallbackWarned) {
    fallbackWarned = true;
    logger.warn(
      {
        component: 'rag',
        reason,
        detail: detail?.slice(0, 300) ?? '',
        note: 'ChromaDB no disponible: se usa rag_data/vectors.json hasta reiniciar',
      },
      'RAG en modo fallback JSON',
    );
  }
}

export function recordChromaAvailable(): void {
  metrics.gauge('rag_chroma_available', 1);
}

/** Solo para tests: vuelve a permitir el primer aviso. */
export function resetChromaTelemetry(): void {
  fallbackWarned = false;
}
