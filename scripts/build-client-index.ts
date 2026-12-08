/**
 * F7 — Índice slim del cliente.
 *
 * `library/metadata/comunidad-qa.json` tiene 2 468 filas y ~1,3 MB: entrar
 * entero en el bundle superaría el gate F7.4 (+200 KB gzip sobre el baseline
 * de 205,25 kB). Este script genera `library/metadata/client-index.json` solo
 * con los campos que consume `normalizeComunidad`
 * (`src/core/search/unifiedIndex.ts`), recortando `content` a
 * `CONTENT_LIMIT` caracteres.
 *
 * `description`, `fullText` y `keywords` se derivan en tiempo de ejecución a
 * partir de `title` + `content`; no se guardan para no pagarlos dos veces en
 * el bundle. `tags` sí se conserva: aporta vocabulario temático que no está
 * ni en el título ni en los primeros caracteres de la respuesta.
 *
 * Uso:
 *   npm run client:index             # escribe si hay cambios
 *   npm run client:index:check       # falla si el índice está desfasado
 *
 * El índice no se edita a mano. La fuente canónica sigue siendo
 * `comunidad-qa.json`; si llegan preguntas nuevas hay que regenerarlo.
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const ROOT = path.resolve(import.meta.dirname, '..');
const SOURCE = path.join(ROOT, 'library/metadata/comunidad-qa.json');
const TARGET = path.join(ROOT, 'library/metadata/client-index.json');

/**
 * Máximo de caracteres de `content` por fila.
 *
 * Medido antes de fijarlo (gzip nivel 9, 2 468 filas): sin `content` 69 kB,
 * con 100 caracteres 158 kB y con 174 kB a 120. El gate F7.4 admite 200 kB
 * de crecimiento, así que 100 deja ~46 kB de margen y un recorte de ~40 % del
 * texto de la respuesta, suficiente para la vista previa y para el scoring.
 */
const CONTENT_LIMIT = 100;

interface SourceRow {
  id?: unknown;
  title?: unknown;
  content?: unknown;
  category?: unknown;
  tags?: unknown;
}

interface SlimRow {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
}

function relative(target: string): string {
  return path.relative(ROOT, target).replace(/\\/g, '/');
}

function loadSource(): SourceRow[] {
  const raw = JSON.parse(fs.readFileSync(SOURCE, 'utf8'));
  const rows: SourceRow[] = Array.isArray(raw)
    ? raw
    : ((raw?.community_qa ?? raw?.qa ?? Object.values(raw ?? {})[0]) as SourceRow[]);

  if (!Array.isArray(rows)) {
    throw new Error(`formato inesperado en ${relative(SOURCE)}`);
  }
  return rows;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function slimRow(row: SourceRow): SlimRow {
  const tags = Array.isArray(row.tags)
    ? row.tags.filter((tag): tag is string => typeof tag === 'string' && tag.trim() !== '')
    : [];

  return {
    id: text(row.id),
    title: text(row.title),
    content: text(row.content).slice(0, CONTENT_LIMIT),
    category: text(row.category),
    tags,
  };
}

function validate(rows: SlimRow[]): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();

  rows.forEach((row, index) => {
    const label = row.id || `fila ${index}`;
    if (!row.id) issues.push(`fila ${index}: sin id`);
    else if (seen.has(row.id)) issues.push(`id duplicado: ${row.id}`);
    else seen.add(row.id);

    if (!row.title) issues.push(`${label}: sin title`);
    if (!row.category) issues.push(`${label}: sin category`);
    if (row.content.length > CONTENT_LIMIT) {
      issues.push(`${label}: content de ${row.content.length} supera ${CONTENT_LIMIT}`);
    }
  });

  return issues;
}

function main() {
  const rows = loadSource().map(slimRow);
  const issues = validate(rows);

  if (issues.length > 0) {
    console.error(`[client:index] ${issues.length} problemas de contrato:`);
    for (const issue of issues.slice(0, 20)) console.error(`  - ${issue}`);
    process.exitCode = 1;
    return;
  }

  const output = {
    generated_at: new Date().toISOString(),
    source: relative(SOURCE),
    content_limit: CONTENT_LIMIT,
    count: rows.length,
    rows,
  };

  const next = `${JSON.stringify(output, null, 2)}\n`;
  const existing = fs.existsSync(TARGET) ? safeParse(fs.readFileSync(TARGET, 'utf8')) : null;
  const inSync =
    existing !== null &&
    JSON.stringify(existing.rows ?? null) === JSON.stringify(rows) &&
    existing.content_limit === output.content_limit &&
    existing.source === output.source;

  const gzip = zlib.gzipSync(next, { level: 9 }).length;
  const stats = `${next.length} B raw | ${(gzip / 1024).toFixed(1)} kB gzip | ${rows.length} filas`;
  console.log(`[client:index] ${relative(TARGET)} — ${stats}`);

  if (inSync) {
    console.log('[client:index] índice al día (sin cambios)');
    return;
  }

  if (process.argv.includes('--check')) {
    console.error('[client:index] el índice está desfasado; ejecuta `npm run client:index`');
    process.exitCode = 1;
    return;
  }

  if (process.argv.includes('--dry-run')) {
    console.log('[client:index] dry-run: no se escribió nada');
    return;
  }

  fs.writeFileSync(TARGET, next, 'utf8');
  console.log(`[client:index] escrito ${relative(TARGET)}`);
}

function safeParse(value: string): Record<string, unknown> | null {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

main();
