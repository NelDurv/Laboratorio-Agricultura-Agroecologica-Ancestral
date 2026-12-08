import { describe, it, expect } from 'vitest';
import { planResume, type ReindexProgress } from '../../server/rag/reindex-progress';

const progress = (overrides: Partial<ReindexProgress> = {}): ReindexProgress => ({
  totalChunks: 100,
  processed: 40,
  batchIndex: 1,
  startedAt: '2026-11-17T10:00:00.000Z',
  ...overrides,
});

describe('planResume', () => {
  it('sin progreso previo empieza de cero', () => {
    expect(planResume(100, null)).toEqual({ resume: false, startAt: 0, reason: 'no-progress' });
  });

  it('reanuda desde el chunk procesado cuando el corpus no cambió', () => {
    expect(planResume(100, progress())).toEqual({ resume: true, startAt: 40, reason: 'ok' });
  });

  it('reinicia si cambió el tamaño del corpus', () => {
    expect(planResume(120, progress())).toEqual({ resume: false, startAt: 0, reason: 'corpus-changed' });
  });

  it('reinicia si processed está fuera de rango', () => {
    expect(planResume(100, progress({ processed: 0 }))).toEqual({ resume: false, startAt: 0, reason: 'out-of-range' });
    expect(planResume(100, progress({ processed: 101 }))).toEqual({ resume: false, startAt: 0, reason: 'out-of-range' });
    expect(planResume(100, progress({ processed: -5 }))).toEqual({ resume: false, startAt: 0, reason: 'out-of-range' });
  });

  it('reinicia si el progreso no tiene enteros', () => {
    expect(planResume(100, progress({ processed: 12.5 }))).toEqual({ resume: false, startAt: 0, reason: 'invalid-progress' });
    expect(planResume(100, progress({ totalChunks: Number.NaN }))).toEqual({ resume: false, startAt: 0, reason: 'invalid-progress' });
  });

  it('considera completo el corpus cuando processed === totalChunks', () => {
    expect(planResume(100, progress({ processed: 100 }))).toEqual({ resume: true, startAt: 100, reason: 'ok' });
  });

  it('rechaza un totalChunks inválido', () => {
    expect(() => planResume(-1, null)).toThrow(/totalChunks/);
    expect(() => planResume(1.5, null)).toThrow(/totalChunks/);
  });
});
