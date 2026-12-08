import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { louvain, type LouvainEdge } from '../shared/louvain';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DEFAULT_GRAPH_PATH = path.join(ROOT, 'library/metadata/knowledge-nodes.json');

const args = process.argv.slice(2);
const DRY_RUN = args.includes('--dry-run');
const fileArg = args.indexOf('--file');
const GRAPH_PATH = fileArg >= 0 && args[fileArg + 1]
  ? path.resolve(args[fileArg + 1])
  : DEFAULT_GRAPH_PATH;

interface KnowledgeNode {
  id: string;
  title: string;
  type: 'glosario' | 'comunidad';
  tags: string[];
  relations: Array<{ id: string; type: string; title: string }>;
  summary?: string;
  category?: string;
  difficulty?: string;
  community?: string;
  communityLabel?: string;
}

/**
 * Asigna comunidades con el Louvain de `shared/louvain.ts` (fase de movimiento
 * local con ganancia de modularidad real). El orden es reproducible gracias a
 * la semilla; antes el script barajaba con `Math.random()` y `sigmaTot = 0`.
 */
async function detectCommunities() {
  console.log('🔍 Detectando comunidades con Louvain...\n');

  const nodes = JSON.parse(fs.readFileSync(GRAPH_PATH, 'utf-8')) as KnowledgeNode[];
  console.log(`📊 Nodos totales: ${nodes.length}`);
  console.log(`📄 Archivo: ${path.relative(ROOT, GRAPH_PATH)}`);

  const withoutLabelBefore = nodes.filter(n => !n.communityLabel).length;
  const previousCommunities = new Set(nodes.map(n => n.community).filter(Boolean)).size;
  console.log(`🏷️  Sin communityLabel antes: ${withoutLabelBefore}`);
  console.log(`🗂️  Comunidades previas: ${previousCommunities}`);

  const nodeIndex = new Map(nodes.map((node, index) => [node.id, index]));
  const edges: LouvainEdge[] = [];
  for (const node of nodes) {
    const source = nodeIndex.get(node.id)!;
    for (const rel of node.relations || []) {
      const target = nodeIndex.get(rel.id);
      if (target !== undefined && target !== source) {
        edges.push({ source, target });
      }
    }
  }

  const { communities, modularity, passes } = louvain(nodes.length, edges, {
    iterations: 10,
    seed: 42,
  });
  const communityById = new Map<string, number>();
  nodes.forEach((node, index) => communityById.set(node.id, communities[index]));

  // Agrupa una sola vez; antes cada nodo filtraba los 4.317 nodos (O(n²)).
  const membersByCommunity = new Map<number, KnowledgeNode[]>();
  nodes.forEach((node, index) => {
    const community = communities[index];
    if (!membersByCommunity.has(community)) membersByCommunity.set(community, []);
    membersByCommunity.get(community)!.push(node);
  });

  const commCounts = new Map<number, number>();
  for (const [community, members] of membersByCommunity) {
    commCounts.set(community, members.length);
  }

  console.log(`\n📈 Comunidades detectadas: ${commCounts.size} (${passes} pasadas)`);
  const sortedComms = [...commCounts.entries()].sort((a, b) => b[1] - a[1]);

  for (const [commId, count] of sortedComms.slice(0, 20)) {
    const sample = (membersByCommunity.get(commId) ?? []).slice(0, 3);
    const titles = sample.map(node => node.title).join(', ');
    console.log(`   Comunidad ${commId}: ${count} nodos - ${titles}`);
  }

  // Etiqueta descriptiva por comunidad: las dos etiquetas más frecuentes.
  const labelByCommunity = new Map<number, string>();
  for (const [commId, members] of membersByCommunity) {
    const commonTags: Record<string, number> = {};
    for (const node of members) {
      for (const tag of node.tags || []) {
        commonTags[tag] = (commonTags[tag] || 0) + 1;
      }
    }
    const topTags = Object.entries(commonTags)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(e => e[0]);
    labelByCommunity.set(commId, topTags.join(' + ') || `Comunidad ${commId}`);
  }

  for (const node of nodes) {
    const commId = communityById.get(node.id);
    if (commId === undefined) continue;
    node.community = `comm_${commId}`;
    node.communityLabel = labelByCommunity.get(commId) ?? `Comunidad ${commId}`;
  }

  const withoutLabelAfter = nodes.filter(n => !n.communityLabel).length;
  const finalCommunities = new Set(labelByCommunity.values()).size;
  console.log(`\n✅ Nodos sin communityLabel después: ${withoutLabelAfter}`);
  console.log(`   Etiquetas únicas: ${finalCommunities}`);
  console.log(`   Modularidad: ${modularity.toFixed(4)}`);

  if (DRY_RUN) {
    console.log('\n🧪 --dry-run: no se escribio nada');
    return;
  }

  fs.writeFileSync(GRAPH_PATH, JSON.stringify(nodes, null, 2), 'utf-8');
  console.log(`\n✅ Comunidades asignadas y guardadas en: ${path.relative(ROOT, GRAPH_PATH)}`);
}

detectCommunities().catch(error => {
  console.error('[graph:communities] Error:', error instanceof Error ? error.message : error);
  process.exit(1);
});
