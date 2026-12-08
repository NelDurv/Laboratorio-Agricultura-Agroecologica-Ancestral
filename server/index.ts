import express from 'express';
import type { RequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { openapiSpec } from './swagger';
import { registerRoutes } from './routes';
import { requireApiKey } from './middleware/auth';
import { metricsMiddleware, tracingMiddleware, logger, metrics } from './observability';

const app = express();
const PORT = parseInt(process.env.API_PORT || '3001', 10);
const HOST = process.env.HOST || '0.0.0.0';
const isProduction = process.env.NODE_ENV === 'production';

// Detrás de nginx/docker-compose hay exactamente un proxy delante del backend.
// Sin esto `req.ip` es la IP del proxy para todos los clientes y todos los
// rate limits comparten un único bucket (S-18).
app.set('trust proxy', isProduction ? 1 : false);

// Startup validation
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey === '') {
  if (isProduction) {
    console.error('❌ [RAG] GEMINI_API_KEY es obligatoria en producción');
    process.exit(1);
  }
  console.warn('⚠️  [RAG] GEMINI_API_KEY no detectada. El endpoint /api/rag/answer operará en modo fallback local.');
} else {
  console.log('✅ [RAG] Gemini API Key configurada. Respuestas con IA activadas.');
}

const adminApiKey = process.env.ADMIN_API_KEY;
if (!adminApiKey) {
  // No hacemos fail-fast: el middleware responde 500 (nunca deja pasar la request),
  // así que el fallo es seguro y explícito. Ver requireApiKey en middleware/auth.ts.
  console.warn('⚠️  [SECURITY] ADMIN_API_KEY no configurada. /reindex y /learn responderán 500.');
} else if (adminApiKey.length < 32) {
  console.warn('⚠️  [SECURITY] ADMIN_API_KEY muy corta (mínimo 32 caracteres recomendados).');
} else {
  console.log('✅ [SECURITY] ADMIN_API_KEY configurada correctamente.');
}

const recaptchaSecret = process.env.RECAPTCHA_SECRET_KEY;
if (!recaptchaSecret) {
  console.warn('⚠️  [SECURITY] RECAPTCHA_SECRET_KEY no configurada. Formulario comunidad sin validación anti-bot.');
} else {
  console.log('✅ [SECURITY] reCAPTCHA v3 configurado.');
}

const dataEncryptionKey = process.env.DATA_ENCRYPTION_KEY;
if (!dataEncryptionKey) {
  if (isProduction) {
    // Cifrar PII con la clave pública del repositorio es peor que no arrancar (S-20).
    console.error('❌ [SECURITY] DATA_ENCRYPTION_KEY es obligatoria en producción');
    process.exit(1);
  }
  console.warn('⚠️  [SECURITY] DATA_ENCRYPTION_KEY no configurada. Usando clave de desarrollo (solo local).');
} else if (dataEncryptionKey.length < 32) {
  console.warn('⚠️  [SECURITY] DATA_ENCRYPTION_KEY muy corta (mínimo 32 caracteres).');
} else {
  console.log('✅ [SECURITY] DATA_ENCRYPTION_KEY configurada.');
}

