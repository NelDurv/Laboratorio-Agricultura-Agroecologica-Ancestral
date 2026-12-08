import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../server/observability/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { MetricsCollector } from '../../server/observability/metrics';
import {
  getCurrentSpan,
  startSpan,
  endSpan,
  withSpan,
  runWithSpan,
  createChildSpan,
  tracingMiddleware,
  type Span,
} from '../../server/observability/tracing';

function lines(render: string): string[] {
  return render.trim().split('\n');
}

describe('MetricsCollector — exposición Prometheus (N-45)', () => {
  let metrics: MetricsCollector;

  beforeEach(() => {
    metrics = new MetricsCollector({ autoFlush: false });
  });

  it('emite # TYPE una sola vez por métrica aunque haya varias etiquetas', () => {
    metrics.increment('http_requests_total', 1, { method: 'GET', path: '/a' });
    metrics.increment('http_requests_total', 2, { method: 'POST', path: '/b' });

    const out = lines(metrics.render());
    expect(out.filter((line) => line === '# TYPE http_requests_total counter')).toHaveLength(1);

    const getLine = out.find((line) => line.startsWith('http_requests_total{method="GET"'));
    const postLine = out.find((line) => line.startsWith('http_requests_total{method="POST"'));
    expect(getLine).toBe('http_requests_total{method="GET",path="/a"} 1');
    expect(postLine).toBe('http_requests_total{method="POST",path="/b"} 2');
  });

  it('no añade timestamp (Prometheus lo pone al hacer scrape)', () => {
    metrics.increment('ticks_total');
    expect(metrics.render().trim()).toBe('# TYPE ticks_total counter\nticks_total 1');
  });

  it('el gauge guarda el último valor por etiquetas', () => {
    metrics.gauge('rag_search_results', 3, { reranked: 'false' });
    metrics.gauge('rag_search_results', 8, { reranked: 'false' });

    const out = lines(metrics.render());
    expect(out).toContain('# TYPE rag_search_results gauge');
    expect(out).toContain('rag_search_results{reranked="false"} 8');
  });

  it('los histogramas exponen buckets acumulados, _sum, _count y +Inf', () => {
    metrics.registerBuckets('latency_ms', [10, 50, 100]);
    metrics.histogram('latency_ms', 5);
    metrics.histogram('latency_ms', 30);
    metrics.histogram('latency_ms', 250);

    const out = lines(metrics.render());
    expect(out.filter((line) => line === '# TYPE latency_ms histogram')).toHaveLength(1);
    expect(out).toContain('latency_ms_bucket{le="10"} 1');
    expect(out).toContain('latency_ms_bucket{le="50"} 2');
    expect(out).toContain('latency_ms_bucket{le="100"} 2');
    expect(out).toContain('latency_ms_bucket{le="+Inf"} 3');
    expect(out).toContain('latency_ms_sum 285');
    expect(out).toContain('latency_ms_count 3');
  });

  it('timing() crea un histograma *_duration_ms con buckets por defecto', () => {
    metrics.timing('rag_search', 12);
    metrics.timing('rag_search', 900);

    const out = lines(metrics.render());
    expect(out).toContain('# TYPE rag_search_duration_ms histogram');
    expect(out).toContain('rag_search_duration_ms_bucket{le="25"} 1');
    expect(out).toContain('rag_search_duration_ms_bucket{le="1000"} 2');
    expect(out).toContain('rag_search_duration_ms_count 2');
    expect(out).toContain('rag_search_duration_ms_sum 912');
  });

  it('escapa comillas y barras invertidas en las etiquetas', () => {
    metrics.increment('errors_total', 1, { component: 'rag', error_type: 'a"b\\c' });
    expect(metrics.render()).toContain('errors_total{component="rag",error_type="a\\"b\\\\c"} 1');
  });

  it('separa contadores, gauges e histogramas con TYPE en orden estable', () => {
    metrics.increment('z_total');
    metrics.gauge('a_gauge', 1);
    metrics.histogram('m_hist', 1);

    const out = metrics.render();
    expect(out.indexOf('# TYPE z_total counter')).toBeLessThan(out.indexOf('# TYPE a_gauge gauge'));
    expect(out.indexOf('# TYPE a_gauge gauge')).toBeLessThan(out.indexOf('# TYPE m_hist histogram'));
  });

  it('getMetrics() es un alias de render() y reset() vacía la salida', () => {
    metrics.increment('x_total', 5);
    expect(metrics.getMetrics()).toBe(metrics.render());
    metrics.reset();
    expect(metrics.render()).toBe('');
  });

  it('los helpers de dominio registran series conocidas', () => {
    metrics.recordRAGSearch(42, 5, true, false);
    metrics.recordRAGReindex(100, 100, 250, false);
    metrics.recordAPIRequest('GET', '/api/rag/search', 200, 42);
    metrics.recordError('rag', 'timeout');
    metrics.recordGraphQuery(7, 3);
    metrics.recordCacheHit('library', true);

    const out = metrics.render();
    for (const name of [
      'rag_search_duration_ms',
      'rag_search_total',
      'rag_search_results',
      'rag_reindex_total',
      'rag_vectors_indexed',
      'http_requests_total',
      'http_requests_by_status',
      'errors_total',
      'graph_queries_total',
      'cache_requests_total',
    ]) {
      expect(out).toContain(`# TYPE ${name} `);
    }
  });
});

