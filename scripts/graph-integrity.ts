import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const GRAPH_PATH = path.join(ROOT, 'library/metadata/knowledge-nodes.json');

interface KnowledgeNode {
  id: string;
  title: string;
  type: string;
  tags: string[];
  relations: Array<{ id: string; type: string; title: string }>;
  category?: string;
  difficulty?: string;
}

async function runTests() {
  console.log('🧪 Tests de integridad del grafo...\n');

  const nodes = JSON.parse(fs.readFileSync(GRAPH_PATH, 'utf-8')) as KnowledgeNode[];
  console.log(`📊 Nodos totales: ${nodes.length}`);

  // Test 1: Nodos huérfanos (sin relaciones)
  const orphans = nodes.filter(n => !n.relations || n.relations.length === 0);
  console.log(`\n1️⃣ Nodos huérfanos: ${orphans.length} (${((orphans.length/nodes.length)*100).toFixed(1)}%)`);
  if (orphans.length > 0) {
    console.log(`   Ejemplos: ${orphans.slice(0,5).map(n => n.title).join(', ')}`);
  }

  // Test 2: Coherencia de relaciones (bidireccionalidad)
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  let brokenRefs = 0;
  let unidirectional = 0;

  for (const node of nodes) {
    if (!node.relations) continue;
    for (const rel of node.relations) {
      const target = nodeMap.get(rel.id);
      if (!target) {
        brokenRefs++;
        continue;
      }
      // Verificar si la relación es bidireccional
      const backRef = target.relations?.some(r => r.id === node.id);
      if (!backRef) unidirectional++;
    }
  }
  console.log(`\n2️⃣ Referencias rotas: ${brokenRefs}`);
  console.log(`   Relaciones unidireccionales: ${unidirectional}`);

  // Test 3: Distribución de tipos
  const typeDist = new Map<string, number>();
  for (const n of nodes) typeDist.set(n.type, (typeDist.get(n.type) || 0) + 1);
  console.log(`\n3️⃣ Distribución por tipo:`);
  for (const [type, count] of typeDist) {
    console.log(`   ${type}: ${count}`);
  }

  // Test 4: Conectividad (componentes)
  const visited = new Set<string>();
  const components: string[][] = [];

  function dfs(nodeId: string, comp: string[]) {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);
    comp.push(nodeId);
    const node = nodeMap.get(nodeId);
    if (!node?.relations) return;
    for (const rel of node.relations) dfs(rel.id, comp);
  }

  for (const node of nodes) {
    if (!visited.has(node.id)) {
      const comp: string[] = [];
      dfs(node.id, comp);
      components.push(comp);
    }
  }

  console.log(`\n4️⃣ Componentes conectados: ${components.length}`);
  const sorted = components.sort((a,b) => b.length - a.length);
  console.log(`   Componente mayor: ${sorted[0].length} nodos`);
  console.log(`   Componentes pequeños (<10): ${sorted.filter(c => c.length < 10).length}`);

  // Test 5: Jaccard similarity entre vecinos
  let totalJaccard = 0;
  let pairCount = 0;
  for (const node of nodes) {
    if (!node.relations || node.relations.length === 0) continue;
    const nodeTags = new Set((node.tags || []).map(t => t.toLowerCase()));
    for (const rel of node.relations) {
      const target = nodeMap.get(rel.id);
      if (!target?.tags) continue;
      const targetTags = new Set((target.tags || []).map(t => t.toLowerCase()));
      const intersection = [...nodeTags].filter(t => targetTags.has(t)).length;
      const union = new Set([...nodeTags, ...targetTags]).size;
      if (union > 0) {
        totalJaccard += intersection / union;
        pairCount++;
      }
    }
  }
  console.log(`\n5️⃣ Jaccard promedio entre vecinos: ${pairCount > 0 ? (totalJaccard/pairCount).toFixed(3) : 'N/A'} (${pairCount} pares)`);

  // Test 6: Cobertura de tags
  const allTags = new Set<string>();
  for (const n of nodes) (n.tags || []).forEach(t => allTags.add(t.toLowerCase()));
  console.log(`\n6️⃣ Tags únicos totales: ${allTags.size}`);

  // Resumen
  console.log('\n📋 RESUMEN:');
  const orphanPct = (orphans.length/nodes.length)*100;
  console.log(`   Nodos huérfanos: ${orphanPct.toFixed(1)}% ${orphanPct < 5 ? '✅' : '⚠️'}`);
  console.log(`   Referencias rotas: ${brokenRefs} ${brokenRefs === 0 ? '✅' : '⚠️'}`);
  console.log(`   Componentes: ${components.length} ${components.length === 1 ? '✅' : '⚠️'}`);
  
  // Guardar reporte
  const report = {
    timestamp: new Date().toISOString(),
    totalNodes: nodes.length,
    orphans: orphans.length,
    orphanPercentage: orphanPct,
    brokenRefs,
    unidirectional,
    components: components.length,
    largestComponentSize: sorted[0].length,
    avgJaccard: pairCount > 0 ? totalJaccard/pairCount : 0,
    uniqueTags: allTags.size,
    typeDistribution: Object.fromEntries(typeDist),
  };
  
  // Nombre fijo: antes cada ejecución creaba `graph-integrity-<timestamp>.json`
  // y `rag_data/` acumulaba reportes idénticos (N-50). El momento queda dentro
  // del JSON, no en el nombre.
  const reportPath = path.join(ROOT, 'rag_data', 'graph-integrity.json');
  fs.writeFileSync(reportPath, JSON.stringify({ generatedAt: new Date().toISOString(), ...report }, null, 2));
  console.log(`\n💾 Reporte: ${reportPath}`);
}

runTests().catch(console.error);