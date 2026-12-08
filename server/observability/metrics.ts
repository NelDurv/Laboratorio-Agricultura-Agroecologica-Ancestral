import { logger } from './logger';

/**
 * Métricas en formato de exposición Prometheus (N-45).
 *
 * La versión anterior emitía un `# TYPE` por cada combinación de etiquetas y
 * trataba los histogramas como `summary` (solo `_sum`/`_count`), así que
 * `histogram_quantile()` y cualquier panel de latencia recibían datos rotos.
 * Ahora:
 *  - Cada métrica declara su `# TYPE` una sola vez.
 *  - Los histogramas exponen `_bucket{le=...}` acumulados, `_sum`, `_count` y `+Inf`.
 *  - No se añade timestamp: Prometheus lo pone al hacer el scrape.
 */

const DEFAULT_BUCKETS_MS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 30000];

type LabelMap = Record<string, string>;

interface CounterEntry {
  name: string;
  tags: LabelMap;
  value: number;
}

interface GaugeEntry {
  name: string;
  tags: LabelMap;
  value: number;
}

interface HistogramEntry {
  name: string;
  tags: LabelMap;
  /** Límites superiores, en orden ascendente. */
  bounds: number[];
  /** Conteo no acumulado por bucket; el índice `bounds.length` es `+Inf`. */
  counts: number[];
  sum: number;
  count: number;
}

function sanitizeName(name: string): string {
  const clean = name.replace(/[^a-zA-Z0-9_:]/g, '_');
  return /^[a-zA-Z_:]/.test(clean) ? clean : `_${clean}`;
}

