/**
 * F2.5 — Regenera los glosarios Markdown desde el canónico.
 *
 * El canónico es `library/metadata/glosario-enriquecido-completo.json`.
 * Los `.md` de `library/content/glossary/` son artefactos derivados: este
 * script los reconstruye sin perder las entradas ricas (tags, ruta,
 * definición sencilla, detalle técnico y conceptos relacionados), porque
 * todos esos campos existen ya en el canónico.
 *
 * Modos:
 *   (sin flags)  Valida que la regeneración cubra el canónico y reporta
 *                diferencias con los `.md` actuales. No escribe nada.
 *   --check      Igual que el modo por defecto (explícito).
 *   --write      Regenera los `.md`. Después hay que ejecutar
 *                `npm run catalog:sync` para regenerar el catálogo; este script
 *                ya no escribe `index.json` (F5).
 *   --archive <ruta>
 *                Guarda un archivo de rescate con TODAS las entradas
 *                actuales de los `.md` (incluidas las 129 filas duplicadas
 *                que la regeneración retira) antes de escribir.
 *
 * Uso:
 *   npm run glossary:md:check
 *   npm run glossary:md -- --write --archive docs/knowledge-architecture/archive/glosario-md-2026-12-01.json
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CANONICAL_REL = 'library/metadata/glosario-enriquecido-completo.json';
const CANONICAL = path.join(ROOT, CANONICAL_REL);
const MD_DIR = path.join(ROOT, 'library/content/glossary');

// Prioridad de asignación: lo más específico primero. Un término que hoy
// aparece en varios `.md` se queda en el primero de esta lista.
const FILE_PRIORITY = [
  'glosario-cientifico',
  'glosario-suelos',
  'glosario-micronutrientes',
  'glosario-clima',
  'glosario-riego',
  'glosario-general',
];
const DEFAULT_FILE = 'glosario-general';

type Entry = {
  file: string;
  level: number;
  title: string;
  raw: string;
  mode: 'rich' | 'plain';
  tags: string[] | null;
  route: string | null;
  simple: string | null;
  tech: string | null;
  related: string[] | null;
};

const norm = (s: unknown): string =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const sha256 = (buf: Buffer | string): string => crypto.createHash('sha256').update(buf).digest('hex');

function splitFrontMatter(raw: string): { meta: Record<string, string>; body: string } {
  const m = /^---\n([\s\S]*?)\n---\n\n?([\s\S]*)$/.exec(raw);
  if (!m) throw new Error('Front matter no reconocido');
  const meta: Record<string, string> = {};
  for (const line of m[1].split('\n')) {
    const kv = /^([a-z_]+):\s*(.*)$/.exec(line.trim());
    if (kv) meta[kv[1]] = kv[2].trim().replace(/^"(.*)"$/, '$1');
  }
  return { meta, body: m[2] };
}

function parseEntries(file: string, body: string): Entry[] {
  const lines = body.split('\n');
  const entries: Entry[] = [];
  let cur: { level: number; title: string; lines: string[] } | null = null;
  const push = () => {
    if (!cur) return;
    const raw = cur.lines.join('\n').trim();
    const hasSimple = raw.includes('**💡 En palabras sencillas:**');
    const hasTech = raw.includes('**🔬 Detalle técnico:**');
    const mode: Entry['mode'] = hasSimple || hasTech ? 'rich' : 'plain';
    const tagsLine = /^-\s*\*\*🏷️ Tags:\*\*\s*(.+?)(?:\s*\|\s*\*\*🎓 Ruta:\*\*.*)?$/m.exec(raw);
    const routeLine = /\*\*🎓 Ruta:\*\*\s*(.+)$/m.exec(raw);
    const simple = /\*\*💡 En palabras sencillas:\*\*\s*\n([\s\S]*?)(?=\n\s*\*\*|$)/.exec(raw);
    const tech = /\*\*🔬 Detalle técnico:\*\*\s*\n([\s\S]*?)(?=\n\s*\*\*|$)/.exec(raw);
    const related = /\*\*🔗 Conceptos relacionados:\*\*\s*\n([\s\S]*?)(?=\n\s*---\s*$|$)/.exec(raw);
    entries.push({
      file,
      level: cur.level,
      title: cur.title,
      raw,
      mode,
      tags: tagsLine ? tagsLine[1].split(',').map((t) => t.trim()).filter(Boolean) : null,
      route: routeLine ? routeLine[1].trim() : null,
      simple: simple ? simple[1].trim() : null,
      tech: tech ? tech[1].trim() : null,
      related: related
        ? related[1]
            .split('\n')
            .map((l) => l.replace(/^\s*-\s*/, '').trim())
            .filter(Boolean)
        : null,
    });
    cur = null;
  };
  for (const line of lines) {
    const h = /^(#{2,3})\s+(.+)$/.exec(line);
    if (h) {
      push();
      cur = { level: h[1].length, title: h[2].trim(), lines: [] };
    } else if (cur) {
      cur.lines.push(line);
    }
  }
  push();
  return entries;
}

