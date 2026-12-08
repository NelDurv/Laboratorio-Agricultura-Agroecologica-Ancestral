import { describe, it, expect } from 'vitest';
import { createHash } from 'crypto';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const INDEX_PATH = path.join(ROOT, 'library/metadata/index.json');
const GLOSSARY_CANONICAL = path.join(ROOT, 'library/metadata/glosario-enriquecido-completo.json');

const ALLOWED_TYPES = new Set([
  'course',
  'course-advanced',
  'document',
  'glossary',
  'recipe',
  'manual',
  'research',
  'audio',
  'video',
  'home-dataset',
]);

/**
 * Claves de frontmatter que no forman parte del cuerpo hasheable (F5).
 * Debe coincidir con `METADATA_KEYS` de `scripts/lib/catalog.ts`.
 */
const METADATA_KEYS = new Set([
  'id',
  'type',
  'title',
  'category',
  'tags',
  'source',
  'sources',
  'created_at',
  'updated_at',
  'version',
  'role',
  'author',
  'date',
  'description',
  'difficulty',
  'downloads',
  'level',
  'modules_count',
  'number',
  'objective',
  'questions_count',
  'practical_tests_count',
  'related_courses',
  'related_resources',
  'terms_count',
  'derived',
  'canonical_path',
]);

/** Datasets con dueño en `library/metadata/*.json`; el catálogo no los copia. */
const DATASET_KEYS = new Set([
  'mitos',
  'mitos_json',
  'pilares',
  'pilares_json',
  'numeros_clave',
  'numeros_clave_json',
]);

interface IndexItem {
  id?: string | null;
  type?: string;
  title?: string;
  path?: string;
  fullText?: string;
  contentHash?: string;
  updated_at?: string;
  version?: number | string;
  role?: string;
  terms_count?: number | string;
  derived?: boolean;
  canonical_path?: string;
}

interface Frontmatter {
  data: Record<string, unknown>;
  body: string;
}

function parseScalar(value: string): unknown {
  const v = value.trim();
  if (v.startsWith('[') || v.startsWith('{')) {
    try {
      return JSON.parse(v);
    } catch {
      return v;
    }
  }
  if (v.startsWith('"') && v.endsWith('"')) {
    try {
      return JSON.parse(v);
    } catch {
      return v.slice(1, -1);
    }
  }
  if (v.startsWith("'") && v.endsWith("'")) return v.slice(1, -1);
  return v;
}

/** Lector mínimo del frontmatter; no pretende ser un parser YAML completo. */
function parseFrontmatter(raw: string): Frontmatter | null {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(raw.replace(/^\uFEFF/, ''));
  if (!match) return null;

  const data: Record<string, unknown> = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || /^\s*-/.test(line)) continue;
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!kv) continue;
    const value = kv[2].trim();
    if (value === '') continue;
    data[kv[1]] = parseScalar(value);
  }

  return { data, body: raw.replace(/^\uFEFF/, '').slice(match[0].length) };
}

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/** Reconstruye el hash del cuerpo sin frontmatter, igual que `catalog.ts`. */
function bodyHash(item: IndexItem, fm: Frontmatter): string {
  const normalized = fm.body.replace(/\uFEFF/g, '').replace(/\r\n/g, '\n').trim();
  const isHomeView = fm.data.role === 'home-view' || fm.data.type === 'home-dataset';

  if (!isHomeView) return sha256(normalized);

  const payload: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fm.data)) {
    if (METADATA_KEYS.has(key) || DATASET_KEYS.has(key)) continue;
    payload[key] = value;
  }
  const extra = Object.keys(payload).length > 0 ? JSON.stringify(payload) : '';
  return sha256(extra ? `${normalized}\n\n${extra}` : normalized);
}

