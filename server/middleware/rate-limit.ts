// server/middleware/rate-limit.ts
// Limitadores compartidos por los endpoints sensibles.
//
// Antes cada router gestionaba su propio contador: `knowledge.ts` usaba un `Map`
// en memoria que nunca se purgaba (fuga de memoria con tráfico sostenido) y
// `rag.ts` no limitaba `/reindex` ni `/learn` (S-11, S-12). `express-rate-limit`
// resuelve ambas cosas: su MemoryStore expira automáticamente los registros y
// devuelve `Retry-After` en el 429.
//
// Nota multi-réplica: MemoryStore es local al proceso. Con más de una instancia
// hay que usar un store compartido (`REDIS_URL` + `rate-limit-redis`) para que
// el límite sea global; mientras el despliegue sea un único contenedor, es
// suficiente.

import rateLimit from 'express-rate-limit';

const HOUR_MS = 60 * 60 * 1000;
const isProduction = process.env.NODE_ENV === 'production';

function intEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const RATE_LIMIT_CONFIG = {
  communityQuestion: {
    windowMs: HOUR_MS,
    // 3/hora por IP en producción (formulario público, anti-spam).
    limit: intEnv('COMMUNITY_RATE_LIMIT_MAX', isProduction ? 3 : 20),
  },
  adminWrite: {
    windowMs: HOUR_MS,
    // Reindexar/aprender son operaciones administrativas y costosas.
    limit: intEnv('ADMIN_RATE_LIMIT_MAX', isProduction ? 2 : 50),
  },
  answer: {
    windowMs: 60_000,
    limit: intEnv('ANSWER_RATE_LIMIT_MAX', 20),
  },
} as const;

function buildLimiter(
  name: string,
  config: { windowMs: number; limit: number },
  message: string,
) {
  return rateLimit({
    windowMs: config.windowMs,
    limit: config.limit,
    standardHeaders: 'draft-7',
    // `legacyHeaders` mantiene los `X-RateLimit-*` que ya consumía el frontend (S-17).
    legacyHeaders: true,
    // No cuenta preflight ni peticiones HEAD/OPTIONS.
    skip: (req) => req.method === 'OPTIONS' || req.method === 'HEAD',
    message: {
      error: message,
      retryAfter: Math.ceil(config.windowMs / 1000),
    },
    // Log estructurado en lugar del console.error por defecto.
    handler: (req, res, _next, options) => {
      console.warn(`[RATE-LIMIT] ${name} excedido ip=${req.ip} ruta=${req.originalUrl}`);
      res.status(options.statusCode).json(options.message);
    },
  });
}

export const communityQuestionLimiter = buildLimiter(
  'community-question',
  RATE_LIMIT_CONFIG.communityQuestion,
  'Demasiadas preguntas. Intente de nuevo en una hora.',
);

export const adminWriteLimiter = buildLimiter(
  'admin-write',
  RATE_LIMIT_CONFIG.adminWrite,
  'Demasiadas operaciones administrativas. Intente de nuevo más tarde.',
);

export const answerLimiter = buildLimiter(
  'answer',
  RATE_LIMIT_CONFIG.answer,
  'Demasiadas consultas al asistente. Espera un minuto antes de preguntar de nuevo.',
);

/**
 * Valores reales de la cuota para reflejarlos en la respuesta.
 * El limitador ya escribió los headers antes de llamar al handler.
 */
export function readRateLimitHeaders(res: {
  getHeader: (name: string) => number | string | string[] | undefined;
}) {
  const limit = Number(res.getHeader('X-RateLimit-Limit'));
  const remaining = Number(res.getHeader('X-RateLimit-Remaining'));
  const reset = Number(res.getHeader('X-RateLimit-Reset'));

  return {
    limit: Number.isFinite(limit) ? limit : 0,
    remaining: Number.isFinite(remaining) ? remaining : 0,
    /// epoch en segundos (estándar de los headers)
    reset: Number.isFinite(reset) ? reset : 0,
  };
}
