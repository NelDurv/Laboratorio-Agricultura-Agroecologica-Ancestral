import fs from 'fs';
import path from 'path';

// Limpieza determinista de `knowledge-nodes.json` (F4):
//   - retira auto-relaciones (una relación de un nodo consigo mismo);
//   - retira relaciones duplicadas por (id, type), conservando la de mayor
//     `strength` (las copias actuales tienen el mismo valor);
//   - retira referencias a IDs inexistentes.
//
// No regenera el archivo: conserva nodos, contenido, comunidades y el resto de
// relaciones, que es justo lo que se perdería con `unify-knowledge-nodes.ts`.
//
// Uso:
//   npm run graph:clean -- --dry-run   # informa sin escribir
//   npm run graph:clean                # aplica y guarda

const ROOT = path.resolve(import.meta.dirname, '..');
const FILE = path.join(ROOT, 'library/metadata/knowledge-nodes.json');
const DRY_RUN = process.argv.includes('--dry-run');

interface Relation {
  id: string;
  type?: string;
  title?: string;
  strength?: number;
  [key: string]: unknown;
}

interface KnowledgeNode {
  id: string;
  relations?: Relation[];
  [key: string]: unknown;
}

function readNodes(): KnowledgeNode[] {
  return JSON.parse(fs.readFileSync(FILE, 'utf-8')) as KnowledgeNode[];
}

function strengthOf(rel: Relation): number {
  return typeof rel.strength === 'number' && Number.isFinite(rel.strength) ? rel.strength : -1;
}

function main() {
  const nodes = readNodes();
  const ids = new Set(nodes.map(n => n.id));

  let relationsBefore = 0;
  let selfRemoved = 0;
  let duplicatesRemoved = 0;
  let brokenRemoved = 0;
  let invalidRemoved = 0;
  let strongerKept = 0;
  const touched = new Set<string>();

  for (const node of nodes) {
    if (!Array.isArray(node.relations)) continue;
    relationsBefore += node.relations.length;

    const clean: Relation[] = [];
    const indexByKey = new Map<string, number>();

    for (const rel of node.relations) {
      if (!rel || typeof rel.id !== 'string' || rel.id.trim() === '') {
        invalidRemoved++;
        touched.add(node.id);
        continue;
      }

      // Una auto-relación no aporta información y rompe el grado del nodo.
      if (rel.id === node.id) {
        selfRemoved++;
        touched.add(node.id);
        continue;
      }

      if (!ids.has(rel.id)) {
        brokenRemoved++;
        touched.add(node.id);
        continue;
      }

      const key = `${rel.id}|${rel.type ?? ''}`;
      const existingIndex = indexByKey.get(key);
      if (existingIndex === undefined) {
        indexByKey.set(key, clean.length);
        clean.push(rel);
        continue;
      }

      duplicatesRemoved++;
      touched.add(node.id);
      // Si alguna copia trae más fuerza, se conserva esa; si no, la primera.
      if (strengthOf(rel) > strengthOf(clean[existingIndex])) {
        clean[existingIndex] = rel;
        strongerKept++;
      }
    }

    node.relations = clean;
  }

  const relationsAfter = nodes.reduce((acc, n) => acc + (n.relations?.length ?? 0), 0);
  const removed = relationsBefore - relationsAfter;

  console.log(`[graph:clean] nodos: ${nodes.length}`);
  console.log(`[graph:clean] relaciones: ${relationsBefore} -> ${relationsAfter} (${removed} retiradas)`);
  console.log(`[graph:clean] auto-relaciones: ${selfRemoved}`);
  console.log(`[graph:clean] duplicadas (id+tipo): ${duplicatesRemoved}`);
  console.log(`[graph:clean] referencias rotas: ${brokenRemoved}`);
  console.log(`[graph:clean] relaciones invalidas: ${invalidRemoved}`);
  console.log(`[graph:clean] copias con mayor strength conservadas: ${strongerKept}`);
  console.log(`[graph:clean] nodos afectados: ${touched.size}`);

  if (removed === 0) {
    console.log('[graph:clean] nada que cambiar');
    return;
  }

  if (DRY_RUN) {
    console.log('[graph:clean] --dry-run: no se escribio nada');
    return;
  }

  fs.writeFileSync(FILE, JSON.stringify(nodes, null, 2), 'utf-8');
  console.log(`[graph:clean] guardado: ${path.relative(ROOT, FILE)}`);
}

try {
  main();
} catch (error) {
  console.error('[graph:clean] Error:', error instanceof Error ? error.message : error);
  process.exit(1);
}
