import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const LEGACY_PATH = path.join(ROOT, 'library/metadata/glosario-completo.json');
const ENRICHED_PATH = path.join(ROOT, 'library/metadata/glosario-enriquecido-completo.json');

interface LegacyEntry {
  termino: string;
  definicion: string;
}

interface EnrichedEntry {
  id: string;
  title: string;
  definition: string;
  simple_definition?: string;
  technical_definition?: string;
  key_concepts?: string[];
  difficulty?: string;
  route?: unknown;
}

function normalize(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

describe('Glossary identity', () => {
  const enriched: EnrichedEntry[] = JSON.parse(fs.readFileSync(ENRICHED_PATH, 'utf-8'));

  it('el glosario enriquecido es la fuente canonica y tiene 1383 terminos', () => {
    expect(Array.isArray(enriched)).toBe(true);
    expect(enriched.length).toBe(1383);
  });

  it('el glosario enriquecido tiene 1383 titulos normalizados unicos', () => {
    const unique = new Set(enriched.map(e => normalize(e.title)));
    expect(unique.size).toBe(1383);
  });

  it('no quedan filas duplicadas por titulo normalizado (F2)', () => {
    const unique = new Set(enriched.map(e => normalize(e.title)));
    expect(unique.size).toBe(enriched.length);
  });

  it('ninguna entrada enriquecida tiene titulo o definicion vacios', () => {
    const empty = enriched
      .filter(e => !normalize(e.title) || !normalize(e.definition))
      .map(e => e.id);
    expect(empty).toEqual([]);
  });

  it('cada entrada enriquecida conserva el esquema de divulgacion progresiva', () => {
    const incomplete = enriched
      .filter(e => !normalize(e.simple_definition) || !normalize(e.technical_definition))
      .map(e => e.id);
    expect(incomplete).toEqual([]);
  });

  it('el glosario legacy es un export exacto del canonico (F2)', () => {
    if (!fs.existsSync(LEGACY_PATH)) {
      // El export derivado es opcional: si no existe, no hay nada que validar.
      return;
    }
    const legacy: LegacyEntry[] = JSON.parse(fs.readFileSync(LEGACY_PATH, 'utf-8'));
    const expected = enriched.map((entry) => ({
      termino: entry.title,
      definicion: entry.definition,
    }));

    // F2 invierte el sentido del test: el legacy ya no es una fuente que deba
    // estar contenida en el canonico, sino un espejo generado desde el.
    expect(legacy).toEqual(expected);
  });
});
