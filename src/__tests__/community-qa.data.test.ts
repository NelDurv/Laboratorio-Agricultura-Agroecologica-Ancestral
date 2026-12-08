import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const QA_PATH = path.join(ROOT, 'library/metadata/comunidad-qa.json');
const NODES_PATH = path.join(ROOT, 'library/metadata/knowledge-nodes.json');

interface Variant {
  id: string;
  answer: string;
  category?: string;
  tags?: string[];
}

interface QaRow {
  id: string;
  title: string;
  category: string;
  content: string;
  tags?: string[];
  canonical_id?: string;
  variants?: Variant[];
}

interface KnowledgeNode {
  id: string;
  type: string;
  title: string;
  content?: string;
  variants?: Variant[];
}

function normalize(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const rows = JSON.parse(fs.readFileSync(QA_PATH, 'utf-8')) as QaRow[];
const nodes = JSON.parse(fs.readFileSync(NODES_PATH, 'utf-8')) as KnowledgeNode[];
const communityNodes = nodes.filter(node => node.type === 'comunidad');

describe('Comunidad Q&A deduplicada (F3)', () => {
  it('tiene 2.468 títulos canónicos', () => {
    // F3: 2.934 filas -> 2.468 títulos normalizados únicos. Si se añaden
    // preguntas curadas, actualizar este dato y ejecutar community:dedupe.
    expect(rows.length).toBe(2468);
  });

  it('no repite IDs', () => {
    const ids = rows.map(row => row.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('no repite títulos normalizados', () => {
    const seen = new Map<string, string>();
    const duplicates: string[] = [];
    for (const row of rows) {
      const key = normalize(row.title);
      if (seen.has(key)) duplicates.push(`${seen.get(key)} / ${row.id}`);
      else seen.set(key, row.id);
    }
    expect(duplicates).toEqual([]);
  });

  it('no repite el par título + respuesta', () => {
    const seen = new Set<string>();
    const duplicates: string[] = [];
    for (const row of rows) {
      const key = `${normalize(row.title)}||${normalize(row.content)}`;
      if (seen.has(key)) duplicates.push(row.id);
      else seen.add(key);
    }
    expect(duplicates).toEqual([]);
  });

  it('las filas con variantes declaran su canónico y no repiten respuestas', () => {
    const problems: string[] = [];
    for (const row of rows) {
      const variants = row.variants ?? [];
      if (variants.length === 0) {
        if (row.canonical_id) problems.push(`${row.id}: sin variantes pero con canonical_id`);
        continue;
      }

      if (row.canonical_id !== row.id) problems.push(`${row.id}: canonical_id no apunta a sí mismo`);
      if (!row.content?.trim()) problems.push(`${row.id}: respuesta canónica vacía`);

      const ids = new Set<string>();
      const answers = new Set<string>([normalize(row.content)]);
      for (const variant of variants) {
        if (!variant.id || ids.has(variant.id)) problems.push(`${row.id}: variante con id vacío o repetido`);
        ids.add(variant.id);
        if (!variant.answer?.trim()) problems.push(`${row.id}: variante ${variant.id} sin respuesta`);
        const answer = normalize(variant.answer);
        if (answers.has(answer)) problems.push(`${row.id}: variante ${variant.id} repite una respuesta`);
        answers.add(answer);
      }
    }
    expect(problems).toEqual([]);
  });

  it('cada fila tiene un nodo de comunidad y las variantes coinciden', () => {
    const nodeById = new Map(communityNodes.map(node => [node.id, node]));
    const problems: string[] = [];

    for (const row of rows) {
      const node = nodeById.get(row.id);
      if (!node) {
        problems.push(`${row.id}: sin nodo de comunidad`);
        continue;
      }

      const rowVariants = (row.variants ?? []).map(variant => variant.id);
      const nodeVariants = (node.variants ?? []).map(variant => variant.id);
      if (rowVariants.join('|') !== nodeVariants.join('|')) {
        problems.push(`${row.id}: variantes distintas entre JSON y nodo`);
      }
    }

    expect(problems).toEqual([]);
  });

  it('el texto indexable del nodo conserva la canónica y cada variante', () => {
    const rowById = new Map(rows.map(row => [row.id, row]));
    const missing: string[] = [];

    for (const node of communityNodes) {
      const row = rowById.get(node.id);
      if (!row) {
        missing.push(`${node.id}: nodo sin fila`);
        continue;
      }

      const text = normalize(node.content);
      if (!text.includes(normalize(row.content))) missing.push(`${node.id}: no contiene la respuesta canónica`);
      for (const variant of row.variants ?? []) {
        if (!text.includes(normalize(variant.answer))) {
          missing.push(`${node.id}: no contiene la variante ${variant.id}`);
        }
      }
    }

    expect(missing).toEqual([]);
  });

  it('no quedan nodos de comunidad retirados', () => {
    const rowIds = new Set(rows.map(row => row.id));
    const orphans = communityNodes.filter(node => !rowIds.has(node.id)).map(node => node.id);
    expect(orphans).toEqual([]);
  });
});
