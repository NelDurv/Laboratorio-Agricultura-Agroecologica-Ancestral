/**
 * Constructor determinista de `library/metadata/index.json`.
 *
 * Dueño del dato:
 *   - `.md` de `library/content`: frontmatter (metadatos) + cuerpo (texto).
 *   - `library/metadata/*.json`: datasets canónicos (glosario, mitos, pilares…).
 *   - `glosario-completo.json`: derivado del glosario enriquecido.
 *
 * El catálogo solo guarda copias derivadas: `fullText`, `contentHash` y los
 * campos de identidad. Nunca se edita a mano.
 */
import { createHash } from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseFrontmatter } from './frontmatter';
import { toPlainText } from './markdown-text';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CONTENT_DIR = 'library/content';
const INDEX_REL = 'library/metadata/index.json';
const GLOSSARY_CANONICAL_REL = 'library/metadata/glosario-enriquecido-completo.json';
const GLOSSARY_EXPORT_REL = 'library/metadata/glosario-completo.json';

export const CATALOG_VERSION = '1.1.0';
export const CATALOG_CANONICAL: Record<string, string> = {
  glosario: GLOSSARY_CANONICAL_REL,
};

export const ALLOWED_TYPES = [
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
] as const;

export type CatalogType = (typeof ALLOWED_TYPES)[number];

export interface CatalogItem {
  id: string;
  type: CatalogType | string;
  title: string;
  path: string;
  contentHash: string;
  updated_at: string;
  version: number | string;
  fullText?: string;
  role?: string;
  [key: string]: unknown;
}

export interface CatalogBuild {
  version: string;
  canonical: Record<string, string>;
  items: CatalogItem[];
  issues: string[];
  stats: {
    total: number;
    byType: Record<string, number>;
    missingId: number;
    missingHash: number;
    missingUpdatedAt: number;
    missingVersion: number;
    duplicateIds: string[];
    duplicateHashes: Array<{ hash: string; ids: string[] }>;
  };
}

/** Campos que no forman parte del contenido hasheable. */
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

/**
 * F1: estos datasets tienen dueño en `library/metadata/*.json`. Si un `.md`
 * viejo los vuelve a copiar en su frontmatter, el catálogo no los propaga.
 */
const DATASET_KEYS = new Set([
  'mitos',
  'mitos_json',
  'pilares',
  'pilares_json',
  'numeros_clave',
  'numeros_clave_json',
]);

const MIN_BODY_CHARS = 80;

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function hashFile(absPath: string): string {
  const raw = fs.readFileSync(absPath, 'utf8').replace(/\r\n/g, '\n');
  return sha256(raw);
}

function normalizeBody(body: string): string {
  return body.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
}

function isHomeView(data: Record<string, unknown>): boolean {
  return data.role === 'home-view' || data.type === 'home-dataset';
}

/** Payload de una vista de portada: el array que vive en su frontmatter. */
function payloadOf(data: Record<string, unknown>): string {
  if (!isHomeView(data)) return '';
  const payload: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (METADATA_KEYS.has(key) || DATASET_KEYS.has(key)) continue;
    payload[key] = value;
  }
  return Object.keys(payload).length > 0 ? JSON.stringify(payload) : '';
}

export function contentHash(data: Record<string, unknown>, body: string): string {
  const normalized = normalizeBody(body);
  const payload = payloadOf(data);
  return sha256(payload ? `${normalized}\n\n${payload}` : normalized);
}

export function readJson(absPath: string): any {
  return JSON.parse(fs.readFileSync(absPath, 'utf8'));
}

function walkMarkdown(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walkMarkdown(abs, out);
    else if (entry.isFile() && entry.name.endsWith('.md')) out.push(abs);
  }
  return out;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function buildFromMarkdown(root: string, absPath: string, issues: string[]): CatalogItem | null {
  const rel = path.relative(root, absPath).replace(/\\/g, '/');
  const raw = fs.readFileSync(absPath, 'utf8');
  const { data, body } = parseFrontmatter(raw);
  const id = asString(data.id).trim();
  const type = asString(data.type).trim();
  const title = asString(data.title).trim();

  if (!id) issues.push(`${rel}: sin id en el frontmatter`);
  if (!type) issues.push(`${rel}: sin type en el frontmatter`);
  else if (!(ALLOWED_TYPES as readonly string[]).includes(type)) {
    issues.push(`${rel}: type no permitido (${type})`);
  }
  if (!title) issues.push(`${rel}: sin title en el frontmatter`);
  if (!id) return null;

  const item: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (DATASET_KEYS.has(key)) continue;
    item[key] = value;
  }

  item.path = rel;

  if (
    (type === 'document' ||
      type === 'manual' ||
      type === 'recipe' ||
      type === 'audio' ||
      type === 'video') &&
    body.trim().length >= MIN_BODY_CHARS
  ) {
    const plain = toPlainText(body);
    if (plain.length >= MIN_BODY_CHARS) item.fullText = plain;
  }

  item.contentHash = contentHash(data, body);

  const updatedAt = asString(data.updated_at).trim() || asString(data.created_at).trim();
  if (!updatedAt) issues.push(`${rel}: sin updated_at ni created_at`);
  item.updated_at = updatedAt || '1970-01-01';

  const rawVersion = data.version ?? 1;
  item.version =
    typeof rawVersion === 'string' && /^\d+$/.test(rawVersion)
      ? Number(rawVersion)
      : (rawVersion as number | string);

  return item as CatalogItem;
}

