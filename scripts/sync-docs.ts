import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(import.meta.dirname, '..');

interface TAZConfig {
  version: string;
  ultima_actualizacion: string;
  stats: { patrones: number; bugs_registrados: number; bugs_resueltos: number; lecciones: number; decisiones_documentadas: number };
}

interface GoldenEntry {
  query: string;
  expected: string;
  type: string;
}

interface KnowledgeNode {
  id: string;
  type: string;
  title: string;
  relations?: unknown[];
}

function loadJSON<T>(relPath: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf-8')) as T;
  } catch (e) {
    console.warn(`[sync-docs] Warning: could not load ${relPath}:`, (e as Error).message);
    return null;
  }
}

function main() {
  console.log('=== Syncing documentation ===\n');

  const tazConfig = loadJSON<TAZConfig>('TAZ/taz_config.json');
  const golden = loadJSON<GoldenEntry[]>('rag_data/golden-dataset.json');
  const nodes = loadJSON<KnowledgeNode[]>('library/metadata/knowledge-nodes.json');

  // --- Update agricultural_knowledge/README.md ---
  const docs = [
    '# Knowledge System Documentation',
    '',
    'Documentacion del sistema de conocimiento agroecologico.',
    'Auto-generado: ' + new Date().toISOString().slice(0, 10),
    '',
    '## Documentos',
    '',
    '- [Mapa de Conocimiento Agroecologico](docs/mapa-conocimiento-agroecologico.md) - Documento A',
    '- [Documentacion Tecnica RAG](docs/documentacion-tecnica-rag.md) - Documento B',
    '',
    '## Métricas actuales',
    '',
  ];

  if (tazConfig) {
    docs.push('### TAZ');
    docs.push('');
    docs.push(`- Patrones: ${tazConfig.stats.patrones}`);
    docs.push(`- Bugs: ${tazConfig.stats.bugs_registrados}`);
    docs.push(`- Lecciones: ${tazConfig.stats.lecciones}`);
    docs.push('');
  }

  if (golden) {
    docs.push('### Golden Dataset');
    docs.push('');
    docs.push(`- Queries: ${golden.length}`);
    docs.push(`- Conceptuales: ${golden.filter(g => g.type === 'conceptual').length}`);
    docs.push(`- Practicas: ${golden.filter(g => g.type === 'practico').length}`);
    docs.push('');
  }

  if (nodes) {
    const types = new Map<string, number>();
    for (const n of nodes) types.set(n.type, (types.get(n.type) || 0) + 1);
    const totalRels = nodes.reduce((acc, n) => acc + (n.relations?.length || 0), 0);
    docs.push('### Knowledge Graph');
    docs.push('');
    docs.push(`- Total nodos: ${nodes.length}`);
    for (const [t, c] of types) docs.push(`  - ${t}: ${c}`);
    docs.push(`- Total relaciones: ${totalRels}`);
    docs.push('');
  }

  docs.push('---');
  docs.push('Auto-generado por scripts/sync-docs.ts');

  const readmePath = path.join(ROOT, 'agricultural_knowledge/README.md');
  fs.writeFileSync(readmePath, docs.join('\n'), 'utf-8');
  console.log(`Updated: ${readmePath}`);

  // --- Update INFORME_TECNICO.md stats section if needed ---
  console.log('\nDocumentation synced successfully.');
}

main();