const allowedOrigins = [
  // localhost solo fuera de producción: en prod el origen debe declararse.
  ...(isProduction ? [] : ['http://localhost:3000', 'http://localhost:5173']),
  // Producción: ALLOWED_ORIGINS (lista separada por comas). Se acepta
  // CORS_ORIGIN como alias porque docker-compose.yml ya lo definía.
  ...((process.env.ALLOWED_ORIGINS ?? process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map(o => o.trim())
    .filter(Boolean)),
];

if (isProduction && !process.env.ALLOWED_ORIGINS && !process.env.CORS_ORIGIN) {
  console.error('❌ [CORS] Define ALLOWED_ORIGINS en producción (lista separada por comas)');
  process.exit(1);
}

app.use(cors({
  origin: (origin, callback) => {
    // Permitir requests sin origin (ej. curl, mobile apps, server-to-server)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    
    if (isProduction) {
      // En producción: fail-fast, no permitir orígenes no autorizados
      console.warn(`[CORS] Origen bloqueado en producción: ${origin}`);
      return callback(new Error('Not allowed by CORS'));
    }
    
    // En desarrollo: permitir localhost y warn
    if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
      console.warn(`[CORS] Origen desarrollo permitido: ${origin}`);
      return callback(null, true);
    }
    
    console.warn(`[CORS] Origen no permitido: ${origin}`);
    return callback(new Error('Not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'X-Recaptcha-Token'],
  maxAge: isProduction ? 86400 : 0, // No cache en desarrollo
}));

// Límite de tamaño del body (S-22). 100 KB cubre de sobra cualquier payload
// legítimo de esta API (el mayor es una pregunta de comunidad de 1 KB).
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// Observability middleware (must be early)
app.use(tracingMiddleware);
app.use(metricsMiddleware);

// Helmet — HTTP security headers
// CSP diferenciada por entorno (S-21):
//  - producción: sin 'unsafe-eval'/'unsafe-inline' en scripts, `wasm-unsafe-eval`
//    para el runtime wasm, connectSrc restringido al propio origen, y
//    objectSrc/baseUri/formAction cerrados.
//  - desarrollo: se relaja para Vite (HMR por ws) y React Refresh.
// Swagger UI (/api/docs) necesita su propia CSP laxa; se sobrescribe abajo.
const cspDirectives = isProduction
  ? {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      imgSrc: ["'self'", 'data:', 'https://images.unsplash.com', 'https://*.unsplash.com'],
      fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
      connectSrc: ["'self'", ...allowedOrigins],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: [],
    }
  : {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      imgSrc: ["'self'", 'data:', 'https://images.unsplash.com', 'https://*.unsplash.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      connectSrc: ["'self'", 'http://localhost:3000', 'http://localhost:3001', 'ws://localhost:3000'],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
    };

app.use(helmet({
  contentSecurityPolicy: { directives: cspDirectives },
  crossOriginEmbedderPolicy: { policy: 'credentialless' },
  crossOriginOpenerPolicy: { policy: 'same-origin' },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
}));

// Permissions-Policy (Helmet no lo incluye por defecto)
app.use((_req, res, next) => {
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), interest-cohort=(), payment=(), usb=(), screen-wake-lock=(), autoplay=(), fullscreen=(self)'
  );
  next();
});

// Rate limiting global: 100 requests / 15 min por IP.
// /health y /metrics quedan fuera: el HEALTHCHECK de Docker y Prometheus no
// deben consumir la cuota de los usuarios (si no, el propio contenedor puede
// agotar el bucket y el servicio se marca como caído).
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === '/health' || req.path === '/metrics',
  message: { error: 'Demasiadas peticiones. Intenta de nuevo en 15 minutos.' },
});
app.use('/api', globalLimiter);

// Swagger UI inyecta estilos y un script de inicialización inline; necesita una
// CSP más laxa que la del resto de la API. Se sobrescribe solo en esa ruta.
app.use('/api/docs', (_req, res, next) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'"
  );
  next();
});

// Swagger UI — documentación interactiva de la API
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapiSpec, {
  customSiteTitle: 'Laboratorio Respaldo Terra API Docs',
  customCss: '.swagger-ui .topbar { display: none }',
}));

// Metrics endpoint (Prometheus-compatible).
// D-13: en producción exige `x-api-key` (misma clave administrativa) para no
// exponer topología, latencias y errores a cualquiera que alcance el puerto.
const metricsHandler: RequestHandler = (_req, res) => {
  res.set('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
  res.send(metrics.getMetrics());
};

if (isProduction) {
  app.get('/api/metrics', requireApiKey, metricsHandler);
} else {
  app.get('/api/metrics', metricsHandler);
}

// Health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
  });
});

// Registro automático de rutas
registerRoutes(app);

app.use((_req, res) => {
  res.status(404).json({ error: 'Not Found', message: 'Endpoint no encontrado. Consulta /api/status para ver los endpoints disponibles.' });
});

app.use((_err: Error & { type?: string; status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  // Body demasiado grande (express.json limit) → 413, no 500.
  if (_err.type === 'entity.too.large' || _err.status === 413) {
    res.status(413).json({
      error: 'Payload Too Large',
      message: 'El cuerpo de la petición supera el límite de 100 KB',
    });
    return;
  }

  // JSON malformado → 400 (el cliente puede corregirlo), no 500.
  if (_err.type === 'entity.parse.failed' || _err.status === 400) {
    res.status(400).json({ error: 'Bad Request', message: 'JSON malformado' });
    return;
  }

  logger.error({ err: _err }, '[API] Error no controlado');
  res.status(500).json({ error: 'Internal Server Error' });
});

const server = app.listen(PORT, HOST, () => {
  console.log(`[API] Servidor REST corriendo en http://${HOST}:${PORT}/api`);
});

// Graceful shutdown (D-11): dejar de aceptar conexiones antes de salir.
// Antes se llamaba a process.exit(0) directamente y las requests en vuelo
// se cortaban a mitad de respuesta.
let shuttingDown = false;

function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'shutting down gracefully');

  const forceExit = setTimeout(() => {
    logger.warn('[API] Cierre forzado tras 10 s sin terminar conexiones');
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  server.close((err) => {
    clearTimeout(forceExit);
    if (err) {
      logger.error({ err }, '[API] Error al cerrar el servidor');
      process.exit(1);
    }
    metrics.shutdown();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
