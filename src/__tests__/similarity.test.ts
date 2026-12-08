import { describe, it, expect } from 'vitest';
import { cosineSimilarity } from '../../server/rag/similarity';

describe('cosineSimilarity', () => {
  it('devuelve 1 para vectores idénticos', () => {
    expect(cosineSimilarity([1, 2, 3], [1, 2, 3])).toBeCloseTo(1, 10);
  });

  it('devuelve 0 para vectores ortogonales', () => {
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0, 10);
  });

  it('devuelve -1 para vectores opuestos', () => {
    expect(cosineSimilarity([1, 2], [-1, -2])).toBeCloseTo(-1, 10);
  });

  it('lanza si las dimensiones no coinciden (N-35)', () => {
    expect(() => cosineSimilarity([1, 2, 3], [1, 2])).toThrow(/Dimensión de embedding incompatible/);
    expect(() => cosineSimilarity(new Array(768).fill(0.1), new Array(384).fill(0.1))).toThrow(/768 vs 384/);
  });

  it('lanza con vectores vacíos', () => {
    expect(() => cosineSimilarity([], [])).toThrow(/vacíos/);
  });

  it('devuelve 0 en lugar de NaN si un vector es nulo', () => {
    expect(cosineSimilarity([0, 0], [1, 2])).toBe(0);
    expect(Number.isNaN(cosineSimilarity([0, 0], [1, 2]))).toBe(false);
  });
});
