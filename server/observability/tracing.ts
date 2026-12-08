import { AsyncLocalStorage } from 'async_hooks';
import { randomUUID } from 'crypto';
import { logger } from './logger';

/**
 * Tracing mínimo con propagación de contexto real (N-46).
 *
 * `getCurrentSpan()` devolvía siempre `undefined` y `createChildSpan` exigía
 * pasar el padre a mano, así que los spans de base de datos o RAG quedaban
 * huérfanos. Con `AsyncLocalStorage` el span activo viaja con la cadena de
 * promesas: basta `withSpan('nombre', fn)` para que cualquier `startSpan`
 * posterior (o `getCurrentSpan()`) cuelgue automáticamente del actual.
 */

export interface Span {
  traceId: string;
  spanId: string;
  parentSpanId: string | null;
  name: string;
  startTime: number;
  endTime: number | null;
  tags: Record<string, string>;
  events: Array<{ name: string; timestamp: number; attributes?: Record<string, unknown> }>;
}

export interface TraceContext {
  traceId: string;
  spanId: string;
}

const spanStorage = new AsyncLocalStorage<Span>();

export function getCurrentSpan(): Span | undefined {
  return spanStorage.getStore();
}

export function startSpan(name: string, parentContext?: TraceContext, tags: Record<string, string> = {}): Span {
  const implicitParent = parentContext ?? getCurrentSpan();
  const traceId = implicitParent?.traceId || randomUUID();
  const spanId = randomUUID();
  const parentSpanId = implicitParent?.spanId || null;

  const span: Span = {
    traceId,
    spanId,
    parentSpanId,
    name,
    startTime: Date.now(),
    endTime: null,
    tags: { ...tags, 'span.kind': 'internal' },
    events: [],
  };

  return span;
}

/** Ejecuta `fn` con `span` como span activo (y restaura el anterior al salir). */
export function runWithSpan<T>(span: Span, fn: () => T): T {
  return spanStorage.run(span, fn);
}

export function endSpan(span: Span, error?: Error): void {
  if (span.endTime !== null) return;
  span.endTime = Date.now();

  if (error) {
    span.tags.error = 'true';
    span.tags.error_message = error.message;
    span.events.push({
      name: 'error',
      timestamp: Date.now(),
      attributes: { message: error.message, stack: error.stack },
    });
  }

  const duration = span.endTime - span.startTime;
  logger.debug(
    {
      traceId: span.traceId,
      spanId: span.spanId,
      parentSpanId: span.parentSpanId,
      name: span.name,
      durationMs: duration,
      tags: span.tags,
    },
    `Span completed: ${span.name}`,
  );
}

export function addSpanEvent(span: Span, name: string, attributes?: Record<string, unknown>): void {
  span.events.push({ name, timestamp: Date.now(), attributes });
}

export function setSpanTag(span: Span, key: string, value: string): void {
  span.tags[key] = value;
}

export function getTraceContext(span: Span): TraceContext {
  return { traceId: span.traceId, spanId: span.spanId };
}

/**
 * Cabeceras de trazado opt-in (D-14): publicarlas ayuda a correlacionar, pero
 * también revela identificadores internos a cualquier cliente. Por defecto no
 * se exponen; se activan con `EXPOSE_TRACE_HEADERS=true`.
 */
function exposeTraceHeaders(): boolean {
  return process.env.EXPOSE_TRACE_HEADERS === 'true';
}

// Express middleware for automatic tracing
export function tracingMiddleware(req: any, res: any, next: any) {
  const traceId = (req.headers['x-trace-id'] as string) || randomUUID();
  const parentSpanId = req.headers['x-span-id'] as string;

  const parentContext: TraceContext | undefined = parentSpanId ? { traceId, spanId: parentSpanId } : undefined;

  const span = startSpan(`${req.method} ${req.path}`, parentContext, {
    'http.method': req.method,
    'http.url': req.url,
    'http.route': req.route?.path || req.path,
    'http.user_agent': req.get('user-agent') || '',
  });
  // Reutilizar el traceId del cliente también sin span padre.
  span.traceId = traceId;

  req.traceContext = { traceId: span.traceId, spanId: span.spanId };
  req.span = span;

  if (exposeTraceHeaders()) {
    res.setHeader('X-Trace-ID', span.traceId);
    res.setHeader('X-Span-ID', span.spanId);
  }

  res.on('finish', () => {
    setSpanTag(span, 'http.status_code', String(res.statusCode));
    if (res.statusCode >= 400) {
      span.tags.error = 'true';
    }
    endSpan(span);
  });

  // Todo lo que cuelgue de esta petición hereda el span activo.
  runWithSpan(span, next);
}

// Helper to create child spans
export function createChildSpan(parentSpan: Span, name: string, tags: Record<string, string> = {}): Span {
  return startSpan(name, getTraceContext(parentSpan), tags);
}

// Async wrapper with automatic span management
export async function withSpan<T>(
  name: string,
  fn: (span: Span) => Promise<T>,
  parentContext?: TraceContext,
  tags?: Record<string, string>,
): Promise<T> {
  const span = startSpan(name, parentContext, tags);
  try {
    return await runWithSpan(span, () => fn(span));
  } catch (error) {
    endSpan(span, error as Error);
    throw error;
  } finally {
    // `endSpan` es idempotente: si el catch ya cerró el span, no hace nada.
    // Así ni una cancelación (`AbortError`) deja spans abiertos (N-47).
    endSpan(span);
  }
}

// Decorator for class methods
export function traced(name?: string, tags?: Record<string, string>) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;
    const spanName = name || `${target.constructor.name}.${propertyKey}`;

    descriptor.value = async function (...args: any[]) {
      const span = startSpan(spanName, undefined, tags);
      try {
        return await runWithSpan(span, () => originalMethod.apply(this, args));
      } catch (error) {
        endSpan(span, error as Error);
        throw error;
      } finally {
        endSpan(span);
      }
    };
    return descriptor;
  };
}

export default {
  startSpan,
  endSpan,
  getCurrentSpan,
  runWithSpan,
  tracingMiddleware,
  createChildSpan,
  withSpan,
  traced,
};
