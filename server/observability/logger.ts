import pino from 'pino';
import path from 'path';
import fs from 'fs';
import { rotateLogFile, readLogMaxBytes } from './log-rotation';

const isDev = process.env.NODE_ENV !== 'production';

/**
 * Destino opcional a archivo (D-12). Antes se creaba `logs/` y nunca se usaba.
 * Con `LOG_FILE` los logs van a disco (JSON) y se rotan al arrancar; sin la
 * variable todo sigue yendo a stdout.
 */
function createLogDestination(): pino.DestinationStream | undefined {
  const logFile = process.env.LOG_FILE?.trim();
  if (!logFile) return undefined;

  const resolved = path.resolve(logFile);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  rotateLogFile(resolved, readLogMaxBytes(process.env.LOG_MAX_BYTES));

  return pino.destination({ dest: resolved, append: true, sync: false });
}

const destination = createLogDestination();

const options: pino.LoggerOptions = {
  level: process.env.LOG_LEVEL || (isDev ? 'debug' : 'info'),
  base: {
    service: 'agricultura-antigua-api',
    version: process.env.npm_package_version || '2.4.0',
  },
  formatters: {
    level: (label) => ({ level: label }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
};

// `transport` y `destination` son excluyentes en Pino: el archivo va en JSON.
if (!destination && isDev) {
  options.transport = {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'HH:MM:ss Z',
      ignore: 'pid,hostname',
    },
  };
}

export const logger = destination ? pino(options, destination) : pino(options);

// Child loggers for different subsystems
export const createLogger = (name: string) => logger.child({ subsystem: name });

// Pre-configured loggers
export const ragLogger = createLogger('rag');
export const apiLogger = createLogger('api');
export const authLogger = createLogger('auth');
export const graphLogger = createLogger('graph');
export const searchLogger = createLogger('search');
export const feedbackLogger = createLogger('feedback');

// Request logging helper
export function logRequest(req: any, res: any, startTime: number) {
  const duration = Date.now() - startTime;
  apiLogger.info({
    method: req.method,
    url: req.url,
    statusCode: res.statusCode,
    durationMs: duration,
    userAgent: req.get('user-agent'),
    ip: req.ip,
  }, `${req.method} ${req.url} ${res.statusCode} ${duration}ms`);
}

// RAG-specific logging
export function logRAGSearch(query: string, results: number, durationMs: number, useReranker: boolean) {
  ragLogger.info({
    query: query.slice(0, 100),
    resultsCount: results,
    durationMs,
    reranked: useReranker,
  }, 'RAG search completed');
}

export function logRAGReindex(chunks: number, vectors: number, durationMs: number, fallback: boolean) {
  ragLogger.info({
    chunks,
    vectors,
    durationMs,
    fallback,
  }, 'RAG reindex completed');
}

// Error logging with context
export function logError(logger: pino.Logger, error: Error, context: Record<string, any> = {}) {
  logger.error({
    err: {
      message: error.message,
      stack: error.stack,
      name: error.name,
    },
    ...context,
  }, error.message);
}

export default logger;