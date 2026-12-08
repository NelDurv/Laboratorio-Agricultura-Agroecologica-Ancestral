// Build knowledge graph from source data (mimicking graph.ts + unifiedIndex.ts)
const path = require('path');
const fs = require('fs');

// Load data directly from source files
const base = __dirname;
const dataDir = path.join(base, 'src', 'data');

// GLOSARIO assembly (simplified: build from the TS source)
const glosarioCientifico = requireGlosarioFile(path.join(dataDir, 'glosario', 'glosario-cientifico.ts'));

function requireGlosarioFile(filePath) {
  // Can't require .ts directly, so just read and evaluate
  const content = fs.readFileSync(filePath, 'utf-8');
  // Extract the array content between brackets
  const match = content.match(/GLOSARIO_CIENTIFICO:\s*GlosarioItem\[\]\s*=\s*\[([\s\S]*?)\];/);
  if (!match) return [];
  const arrayStr = match[1];
  // Simple parser for { termino: '...', definicion: '...' }
  const items = [];
  const regex = /\{\s*termino:\s*'([^']*)'\s*,\s*definicion:\s*'([^']*)'\s*\}/g;
  let m;
  while ((m = regex.exec(arrayStr)) !== null) {
    items.push({ termino: m[1], definicion: m[2] });
  }
  return items;
}

// --- Search logic from graph.ts ---
const STOP_WORDS = new Set([
  'que', 'del', 'las', 'los', 'con', 'para', 'como', 'una', 'más',
  'este', 'esta', 'entre', 'sobre', 'tiene', 'hasta', 'todo', 'pero',
  'muy', 'cómo', 'qué', 'por', 'puede', 'debe', 'hace', 'hacer',
  'cuál', 'eres', 'sabes', 'dime', 'quiero', 'necesito', 'ayuda',
  'hola', 'gracias', 'bueno', 'buena', 'son', 'sus', 'han', 'era',
]);

function tokenize(text) {
  return text.toLowerCase()
    .replace(/[^a-záéíóúñüA-ZÁÉÍÓÚÑÜ0-9\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOP_WORDS.has(w));
}

function fuzzyMatch(token, field) {
  if (field.includes(token)) return true;
  if (token.includes(field)) return true;
  if (token.length >= 4 && field.length >= 4) {
    const minLen = Math.min(token.length, field.length);
    const maxPrefix = Math.min(minLen, Math.max(token.length, field.length) - 2);
    if (maxPrefix >= 4 && token.slice(0, maxPrefix) === field.slice(0, maxPrefix)) return true;
    const tokenBigrams = new Set();
    for (let i = 0; i < token.length - 1; i++) tokenBigrams.add(token.slice(i, i + 2));
    let overlap = 0;
    for (let i = 0; i < field.length - 1; i++) {
      if (tokenBigrams.has(field.slice(i, i + 2))) overlap++;
    }
    const maxBigrams = Math.max(token.length - 1, field.length - 1);
    if (maxBigrams > 0 && overlap / maxBigrams > 0.55) return true;
  }
  return false;
}

function scoreEntry(entry, tokens) {
  let score = 0;
  const term = entry.termino.toLowerCase();
  const def = entry.definicion.toLowerCase();

  for (const token of tokens) {
    if (fuzzyMatch(token, term)) score += 10;
    if (fuzzyMatch(token, def)) score += 3;
  }

  return score;
}

// Test: query
const query = 'cuantas hormonas puede tener una planta';
const tokens = tokenize(query);
console.log('Query:', query);
console.log('Tokens:', tokens);
console.log('');

// Show Hormonas entries specifically
const entries = glosarioCientifico;
console.log(`Found ${entries.length} scientific glossary entries`);
console.log('');

const hormonasEntries = entries.filter(e => e.termino.toLowerCase().includes('hormon'));
console.log(`Entries with 'hormon': ${hormonasEntries.length}`);
for (const e of hormonasEntries) {
  const s = scoreEntry(e, tokens);
  const defPreview = e.definicion.slice(0, 150).replace(/\n/g, ' ');
  console.log(`\n--- ${e.termino} (score: ${s}) ---`);
  console.log(defPreview + '...');
}

// Score ALL entries
console.log('\n=== Top 10 scored entries ===');
const allScored = entries
  .map(e => ({ entry: e, score: scoreEntry(e, tokens) }))
  .filter(e => e.score > 0)
  .sort((a, b) => b.score - a.score);

for (const { entry, score } of allScored.slice(0, 10)) {
  console.log(`[${score}] ${entry.termino}`);
}