function readCurrent(): { file: string; meta: Record<string, string>; entries: Entry[]; sha: string }[] {
  return FILE_PRIORITY.map((file) => {
    const abs = path.join(MD_DIR, `${file}.md`);
    const raw = fs.readFileSync(abs, 'utf8');
    const { meta, body } = splitFrontMatter(raw);
    return { file, meta, entries: parseEntries(file, body), sha: sha256(raw) };
  });
}

const canonical: any[] = JSON.parse(fs.readFileSync(CANONICAL, 'utf8'));
const current = readCurrent();

// Guardas: sin los 6 archivos con contenido, la asignación término→archivo se
// degradaría en silencio (todo caería en glosario-general).
const emptyFiles = current.filter((f) => f.entries.length === 0).map((f) => f.file);
if (emptyFiles.length) {
  console.error(`ERROR: sin entradas en ${emptyFiles.join(', ')}. Restaura los .md antes de continuar.`);
  process.exit(1);
}
const currentHeadings = current.reduce((a, f) => a + f.entries.length, 0);
if (currentHeadings < canonical.length) {
  console.error(
    `ERROR: los .md tienen ${currentHeadings} encabezados y el canónico ${canonical.length}. ` +
      'Falta contenido: restaura los .md desde git o desde el archivo de rescate.',
  );
  process.exit(1);
}

// Términos que hoy usan formato rico en cualquier archivo.
const richKeys = new Set<string>();
for (const f of current) {
  for (const e of f.entries) if (e.mode === 'rich') richKeys.add(norm(e.title));
}

// Mapa término -> archivo/orden, respetando la prioridad.
const assignment = new Map<string, { file: string; order: number }>();
for (const f of current) {
  f.entries.forEach((e, i) => {
    const key = norm(e.title);
    if (!assignment.has(key)) assignment.set(key, { file: f.file, order: i });
  });
}

const buckets = new Map<string, { entry: any; order: number }[]>();
for (const file of FILE_PRIORITY) buckets.set(file, []);
const unmapped: any[] = [];
for (const entry of canonical) {
  const key = norm(entry.title);
  const a = assignment.get(key);
  if (!a) {
    unmapped.push(entry);
    buckets.get(DEFAULT_FILE)!.push({ entry, order: Number.MAX_SAFE_INTEGER });
  } else {
    buckets.get(a.file)!.push({ entry, order: a.order });
  }
}