function escapeLabel(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

function formatLabels(tags: LabelMap): string {
  const entries = Object.entries(tags).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return '';
  const inner = entries.map(([k, v]) => `${sanitizeName(k)}="${escapeLabel(String(v))}"`).join(',');
  return `{${inner}}`;
}

function formatValue(value: number): string {
  if (!Number.isFinite(value)) return value > 0 ? '+Inf' : Number.isNaN(value) ? 'NaN' : '-Inf';
  return String(value);
}

export class MetricsCollector {
  private counters = new Map<string, CounterEntry>();
  private gauges = new Map<string, GaugeEntry>();
  private histograms = new Map<string, HistogramEntry>();
  private bucketOverrides = new Map<string, number[]>();
  private flushInterval: NodeJS.Timeout | null = null;
  private readonly autoFlush: boolean;

  constructor(options: { autoFlush?: boolean; flushIntervalMs?: number } = {}) {
    this.autoFlush = options.autoFlush ?? true;
    if (this.autoFlush) this.startFlushInterval(options.flushIntervalMs ?? 30_000);
  }

  private startFlushInterval(intervalMs: number) {
    this.flushInterval = setInterval(() => this.flush(), intervalMs);
    // No mantener vivo el proceso (ni los tests) solo por el flush periódico.
    (this.flushInterval as unknown as { unref?: () => void }).unref?.();
  }

  private getKey(name: string, tags: LabelMap): string {
    const tagStr = Object.entries(tags)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join(',');
    return tagStr ? `${name}{${tagStr}}` : name;
  }

  /** Declara buckets propios para una métrica de histograma (deben ir en ascendente). */
  registerBuckets(name: string, bounds: number[]): void {
    const sorted = [...new Set(bounds)].filter((b) => Number.isFinite(b)).sort((a, b) => a - b);
    if (sorted.length > 0) this.bucketOverrides.set(sanitizeName(name), sorted);
  }

  increment(name: string, value = 1, tags: LabelMap = {}): void {
    const key = this.getKey(name, tags);
    const existing = this.counters.get(key);
    if (existing) {
      existing.value += value;
    } else {
      this.counters.set(key, { name: sanitizeName(name), tags: { ...tags }, value });
    }
  }

  gauge(name: string, value: number, tags: LabelMap = {}): void {
    const key = this.getKey(name, tags);
    this.gauges.set(key, { name: sanitizeName(name), tags: { ...tags }, value });
  }

  histogram(name: string, value: number, tags: LabelMap = {}): void {
    const safeName = sanitizeName(name);
    const key = this.getKey(name, tags);
    let hist = this.histograms.get(key);
    if (!hist) {
      const bounds = this.bucketOverrides.get(safeName) ?? DEFAULT_BUCKETS_MS;
      hist = {
        name: safeName,
        tags: { ...tags },
        bounds,
        counts: new Array(bounds.length + 1).fill(0),
        sum: 0,
        count: 0,
      };
      this.histograms.set(key, hist);
    }

    hist.sum += value;
    hist.count += 1;
    const index = hist.bounds.findIndex((bound) => value <= bound);
    hist.counts[index === -1 ? hist.counts.length - 1 : index] += 1;
  }

  timing(name: string, durationMs: number, tags: LabelMap = {}): void {
    this.histogram(`${name}_duration_ms`, durationMs, tags);
  }

  render(): string {
    const lines: string[] = [];
    this.renderGroup(
      lines,
      'counter',
      [...this.counters.values()].map((entry) => ({
        name: entry.name,
        tags: entry.tags,
        write: () => lines.push(`${entry.name}${formatLabels(entry.tags)} ${formatValue(entry.value)}`),
      })),
    );

    this.renderGroup(
      lines,
      'gauge',
      [...this.gauges.values()].map((entry) => ({
        name: entry.name,
        tags: entry.tags,
        write: () => lines.push(`${entry.name}${formatLabels(entry.tags)} ${formatValue(entry.value)}`),
      })),
    );

    this.renderGroup(
      lines,
      'histogram',
      [...this.histograms.values()].map((entry) => ({
        name: entry.name,
        tags: entry.tags,
        write: () => {
          let cumulative = 0;
          entry.bounds.forEach((bound, index) => {
            cumulative += entry.counts[index];
            const labels = formatLabels({ ...entry.tags, le: formatValue(bound) });
            lines.push(`${entry.name}_bucket${labels} ${cumulative}`);
          });
          cumulative += entry.counts[entry.bounds.length];
          const infLabels = formatLabels({ ...entry.tags, le: '+Inf' });
          lines.push(`${entry.name}_bucket${infLabels} ${cumulative}`);
          const base = formatLabels(entry.tags);
          lines.push(`${entry.name}_sum${base} ${formatValue(entry.sum)}`);
          lines.push(`${entry.name}_count${base} ${entry.count}`);
        },
      })),
    );

    const body = lines.join('\n').replace(/\n+$/, '');
    return body ? `${body}\n` : '';
  }

  private renderGroup(
    lines: string[],
    type: 'counter' | 'gauge' | 'histogram',
    entries: Array<{ name: string; tags: LabelMap; write: () => void }>,
  ): void {
    if (entries.length === 0) return;

    entries.sort((a, b) => {
      const byName = a.name.localeCompare(b.name);
      return byName !== 0 ? byName : formatLabels(a.tags).localeCompare(formatLabels(b.tags));
    });

    let current: string | null = null;
    for (const entry of entries) {
      if (entry.name !== current) {
        if (current !== null) lines.push('');
        lines.push(`# TYPE ${entry.name} ${type}`);
        current = entry.name;
      }
      entry.write();
    }
    lines.push('');
  }

  /** Alias histórico; devuelve lo mismo que `render()`. */
  getMetrics(): string {
    return this.render();
  }

  /** Descarta todas las series (tests y reinicios). */
  reset(): void {
    this.counters.clear();
    this.gauges.clear();
    this.histograms.clear();
  }

  flush(): void {
    const snapshot = this.render().trim();
    if (snapshot) {
      logger.debug({ metrics: snapshot }, 'Metrics flush');
    }
  }

  // Helpers de dominio ------------------------------------------------

  recordRAGSearch(durationMs: number, resultsCount: number, useReranker: boolean, fallback: boolean) {
    this.timing('rag_search', durationMs, { reranked: String(useReranker), fallback: String(fallback) });
    this.increment('rag_search_total', 1, { reranked: String(useReranker), fallback: String(fallback) });
    this.gauge('rag_search_results', resultsCount, { reranked: String(useReranker) });
  }

  recordRAGReindex(chunks: number, vectors: number, durationMs: number, fallback: boolean) {
    this.timing('rag_reindex', durationMs, { fallback: String(fallback) });
    this.increment('rag_reindex_total', 1, { fallback: String(fallback) });
    this.gauge('rag_vectors_indexed', vectors);
    this.gauge('rag_chunks_processed', chunks);
  }

  recordAPIRequest(method: string, path: string, statusCode: number, durationMs: number) {
    this.timing('http_request', durationMs, { method, path, status: String(statusCode) });
    this.increment('http_requests_total', 1, { method, path, status: String(statusCode) });
    this.increment('http_requests_by_status', 1, { status: String(statusCode) });
  }

  recordError(component: string, errorType: string) {
    this.increment('errors_total', 1, { component, error_type: errorType });
  }

  recordGraphQuery(durationMs: number, resultsCount: number) {
    this.timing('graph_query', durationMs);
    this.increment('graph_queries_total', 1);
    this.gauge('graph_query_results', resultsCount);
  }

  recordCacheHit(cacheName: string, hit: boolean) {
    this.increment('cache_requests_total', 1, { cache: cacheName, hit: String(hit) });
  }

  shutdown(): void {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
      this.flushInterval = null;
    }
    this.flush();
  }
}

export const metrics = new MetricsCollector();
export { DEFAULT_BUCKETS_MS };

// Express middleware for automatic request metrics
export function metricsMiddleware(req: any, res: any, next: any) {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    metrics.recordAPIRequest(req.method, req.path, res.statusCode, duration);
  });
  next();
}

export default metrics;