describe('Catalog contract (index.json)', () => {
  const index = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf-8'));
  const items: IndexItem[] = index.items || [];

  it('el indice declara items', () => {
    expect(Array.isArray(items)).toBe(true);
    expect(items.length).toBeGreaterThan(0);
  });

  it('todos los items tienen title no vacio', () => {
    const empty = items.filter(i => !i.title || String(i.title).trim() === '');
    expect(empty).toEqual([]);
  });

  it('todos los items tienen un type conocido', () => {
    const unknown = items
      .filter(i => !i.type || !ALLOWED_TYPES.has(i.type))
      .map(i => `${i.id ?? '(sin id)'}: ${i.type ?? '(sin type)'}`);
    expect(unknown).toEqual([]);
  });

  it('todas las rutas declaradas existen en disco', () => {
    const missing = items
      .filter(i => i.path)
      .filter(i => !fs.existsSync(path.join(ROOT, i.path as string)))
      .map(i => `${i.id ?? '(sin id)'} -> ${i.path}`);
    expect(missing).toEqual([]);
  });

  it('los ids no nulos son unicos', () => {
    const seen = new Map<string, number>();
    for (const item of items) {
      if (!item.id) continue;
      seen.set(item.id, (seen.get(item.id) ?? 0) + 1);
    }
    const duplicated = [...seen.entries()].filter(([, count]) => count > 1);
    expect(duplicated).toEqual([]);
  });

  it('todo item de contenido apunta a un archivo .md o .json', () => {
    const bad = items
      .filter(i => i.path && i.type !== 'home-dataset')
      .filter(i => !/\.(md|json)$/i.test(i.path as string))
      .map(i => `${i.id ?? '(sin id)'} -> ${i.path}`);
    expect(bad).toEqual([]);
  });

  it('documentos, manuales y medios con cuerpo tienen fullText', () => {
    // El cuerpo vive en el .md; `fullText` es la copia derivada que consume el
    // RAG. Si falta, Terra solo ve título y descripción (bug de 10 documentos).
    const withoutFullText = items
      .filter(i => ['document', 'manual', 'audio', 'video'].includes(i.type) && i.path && /\.md$/i.test(i.path))
      .filter(i => {
        const raw = fs.readFileSync(path.join(ROOT, i.path as string), 'utf-8');
        const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').trim();
        const hasBody = body.length >= 80;
        const hasFullText = typeof i.fullText === 'string' && i.fullText.trim().length >= 80;
        return hasBody && !hasFullText;
      })
      .map(i => `${i.id ?? '(sin id)'} -> ${i.path}`);
    expect(withoutFullText).toEqual([]);
  });

  // ---- F5: identidad y hash ----

  it('F5: todos los items tienen id no vacio (0 sin id)', () => {
    const missing = items.filter(i => !i.id || !String(i.id).trim()).map(i => i.path ?? '(sin path)');
    expect(missing).toEqual([]);
  });

  it('F5: todos los items declaran contentHash SHA-256', () => {
    const bad = items
      .filter(i => !/^[0-9a-f]{64}$/.test(String(i.contentHash ?? '')))
      .map(i => `${i.id ?? i.path}: ${i.contentHash ?? '(sin hash)'}`);
    expect(bad).toEqual([]);
  });

  it('F5: no hay dos items con el mismo contentHash', () => {
    const byHash = new Map<string, string[]>();
    for (const item of items) {
      const hash = String(item.contentHash ?? '');
      byHash.set(hash, [...(byHash.get(hash) ?? []), String(item.id ?? item.path)]);
    }
    const duplicated = [...byHash.entries()]
      .filter(([, ids]) => ids.length > 1)
      .map(([hash, ids]) => `${hash.slice(0, 12)}…: ${ids.join(', ')}`);
    expect(duplicated).toEqual([]);
  });

  it('F5: todos los items tienen updated_at ISO y version entera', () => {
    const badDates = items
      .filter(i => !/^\d{4}-\d{2}-\d{2}$/.test(String(i.updated_at ?? '')))
      .map(i => `${i.id ?? i.path}: ${i.updated_at ?? '(sin fecha)'}`);
    const badVersions = items
      .filter(i => !Number.isInteger(Number(i.version)) || Number(i.version) < 1)
      .map(i => `${i.id ?? i.path}: ${i.version ?? '(sin version)'}`);
    expect(badDates).toEqual([]);
    expect(badVersions).toEqual([]);
  });

  it('F5: el id, type y title del catalogo coinciden con el frontmatter', () => {
    const mismatched: string[] = [];

    for (const item of items) {
      if (!item.path || !/\.md$/i.test(item.path)) continue;
      const raw = fs.readFileSync(path.join(ROOT, item.path), 'utf-8');
      const fm = parseFrontmatter(raw);
      if (!fm) {
        mismatched.push(`${item.id}: sin frontmatter`);
        continue;
      }
      const checks: Array<[string, unknown, unknown]> = [
        ['id', item.id, fm.data.id],
        ['type', item.type, fm.data.type],
        ['title', item.title, fm.data.title],
        ['updated_at', item.updated_at, fm.data.updated_at],
        ['version', Number(item.version), Number(fm.data.version)],
      ];
      for (const [field, catalogValue, frontmatterValue] of checks) {
        if (catalogValue === undefined) continue;
        if (String(catalogValue) !== String(frontmatterValue)) {
          mismatched.push(`${item.id}.${field}: ${catalogValue} != ${frontmatterValue}`);
        }
      }
    }

    expect(mismatched).toEqual([]);
  });

  it('F5: el contentHash coincide con el cuerpo actual del .md', () => {
    const stale: string[] = [];

    for (const item of items) {
      if (!item.path || !/\.md$/i.test(item.path) || !item.contentHash) continue;
      const raw = fs.readFileSync(path.join(ROOT, item.path), 'utf-8');
      const fm = parseFrontmatter(raw);
      if (!fm) continue;
      const expected = bodyHash(item, fm);
      if (expected !== item.contentHash) {
        stale.push(`${item.id}: ${item.contentHash.slice(0, 12)}… != ${expected.slice(0, 12)}…`);
      }
    }

    expect(stale).toEqual([]);
  });

  it('F5: las vistas de portada se marcan con role home-view', () => {
    const homeIds = [
      'home-recetas',
      'casos-exito',
      'home-glosario',
      'home-biblioteca',
      'community-posts',
      'instituciones-estudiantes',
      'subtemas-biblioteca',
    ];
    const notMarked = homeIds
      .map(id => items.find(item => item.id === id))
      .filter(item => !item || item.role !== 'home-view')
      .map(item => item?.id ?? '(no encontrado)');
    expect(notMarked).toEqual([]);
  });

  it('F5: glosario-completo conserva su integridad derivada', () => {
    const derived = items.find(item => item.id === 'glosario-completo');
    expect(derived).toBeDefined();
    expect(derived?.derived).toBe(true);
    expect(derived?.path).toBe('library/metadata/glosario-completo.json');
    expect(derived?.canonical_path).toBe('library/metadata/glosario-enriquecido-completo.json');

    const canonical = JSON.parse(fs.readFileSync(GLOSSARY_CANONICAL, 'utf-8'));
    expect(Number(derived?.terms_count)).toBe(canonical.length);
    expect(fs.existsSync(path.join(ROOT, 'library/metadata/glosario-completo.json'))).toBe(true);
  });
});