describe('tracing con AsyncLocalStorage (N-46)', () => {
  it('getCurrentSpan devuelve undefined fuera de un span', () => {
    expect(getCurrentSpan()).toBeUndefined();
  });

  it('withSpan activa el span y lo restaura al terminar', async () => {
    let outer: Span | undefined;

    await withSpan('peticion', async () => {
      outer = getCurrentSpan();
      expect(outer?.name).toBe('peticion');
      await Promise.resolve();
      expect(getCurrentSpan()).toBe(outer);
    });

    expect(outer?.endTime).not.toBeNull();
    expect(getCurrentSpan()).toBeUndefined();
  });

  it('los spans creados dentro heredan traceId y parentSpanId', async () => {
    await withSpan('padre', async () => {
      const padre = getCurrentSpan()!;

      await withSpan('hijo', async () => {
        const hijo = getCurrentSpan()!;
        expect(hijo.traceId).toBe(padre.traceId);
        expect(hijo.parentSpanId).toBe(padre.spanId);
      });

      const nieto = startSpan('nieto');
      expect(nieto.traceId).toBe(padre.traceId);
      expect(nieto.parentSpanId).toBe(padre.spanId);
    });
  });

  it('runWithSpan y createChildSpan respetan la jerarquía', () => {
    const abuelo = startSpan('abuelo');
    const padre = createChildSpan(abuelo, 'padre');

    const visto = runWithSpan(padre, () => getCurrentSpan());
    expect(visto).toBe(padre);
    expect(padre.parentSpanId).toBe(abuelo.spanId);
    expect(getCurrentSpan()).toBeUndefined();
  });

  it('endSpan registra error y es idempotente', () => {
    const span = startSpan('fallo');
    endSpan(span, new Error('boom'));
    const firstEnd = span.endTime;

    expect(span.tags.error).toBe('true');
    expect(span.tags.error_message).toBe('boom');
    expect(span.events.some((event) => event.name === 'error')).toBe(true);

    endSpan(span);
    expect(span.endTime).toBe(firstEnd);
  });

  it('tracingMiddleware propaga el contexto a next() y cierra el span en finish', () => {
    let captured: Span | undefined;
    let onFinish: (() => void) | undefined;
    const req: any = {
      method: 'GET',
      path: '/api/rag/search',
      url: '/api/rag/search?q=compost',
      headers: {},
      get: () => 'vitest-agent',
    };
    const res: any = {
      statusCode: 200,
      setHeader: vi.fn(),
      on: (event: string, cb: () => void) => {
        if (event === 'finish') onFinish = cb;
      },
    };

    tracingMiddleware(req, res, () => {
      captured = getCurrentSpan();
    });

    expect(captured?.name).toBe('GET /api/rag/search');
    expect(captured?.tags['http.method']).toBe('GET');
    expect(req.traceContext.traceId).toBe(captured?.traceId);
    expect(getCurrentSpan()).toBeUndefined();

    onFinish?.();
    expect(captured?.endTime).not.toBeNull();
    expect(captured?.tags['http.status_code']).toBe('200');
  });

  it('no publica X-Trace-ID/X-Span-ID salvo opt-in (D-14)', () => {
    const req: any = { method: 'GET', path: '/api/health', url: '/api/health', headers: {}, get: () => '' };
    const res: any = { statusCode: 200, setHeader: vi.fn(), on: vi.fn() };

    tracingMiddleware(req, res, () => {});

    expect(res.setHeader).not.toHaveBeenCalled();
  });

  it('publica las cabeceras cuando EXPOSE_TRACE_HEADERS=true (D-14)', () => {
    vi.stubEnv('EXPOSE_TRACE_HEADERS', 'true');
    try {
      const req: any = { method: 'GET', path: '/api/health', url: '/api/health', headers: {}, get: () => '' };
      const res: any = { statusCode: 200, setHeader: vi.fn(), on: vi.fn() };

      tracingMiddleware(req, res, () => {});

      expect(res.setHeader).toHaveBeenCalledWith('X-Trace-ID', req.traceContext.traceId);
      expect(res.setHeader).toHaveBeenCalledWith('X-Span-ID', req.traceContext.spanId);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('withSpan cierra el span aunque el callback lance (N-47)', async () => {
    let captured: Span | undefined;

    await expect(withSpan('falla', async () => {
      captured = getCurrentSpan();
      throw new Error('boom');
    })).rejects.toThrow('boom');

    expect(captured?.endTime).not.toBeNull();
    expect(captured?.tags.error).toBe('true');
    expect(getCurrentSpan()).toBeUndefined();
  });
});
