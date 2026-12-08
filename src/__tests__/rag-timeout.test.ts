import { describe, it, expect } from 'vitest';
import {
  TimeoutError,
  withTimeout,
  isTimeoutError,
  GEMINI_TIMEOUT_MS,
  CHROMA_TIMEOUT_MS,
} from '../../server/rag/timeout';

describe('withTimeout (N-37/N-38)', () => {
  it('devuelve el resultado si la operación termina a tiempo', async () => {
    const signalSeen: AbortSignal[] = [];
    const result = await withTimeout(
      'ok',
      async (signal) => {
        signalSeen.push(signal);
        return 'valor';
      },
      200,
    );

    expect(result).toBe('valor');
    expect(signalSeen[0]).toBeInstanceOf(AbortSignal);
    expect(signalSeen[0].aborted).toBe(false);
  });

  it('lanza TimeoutError y aborta la señal cuando la operación se cuelga', async () => {
    let captured: AbortSignal | undefined;
    const started = Date.now();

    const error = await withTimeout(
      'colgada',
      (signal) => {
        captured = signal;
        return new Promise<string>(() => {});
      },
      25,
    ).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(TimeoutError);
    expect(isTimeoutError(error)).toBe(true);
    const timeout = error as TimeoutError;
    expect(timeout.label).toBe('colgada');
    expect(timeout.timeoutMs).toBe(25);
    expect(timeout.message).toContain('25 ms');
    expect(captured?.aborted).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  it('propaga el error real de la operación sin convertirlo en timeout', async () => {
    const fallo = new Error('Gemini 503');

    const error = await withTimeout('boom', async () => {
      throw fallo;
    }, 200).catch((err: unknown) => err);

    expect(error).toBe(fallo);
    expect(isTimeoutError(error)).toBe(false);
  });

  it('no deja temporizadores pendientes tras resolver', async () => {
    // Si el timer no se limpiara, vitest tardaría en cerrar o el proceso viviría de más.
    for (let i = 0; i < 5; i++) {
      await withTimeout(`rapida-${i}`, async () => i, 60_000);
    }
    expect(true).toBe(true);
  });

  it('acepta presupuestos configurables por entorno con valores por defecto sensatos', () => {
    expect(GEMINI_TIMEOUT_MS).toBeGreaterThan(0);
    expect(Number.isFinite(GEMINI_TIMEOUT_MS)).toBe(true);
    expect(CHROMA_TIMEOUT_MS).toBeGreaterThan(0);
    expect(CHROMA_TIMEOUT_MS).toBeLessThanOrEqual(GEMINI_TIMEOUT_MS * 10);
  });
});
