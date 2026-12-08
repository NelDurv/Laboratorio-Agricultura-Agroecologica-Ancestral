import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CANONICAL = path.join(ROOT, 'library/metadata/glosario-enriquecido-completo.json');
const LEGACY = path.join(ROOT, 'library/metadata/glosario-completo.json');

const entries = JSON.parse(fs.readFileSync(CANONICAL, 'utf-8'));
if (!Array.isArray(entries)) {
  throw new Error('El glosario canonico debe ser un array');
}

const legacy = entries.map((entry: any) => ({
  termino: entry.title,
  definicion: entry.definition,
}));

fs.writeFileSync(LEGACY, JSON.stringify(legacy, null, 2) + '\n', 'utf-8');
console.log(`[glossary:export] ${legacy.length} filas -> ${path.relative(ROOT, LEGACY)}`);
