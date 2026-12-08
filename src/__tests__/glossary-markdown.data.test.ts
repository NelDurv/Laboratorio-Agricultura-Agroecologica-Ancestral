import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const CANONICAL_PATH = path.join(ROOT, 'library/metadata/glosario-enriquecido-completo.json');
const INDEX_PATH = path.join(ROOT, 'library/metadata/index.json');
const GLOSSARY_DIR = path.join(ROOT, 'library/content/glossary');
const ARCHIVE_PATH = path.join(
  ROOT,
  'docs/knowledge-architecture/archive/glosario-md-2026-12-01.json',
);

const MD_FILES = [
  'glosario-cientifico',
  'glosario-suelos',
  'glosario-micronutrientes',
  'glosario-clima',
  'glosario-riego',
  'glosario-general',
];

interface CanonicalEntry {
  id: string;
  title: string;
  definition: string;
  simple_definition?: string;
  technical_definition?: string;
  key_concepts?: { term: string; id?: string }[];
}

interface MdEntry {
  file: string;
  level: number;
  title: string;
  raw: string;
}

function normalize(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function parseMarkdown(file: string): MdEntry[] {
  const raw = fs.readFileSync(path.join(GLOSSARY_DIR, `${file}.md`), 'utf-8');
  const body = raw.replace(/^---\n[\s\S]*?\n---\n/, '');
  const entries: MdEntry[] = [];
  let current: { level: number; title: string; lines: string[] } | null = null;
  const push = () => {
    if (!current) return;
    entries.push({ file, level: current.level, title: current.title, raw: current.lines.join('\n').trim() });
    current = null;
  };
  for (const line of body.split('\n')) {
    const heading = /^(#{2,3})\s+(.+)$/.exec(line);
    if (heading) {
      push();
      current = { level: heading[1].length, title: heading[2].trim(), lines: [] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  push();
  return entries;
}

const canonical: CanonicalEntry[] = JSON.parse(fs.readFileSync(CANONICAL_PATH, 'utf-8'));
const byTitle = new Map(canonical.map((entry) => [normalize(entry.title), entry]));
const entries = MD_FILES.flatMap(parseMarkdown);

describe('Glosarios Markdown derivados del canónico (F2.5)', () => {
  it('los 6 glosarios Markdown suman 1383 encabezados', () => {
    expect(entries.length).toBe(1383);
  });

  it('no hay términos repetidos entre los 6 glosarios', () => {
    const unique = new Set(entries.map((entry) => normalize(entry.title)));
    expect(unique.size).toBe(entries.length);
  });

  it('cada término del canónico aparece exactamente una vez en los Markdown', () => {
    const inMd = new Set(entries.map((entry) => normalize(entry.title)));
    const missing = canonical.filter((entry) => !inMd.has(normalize(entry.title))).map((entry) => entry.title);
    const extra = entries.filter((entry) => !byTitle.has(normalize(entry.title))).map((entry) => entry.title);
    expect(missing).toEqual([]);
    expect(extra).toEqual([]);
  });

  it('mantiene las 50 entradas ricas con simple, técnica y conceptos del canónico', () => {
    const rich = entries.filter((entry) => entry.raw.includes('**💡 En palabras sencillas:**'));
    expect(rich.length).toBe(50);

    const mismatched: string[] = [];
    for (const entry of rich) {
      const c = byTitle.get(normalize(entry.title));
      if (!c) {
        mismatched.push(`${entry.title}: sin canónico`);
        continue;
      }
      const simple = /\*\*💡 En palabras sencillas:\*\*\s*\n([\s\S]*?)(?=\n\s*\*\*|$)/.exec(entry.raw);
      const tech = /\*\*🔬 Detalle técnico:\*\*\s*\n([\s\S]*?)(?=\n\s*\*\*|$)/.exec(entry.raw);
      const related = /\*\*🔗 Conceptos relacionados:\*\*\s*\n([\s\S]*?)(?=\n\s*---|$)/.exec(entry.raw);

      if (!simple || normalize(simple[1]) !== normalize(c.simple_definition)) {
        mismatched.push(`${entry.title}: definición sencilla`);
      }
      if (!tech || normalize(tech[1]) !== normalize(c.technical_definition || c.definition)) {
        mismatched.push(`${entry.title}: detalle técnico`);
      }
      const mdRelated = (related ? related[1] : '')
        .split('\n')
        .map((line) => normalize(line.replace(/^\s*-\s*/, '')))
        .filter(Boolean);
      const canonicalRelated = (c.key_concepts || []).map((k) => normalize(k.term));
      if (JSON.stringify(mdRelated) !== JSON.stringify(canonicalRelated)) {
        mismatched.push(`${entry.title}: conceptos relacionados`);
      }
    }
    expect(mismatched).toEqual([]);
  });

  it('el índice declara terms_count y source del canónico para los 6 glosarios', () => {
    const index = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf-8'));
    const problems: string[] = [];
    for (const file of MD_FILES) {
      const rel = `library/content/glossary/${file}.md`;
      const item = index.items.find((i: any) => i.path === rel);
      const count = entries.filter((entry) => entry.file === file).length;
      if (!item) {
        problems.push(`${file}: sin ítem en index.json`);
        continue;
      }
      if (String(item.terms_count) !== String(count)) {
        problems.push(`${file}: terms_count ${item.terms_count} != ${count}`);
      }
      if (item.source !== 'library/metadata/glosario-enriquecido-completo.json') {
        problems.push(`${file}: source no apunta al canónico`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('el archivo de rescate conserva las 1562 filas y marca las 179 retiradas', () => {
    expect(fs.existsSync(ARCHIVE_PATH)).toBe(true);
    const archive = JSON.parse(fs.readFileSync(ARCHIVE_PATH, 'utf-8'));

    expect(archive.canonical.rows).toBe(1383);
    expect(archive.source_files).toHaveLength(6);
    expect(archive.entries).toHaveLength(1562);

    const retained = archive.entries.filter((entry: any) => entry.retained === true);
    const retired = archive.entries.filter((entry: any) => entry.retained === false);
    expect(retained).toHaveLength(1383);
    expect(retired).toHaveLength(179);

    const emptyRaw = archive.entries.filter((entry: any) => !String(entry.raw || '').trim());
    expect(emptyRaw).toEqual([]);
    const withoutId = archive.entries.filter((entry: any) => !entry.canonical_id);
    expect(withoutId.map((entry: any) => entry.title)).toEqual([]);
  });
});
