import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../server/observability/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { logger } from '../../server/observability/logger';
import { metrics } from '../../server/observability/metrics';
import {
  recordChromaAvailable,
  recordChromaFallback,
  resetChromaTelemetry,
} from '../../server/rag/telemetry';

describe('telemetría del fallback de ChromaDB (B-05)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    metrics.reset();
    resetChromaTelemetry();
  });

  it('cuenta cada caída con su motivo y marca disponibilidad 0', () => {
    recordChromaFallback('query', 'timeout');
    recordChromaFallback('add', 'ECONNREFUSED');

    const out = metrics.render();
    expect(out).toContain('rag_chroma_fallback_total{reason="query"} 1');
    expect(out).toContain('rag_chroma_fallback_total{reason="add"} 1');
    expect(out).toContain('rag_chroma_available 0');
  });

  it('avisa una sola vez para no inundar el log', () => {
    recordChromaFallback('heartbeat', 'sin respuesta');
    recordChromaFallback('query', 'timeout');
    recordChromaFallback('count', 'timeout');

    expect(logger.warn).toHaveBeenCalledTimes(1);
  });

  it('resetChromaTelemetry vuelve a permitir el aviso', () => {
    recordChromaFallback('heartbeat');
    resetChromaTelemetry();
    recordChromaFallback('heartbeat');

    expect(logger.warn).toHaveBeenCalledTimes(2);
  });

  it('recordChromaAvailable deja el gauge en 1', () => {
    recordChromaFallback('heartbeat');
    recordChromaAvailable();

    expect(metrics.render()).toContain('rag_chroma_available 1');
  });

  it('recorta el detalle del aviso a 300 caracteres', () => {
    recordChromaFallback('heartbeat', 'x'.repeat(500));

    const payload = (logger.warn as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(payload.detail).toHaveLength(300);
  });
});