function slugTag(term: string): string {
  return String(term ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúñü\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function renderRich(entry: any): string {
  const tags = (entry.key_concepts || []).map((k: any) => slugTag(k.term)).filter(Boolean);
  const route = entry.route ? `${entry.route.number} - ${entry.route.name}` : null;
  const lines: string[] = [`### ${entry.title}`];
  if (tags.length || route) {
    let meta = '';
    if (tags.length) meta += `- **🏷️ Tags:** ${tags.join(', ')}`;
    if (route) meta += `${meta ? ' | ' : '- '}**🎓 Ruta:** ${route}`;
    lines.push(meta, '');
  }
  lines.push('**💡 En palabras sencillas:**', entry.simple_definition || '', '');
  lines.push('**🔬 Detalle técnico:**', entry.technical_definition || entry.definition || '', '');
  const kc = entry.key_concepts || [];
  if (kc.length) {
    lines.push('**🔗 Conceptos relacionados:**');
    for (const k of kc) lines.push(`- ${k.term}`);
    lines.push('');
  }
  lines.push('---');
  return lines.join('\n');
}

function renderPlain(entry: any): string {
  return `## ${entry.title}\n\n${entry.definition || ''}`;
}

function renderFile(file: string, items: { entry: any; order: number }[], meta: Record<string, string>): string {
  const sorted = [...items].sort((a, b) => a.order - b.order);
  const blocks = sorted.map(({ entry }) => (richKeys.has(norm(entry.title)) ? renderRich(entry) : renderPlain(entry)));
  const count = blocks.length;
  const fm = [
    '---',
    `id: "${meta.id || file}"`,
    'type: "glossary"',
    `title: "Glosario: ${file}"`,
    'category:',
    '  - "glosario"',
    `  - "${file}"`,
    'tags:',
    '  - "glosario"',
    `  - "${file}"`,
    `terms_count: "${count}"`,
    `source: "${CANONICAL_REL}"`,
    `created_at: "${meta.created_at || '2026-07-19'}"`,
    `updated_at: "${meta.updated_at || meta.created_at || '2026-07-19'}"`,
    `version: ${meta.version || 1}`,
    '---',
    '',
    `# Glosario: ${file}`,
    '',
    `**Total de términos:** ${count}`,
    '',
    blocks.join('\n\n'),
    '',
  ];
  return fm.join('\n');
}

const generated = new Map<string, { text: string; count: number }>();
for (const file of FILE_PRIORITY) {
  const cur = current.find((f) => f.file === file)!;
  const text = renderFile(file, buckets.get(file)!, cur.meta);
  generated.set(file, { text, count: buckets.get(file)!.length });
}

const totalGenerated = [...generated.values()].reduce((a, g) => a + g.count, 0);

// ---- Validación de contenido ----
const errors: string[] = [];
const canonicalKeys = new Set(canonical.map((e) => norm(e.title)));
if (totalGenerated !== canonical.length) {
  errors.push(`Filas generadas ${totalGenerated} != canónico ${canonical.length}`);
}
if (canonicalKeys.size !== canonical.length) {
  errors.push(`El canónico tiene términos duplicados: ${canonical.length - canonicalKeys.size}`);
}
const generatedKeys = new Set<string>();
for (const file of FILE_PRIORITY) {
  for (const { entry } of buckets.get(file)!) {
    const key = norm(entry.title);
    if (generatedKeys.has(key)) errors.push(`Término repetido en la salida: ${entry.title}`);
    generatedKeys.add(key);
  }
}
for (const key of canonicalKeys) {
  if (!generatedKeys.has(key)) errors.push(`Falta en la salida: ${key}`);
}

// Las entradas ricas deben conservar exactamente los cuatro campos.
const richEntries = canonical.filter((e) => richKeys.has(norm(e.title)));
for (const entry of richEntries) {
  if (!entry.simple_definition) errors.push(`Rica sin simple_definition: ${entry.title}`);
  if (!entry.technical_definition && !entry.definition) errors.push(`Rica sin detalle técnico: ${entry.title}`);
}
if (richEntries.length !== 50) {
  errors.push(`Se esperaban 50 entradas ricas, hay ${richEntries.length}`);
}

// ---- Diferencias con los .md actuales ----
const occurrences = new Map<string, Entry[]>(); // término normalizado -> filas actuales
for (const f of current) {
  for (const e of f.entries) {
    const key = norm(e.title);
    if (!occurrences.has(key)) occurrences.set(key, []);
    occurrences.get(key)!.push(e);
  }
}

const retired: { file: string; title: string }[] = [];
const kept: Entry[] = [];
for (const [key, rows] of occurrences) {
  const target = assignment.get(key);
  const chosen = rows.find((r) => r.file === target?.file) ?? rows[0];
  for (const r of rows) {
    if (r !== chosen) retired.push({ file: r.file, title: r.title });
  }
  kept.push(chosen);
}

const changed: { file: string; title: string; groupSize: number }[] = [];
for (const file of FILE_PRIORITY) {
  const genEntries = parseEntries(file, splitFrontMatter(generated.get(file)!.text).body);
  const genByKey = new Map(genEntries.map((e) => [norm(e.title), e]));
  for (const e of kept.filter((k) => k.file === file)) {
    const g = genByKey.get(norm(e.title));
    if (!g) continue;
    if (e.raw.replace(/\s+/g, ' ').trim() !== g.raw.replace(/\s+/g, ' ').trim()) {
      changed.push({ file, title: e.title, groupSize: occurrences.get(norm(e.title))!.length });
    }
  }
}
const changedSingle = changed.filter((c) => c.groupSize === 1);

// Las 50 entradas ricas deben conservar definiciones, ruta y conceptos; los
// tags del `.md` actual son un subconjunto de los del canónico y se completan.
const richMismatch: string[] = [];
let tagsGained = 0;
const sameList = (a: string[] | null, b: string[] | null) =>
  JSON.stringify((a || []).map(norm)) === JSON.stringify((b || []).map(norm));
for (const key of richKeys) {
  const cur = kept.find((k) => norm(k.title) === key);
  const file = assignment.get(key)!.file;
  const gen = parseEntries(file, splitFrontMatter(generated.get(file)!.text).body).find(
    (e) => norm(e.title) === key,
  );
  if (!cur || !gen) {
    richMismatch.push(key);
    continue;
  }
  const sameBody =
    norm(cur.simple) === norm(gen.simple) &&
    norm(cur.tech) === norm(gen.tech) &&
    norm(cur.route) === norm(gen.route) &&
    sameList(cur.related, gen.related);
  if (!sameBody) {
    richMismatch.push(cur.title);
    continue;
  }
  const curTags = (cur.tags || []).map(norm);
  const genTags = (gen.tags || []).map(norm);
  const isSubset = curTags.every((t) => genTags.includes(t));
  if (isSubset && genTags.length > curTags.length) tagsGained++;
  else if (!isSubset) richMismatch.push(`${cur.title} (tags)`);
}
if (richMismatch.length) {
  errors.push(`Entradas ricas que no se reproducen igual: ${richMismatch.slice(0, 5).join(', ')}`);
}

// ---- Resumen ----
console.log('Glosarios Markdown → canónico');
console.log(`  canónico: ${canonical.length} términos`);
console.log(`  actual:   ${current.reduce((a, f) => a + f.entries.length, 0)} encabezados en ${current.length} archivos`);
console.log(`  generado: ${totalGenerated} encabezados (${richEntries.length} en formato rico)`);
for (const file of FILE_PRIORITY) {
  const curCount = current.find((f) => f.file === file)!.entries.length;
  const gen = generated.get(file)!;
  console.log(`    ${file}: ${curCount} -> ${gen.count}`);
}
console.log(`  filas retiradas (duplicadas): ${retired.length}`);
console.log(`  entradas conservadas alineadas al canónico: ${changed.length} (de ${kept.length})`);
if (tagsGained) console.log(`  entradas ricas con tags completados desde el canónico: ${tagsGained}`);
if (changedSingle.length) {
  console.log(`  AVISO: ${changedSingle.length} entradas únicas cambian de texto (posible divergencia):`);
  for (const c of changedSingle.slice(0, 12)) console.log(`    - [${c.file}] ${c.title}`);
}
if (unmapped.length) console.log(`  términos nuevos sin archivo previo: ${unmapped.length} (van a ${DEFAULT_FILE})`);

if (errors.length) {
  console.error('\nERRORES:');
  for (const e of errors) console.error(`  - ${e}`);
} else {
  console.log('\nValidación: OK (sin pérdida de las entradas ricas).');
}

// ---- Acciones ----
const args = process.argv.slice(2);
const write = args.includes('--write');
const archiveIdx = args.indexOf('--archive');
const archivePath = archiveIdx !== -1 ? args[archiveIdx + 1] : null;
const outIdx = args.indexOf('--out');
const outDir = outIdx !== -1 ? args[outIdx + 1] : null;

if (archivePath && occurrences.size) {
  const abs = path.resolve(ROOT, archivePath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const archive = {
    generated_at: new Date().toISOString(),
    reason:
      'Rescate previo a F2.5. Contiene todas las entradas de library/content/glossary/*.md. ' +
      'Las filas con retained=false son variantes duplicadas retiradas por la regeneración; ' +
      'se conservan aquí para revisión y posible recarga.',
    canonical: { path: CANONICAL_REL, sha256: sha256(fs.readFileSync(CANONICAL)), rows: canonical.length },
    source_files: current.map((f) => ({ path: `library/content/glossary/${f.file}.md`, sha256: f.sha, headings: f.entries.length })),
    entries: current.flatMap((f) =>
      f.entries.map((e) => ({
        file: `library/content/glossary/${f.file}.md`,
        level: e.level,
        title: e.title,
        canonical_id: canonical.find((c) => norm(c.title) === norm(e.title))?.id ?? null,
        in_canonical: canonicalKeys.has(norm(e.title)),
        retained: kept.includes(e),
        mode: e.mode,
        tags: e.tags,
        route: e.route,
        simple: e.simple,
        tech: e.tech,
        related: e.related,
        raw: e.raw,
      })),
    ),
  };
  fs.writeFileSync(abs, JSON.stringify(archive, null, 2) + '\n', 'utf8');
  console.log(`\nArchivo de rescate: ${path.relative(ROOT, abs)} (${archive.entries.length} entradas)`);
}

if (outDir) {
  const abs = path.resolve(ROOT, outDir);
  fs.mkdirSync(abs, { recursive: true });
  for (const file of FILE_PRIORITY) {
    fs.writeFileSync(path.join(abs, `${file}.md`), generated.get(file)!.text, 'utf8');
  }
  console.log(`\nSalida de revisión: ${path.relative(ROOT, abs)}/ (${totalGenerated} entradas)`);
}

if (write) {
  if (errors.length) {
    console.error('\nSe aborta la escritura por errores de validación.');
    process.exit(1);
  }
  for (const file of FILE_PRIORITY) {
    fs.writeFileSync(path.join(MD_DIR, `${file}.md`), generated.get(file)!.text, 'utf8');
  }
  console.log('\nEscrito: 6 glosarios Markdown. Ejecuta `npm run catalog:sync` para regenerar index.json.');
} else {
  console.log('\nModo validación: no se escribió nada. Usa --write para regenerar.');
}

if (errors.length) process.exit(1);