function validateRelatedResources(items: CatalogItem[], issues: string[]): void {
  const ids = new Set(items.map((item) => item.id));
  const graphNodeIds = new Set(items
    .filter((item) =>
      item.type === 'course' ||
      item.type === 'course-advanced' ||
      item.type === 'document' ||
      (['manual', 'recipe', 'audio', 'video'].includes(item.type) &&
        item.role !== 'home-view' &&
        typeof item.fullText === 'string' &&
        item.fullText.trim().length > 0),
    )
    .map((item) => item.id));
  const bibliotecaNodeTypes = new Set(['document', 'manual', 'recipe', 'audio', 'video']);

  for (const item of items) {
    const references = item.related_resources;
    if (references === undefined) continue;
    if (!Array.isArray(references)) {
      issues.push(`${item.path}: related_resources debe ser una lista de IDs del catálogo`);
      continue;
    }
    if (!bibliotecaNodeTypes.has(item.type)) {
      issues.push(`${item.path}: related_resources solo se admite en recursos indexables de Biblioteca`);
      continue;
    }

    const seen = new Set<string>();
    for (const value of references) {
      if (typeof value !== 'string' || !value.trim()) {
        issues.push(`${item.path}: related_resources contiene un ID vacío o no textual`);
        continue;
      }

      const id = value.trim();
      if (seen.has(id)) {
        issues.push(`${item.path}: related_resources repite el ID "${id}"`);
        continue;
      }
      seen.add(id);

      if (id === item.id) {
        issues.push(`${item.path}: related_resources no puede apuntar al mismo ID "${id}"`);
      } else if (!ids.has(id)) {
        issues.push(`${item.path}: related_resources referencia un ID inexistente "${id}"`);
      } else if (!graphNodeIds.has(id)) {
        issues.push(`${item.path}: related_resources referencia un ID que no tiene nodo en el grafo "${id}"`);
      }
    }
  }
}

/**
 * F5: el export ligero del glosario no tiene frontmatter. Se sintetiza su
 * entrada a partir del canónico para que también tenga id, hash y versión.
 */
function glossaryExportItem(root: string, glossaryItems: CatalogItem[]): CatalogItem | null {
  const exportAbs = path.join(root, GLOSSARY_EXPORT_REL);
  const canonicalAbs = path.join(root, GLOSSARY_CANONICAL_REL);
  if (!fs.existsSync(exportAbs) || !fs.existsSync(canonicalAbs)) return null;

  const canonical = readJson(canonicalAbs);
  const latest = glossaryItems
    .map((item) => asString(item.updated_at))
    .filter(Boolean)
    .sort()
    .at(-1);

  return {
    id: 'glosario-completo',
    type: 'glossary',
    title: 'Glosario Completo',
    path: GLOSSARY_EXPORT_REL,
    tags: ['glosario', 'completo'],
    terms_count: Array.isArray(canonical) ? canonical.length : 0,
    derived: true,
    canonical_path: GLOSSARY_CANONICAL_REL,
    contentHash: hashFile(exportAbs),
    updated_at: latest || '1970-01-01',
    version: 1,
  };
}

export function buildCatalog(root = ROOT): CatalogBuild {
  const issues: string[] = [];
  const contentAbs = path.join(root, CONTENT_DIR);
  const files = walkMarkdown(contentAbs).sort((a, b) =>
    path.relative(root, a).localeCompare(path.relative(root, b), 'en'),
  );

  const items: CatalogItem[] = [];
  for (const file of files) {
    const item = buildFromMarkdown(root, file, issues);
    if (item) items.push(item);
  }

  const glossaryItems = items.filter((item) => asString(item.id).startsWith('glosario-'));
  const glossaryExport = glossaryExportItem(root, glossaryItems);
  if (glossaryExport) items.push(glossaryExport);

  validateRelatedResources(items, issues);

  // Orden estable por ruta, salvo el export del glosario (al final).
  items.sort((a, b) => {
    if (a.id === 'glosario-completo') return 1;
    if (b.id === 'glosario-completo') return -1;
    return a.path.localeCompare(b.path, 'en');
  });

  const byType: Record<string, number> = {};
  for (const item of items) byType[item.type] = (byType[item.type] ?? 0) + 1;

  const idCount = new Map<string, number>();
  const hashIds = new Map<string, string[]>();
  for (const item of items) {
    idCount.set(item.id, (idCount.get(item.id) ?? 0) + 1);
    const ids = hashIds.get(item.contentHash) ?? [];
    ids.push(item.id);
    hashIds.set(item.contentHash, ids);
  }

  const duplicateIds = [...idCount.entries()].filter(([, count]) => count > 1).map(([id]) => id);
  for (const id of duplicateIds) issues.push(`id duplicado: ${id}`);

  const duplicateHashes = [...hashIds.entries()]
    .filter(([, ids]) => ids.length > 1)
    .map(([hash, ids]) => ({ hash, ids }));

  return {
    version: CATALOG_VERSION,
    canonical: { ...CATALOG_CANONICAL },
    items,
    issues,
    stats: {
      total: items.length,
      byType,
      missingId: items.filter((item) => !item.id).length,
      missingHash: items.filter((item) => !item.contentHash).length,
      missingUpdatedAt: items.filter((item) => !item.updated_at).length,
      missingVersion: items.filter((item) => item.version == null).length,
      duplicateIds,
      duplicateHashes,
    },
  };
}

export function indexPath(root = ROOT): string {
  return path.join(root, INDEX_REL);
}

export { ROOT, GLOSSARY_CANONICAL_REL, GLOSSARY_EXPORT_REL, INDEX_REL };
