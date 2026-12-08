import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { FAMILY_BY_TYPE, EXPECTED_TYPES, isCompatibleRelevantId } from '../../shared/golden-mapping';

const ROOT = process.cwd();
const GOLDEN_PATH = path.join(ROOT, 'rag_data/golden-dataset.json');

interface GoldenEntry {
  id: string;
  query: string;
  expected_type: string;
  expected_tags?: string[];
  relevant_ids: string[];
  keywords: string[];
}

const golden: GoldenEntry[] = JSON.parse(fs.readFileSync(GOLDEN_PATH, 'utf-8'));

describe('Golden Dataset - integridad (esquema ragas)', () => {
  it('tiene exactamente 100 queries', () => {
    expect(golden).toHaveLength(100);
  });

  it('los ids son únicos y siguen el formato gold-NNN', () => {
    const ids = golden.map(g => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    const malformed = ids.filter(id => !/^gold-\d{3}$/.test(id));
    expect(malformed).toEqual([]);
  });

  it('no hay queries duplicadas', () => {
    const unique = new Set(golden.map(g => g.query.trim().toLowerCase()));
    expect(unique.size).toBe(golden.length);
  });

  it('cada entrada tiene query, expected_type, keywords y relevant_ids', () => {
    const invalid = golden.filter(g =>
      !g.query?.trim() ||
      !g.expected_type?.trim() ||
      !Array.isArray(g.keywords) || g.keywords.length < 3 ||
      !Array.isArray(g.relevant_ids) || g.relevant_ids.length === 0
    ).map(g => g.id);
    expect(invalid).toEqual([]);
  });

  it('expected_type pertenece al vocabulario de sourceType del índice', () => {
    const typo = golden.filter(g => !(g.expected_type in FAMILY_BY_TYPE)).map(g => `${g.id}: ${g.expected_type}`);
    expect(typo).toEqual([]);
  });

  it('cada tipo esperado tiene al menos una entrada', () => {
    const counts = new Map<string, number>();
    for (const g of golden) counts.set(g.expected_type, (counts.get(g.expected_type) ?? 0) + 1);
    const missing = EXPECTED_TYPES.filter(t => !counts.has(t));
    expect(missing).toEqual([]);
  });

  it('cada entrada tiene al menos un relevant_id de una familia compatible con su tipo', () => {
    const mismatched: string[] = [];
    for (const g of golden) {
      if (!g.relevant_ids.some(id => isCompatibleRelevantId(id, g.expected_type))) {
        mismatched.push(`${g.id} (${g.expected_type}) -> ${g.relevant_ids.join(', ')}`);
      }
    }
    expect(mismatched).toEqual([]);
  });

  it('las keywords no están duplicadas dentro de una entrada', () => {
    const duplicated: string[] = [];
    for (const g of golden) {
      const normalized = g.keywords.map(k => k.trim().toLowerCase());
      if (new Set(normalized).size !== normalized.length) duplicated.push(g.id);
    }
    expect(duplicated).toEqual([]);
  });

  it('el índice de vectores existe y no está vacío', () => {
    // Solo se comprueba el tamaño: parsear 90+ MB en cada test tarda minutos.
    const vectorsPath = path.join(ROOT, 'rag_data/vectors.json');
    const stat = fs.statSync(vectorsPath);
    expect(stat.size).toBeGreaterThan(1024);
  });
});
