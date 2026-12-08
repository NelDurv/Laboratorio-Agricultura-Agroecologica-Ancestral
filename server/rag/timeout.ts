/**
 * Timeouts para llamadas externas del pipeline RAG (N-37/N-38).
 *
 * Ni Gemini ni ChromaDB garantizan respuesta: una petición colgada bloquea el
 * request HTTP hasta que el cliente se cansa. `withTimeout` acota la espera,
 * aborta la señal (para que el SDK cancele si lo soporta) y lanza un error
 * tipado que el llamador puede convertir en fallback.
 */

export class TimeoutError extends Error {
  readonly label: string;
  readonly timeoutMs: number;

  constructor(label: string, timeoutMs: number) {
    super(`Timeout de ${timeoutMs} ms en ${label}`);
    this.name = 'TimeoutError';
    this.label = label;
    this.timeoutMs = timeoutMs;
  }
}

function readTimeout(raw: string | undefined, fallback: number): number {
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/** Presupuesto por llamada al modelo. */
export const GEMINI_TIMEOUT_MS = readTimeout(process.env.GEMINI_TIMEOUT_MS, 20_000);
/** Presupuesto por operación de ChromaDB (heartbeat, query, add...). */
export const CHROMA_TIMEOUT_MS = readTimeout(process.env.CHROMA_TIMEOUT_MS, 8_000);

export async function withTimeout<T>(
  label: string,
  run: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number = GEMINI_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new TimeoutError(label, timeoutMs));
    }, timeoutMs);
    // No mantener vivo el proceso solo por un temporizador pendiente.
    (timer as unknown as { unref?: () => void }).unref?.();
  });

  try {
    return await Promise.race([run(controller.signal), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function isTimeoutError(error: unknown): error is TimeoutError {
  return error instanceof TimeoutError;
}
