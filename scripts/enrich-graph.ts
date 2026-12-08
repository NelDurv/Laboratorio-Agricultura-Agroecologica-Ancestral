import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { stripInternalFields } from './graph-serialize';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const GRAPH_PATH = path.join(ROOT, 'library/metadata/knowledge-nodes.json');

interface KnowledgeNode {
  id: string;
  title: string;
  type: 'glosario' | 'comunidad';
  tags: string[];
  relations: Array<{ id: string; type: string; title: string }>;
  summary?: string;
  category?: string;
  difficulty?: string;
  embeddingText?: string;
}

function normalizeTag(tag: string): string {
  return tag.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function jaccard(setA: Set<string>, setB: Set<string>): number {
  const intersection = [...setA].filter(x => setB.has(x)).length;
  const union = new Set([...setA, ...setB]).size;
  return union > 0 ? intersection / union : 0;
}

function extractKeywords(text: string): string[] {
  const stopwords = new Set([
    'de', 'la', 'el', 'en', 'y', 'a', 'los', 'las', 'un', 'una', 'para', 'con', 'por', 'del', 'al',
    'que', 'es', 'se', 'su', 'sus', 'como', 'mas', 'más', 'muy', 'todo', 'todos', 'todas',
    'sobre', 'entre', 'sin', 'hacia', 'desde', 'hasta', 'durante', 'mediante', 'según'
  ]);
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !stopwords.has(w))
    .slice(0, 10);
}

function getCategoryFromTags(tags: string[]): string[] {
  const categories: string[] = [];
  const tagStr = tags.join(' ').toLowerCase();
  const categoryMap: Record<string, string[]> = {
    'suelo': ['suelo', 'suelos', 'pedologia', 'erosion', 'conservacion', 'fertilidad', 'materia organica', 'humus', 'arcilla', 'arena', 'limos'],
    'agua': ['agua', 'riego', 'lluvia', 'humedad', 'sequia', 'inundacion', 'drenaje', 'acuifero', 'pozo', 'napa'],
    'clima': ['clima', 'temperatura', 'helada', 'granizo', 'radiacion', 'precipitacion', 'viento', 'estacion', 'cambio climatico', 'gei'],
    'plagas': ['plaga', 'plagas', 'insecto', 'enemigo natural', 'control biologico', 'pesticida', 'feromona', 'trampa', 'monitoreo'],
    'enfermedades': ['enfermedad', 'hongo', 'bacteria', 'virus', 'roya', 'mildiu', 'oidio', 'antracnosis', 'virus', 'fitopatologia'],
    'nutricion': ['nutricion', 'nutriente', 'nitrogeno', 'fosforo', 'potasio', 'fertilizante', 'biofertilizante', 'abono', 'compost', 'vermicompost'],
    'cultivos': ['cultivo', 'cultivos', 'maiz', 'frijol', 'cafe', 'cacao', 'trigo', 'arroz', 'papa', 'tomate', 'hortaliza', 'frutal', 'cereal', 'leguminosa'],
    'agroforesteria': ['agroforesteria', 'agroforestal', 'arbol', 'arbusto', 'sombra', 'cortaviento', 'barrera viva', 'sistema silvopastoril'],
    'semillas': ['semilla', 'semillas', 'criolla', 'mejorada', 'hibrida', 'certificada', 'banco de semillas', 'conservacion', 'biodiversidad'],
    'ganaderia': ['ganaderia', 'pastoreo', 'forraje', 'leguminosa forrajera', 'silaje', 'heno', 'rumiante', 'bovino', 'ovino', 'caprino'],
    'economia': ['economia', 'mercado', 'precio', 'comercializacion', 'circuito corto', 'certificacion', 'agroecologia', 'soberania alimentaria', 'comercio justo'],
    'sociologia': ['comunidad', 'campesino', 'agricultor', 'familia', 'genero', 'juventud', 'saber ancestral', 'cosmovision', 'organizacion', 'cooperativa'],
    'microbiologia': ['microorganismo', 'bacteria', 'hongo', 'actinomiceto', 'rizobio', 'azotobacter', 'micorriza', 'endofito', 'biologico', 'inoculante'],
    'fisiologia': ['fisiologia', 'fotosintesis', 'transpiracion', 'crecimiento', 'desarrollo', 'floracion', 'fructificacion', 'madurez', 'cosecha', 'postcosecha'],
  };
  
  for (const [cat, keywords] of Object.entries(categoryMap)) {
    if (keywords.some(k => tagStr.includes(k))) {
      categories.push(cat);
    }
  }
  return categories;
}

async function enrichGraph() {
  console.log('🔗 Enriqueciendo grafo con conexiones cruzadas...\n');

  const nodes = JSON.parse(fs.readFileSync(GRAPH_PATH, 'utf-8')) as KnowledgeNode[];
  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  // Separar por tipo
  const glossaryNodes = nodes.filter(n => n.type === 'glosario');
  const communityNodes = nodes.filter(n => n.type === 'comunidad');

  console.log(`📚 Glosario: ${glossaryNodes.length} nodos`);
  console.log(`💬 Comunidad: ${communityNodes.length} nodos`);

  // Pre-computar tags normalizados y categorías
  for (const node of nodes) {
    (node as any)._normTags = new Set((node.tags || []).map(normalizeTag));
    (node as any)._categories = getCategoryFromTags(node.tags || []);
    // Para nodos sin tags, extraer de título + summary
    if ((node.tags || []).length === 0) {
      const text = (node.title || '') + ' ' + (node.summary || '');
      const keywords = extractKeywords(text);
      if (keywords.length > 0) {
        (node as any)._normTags = new Set(keywords);
        (node as any)._derivedTags = keywords;
      }
    }
  }

  let addedRelations = 0;
  const MIN_JACCARD = 0.15;
  const MAX_RELS_PER_NODE = 8;

  // 1. Conectar glosario ↔ comunidad por tags compartidos
  console.log('\n1️⃣ Conectando glosario ↔ comunidad...');
  for (const gNode of glossaryNodes) {
    const gTags = (gNode as any)._normTags;
    if (!gTags || gTags.size === 0) continue;

    let bestMatches: Array<{ node: KnowledgeNode; score: number }> = [];

    for (const cNode of communityNodes) {
      const cTags = (cNode as any)._normTags;
      if (!cTags || cTags.size === 0) continue;

      const score = jaccard(gTags, cTags);
      if (score >= MIN_JACCARD) {
        bestMatches.push({ node: cNode, score });
      }
    }

    bestMatches.sort((a, b) => b.score - a.score);
    const topMatches = bestMatches.slice(0, MAX_RELS_PER_NODE);

    for (const match of topMatches) {
      if (!gNode.relations.some(r => r.id === match.node.id)) {
        gNode.relations.push({ id: match.node.id, type: 'related', title: match.node.title });
        addedRelations++;
      }
      if (!match.node.relations.some(r => r.id === gNode.id)) {
        match.node.relations.push({ id: gNode.id, type: 'related', title: gNode.title });
        addedRelations++;
      }
    }
  }

  // 2. Conectar comunidad ↔ comunidad
  console.log('2️⃣ Conectando comunidad ↔ comunidad...');
  for (let i = 0; i < communityNodes.length; i++) {
    const nodeA = communityNodes[i];
    const aTags = (nodeA as any)._normTags;
    if (!aTags || aTags.size === 0) continue;

    if ((nodeA.relations?.length || 0) >= MAX_RELS_PER_NODE) continue;

    let bestMatches: Array<{ node: KnowledgeNode; score: number }> = [];

    for (let j = i + 1; j < communityNodes.length; j++) {
      const nodeB = communityNodes[j];
      const bTags = (nodeB as any)._normTags;
      if (!bTags || bTags.size === 0) continue;

      if (nodeA.relations?.some(r => r.id === nodeB.id)) continue;
      if (nodeB.relations?.some(r => r.id === nodeA.id)) continue;

      const score = jaccard(aTags, bTags);
      if (score >= MIN_JACCARD) {
        bestMatches.push({ node: nodeB, score });
      }
    }

    bestMatches.sort((a, b) => b.score - a.score);
    const needed = MAX_RELS_PER_NODE - (nodeA.relations?.length || 0);
    const topMatches = bestMatches.slice(0, needed);

    for (const match of topMatches) {
      if (!nodeA.relations.some(r => r.id === match.node.id)) {
        nodeA.relations.push({ id: match.node.id, type: 'related', title: match.node.title });
        addedRelations++;
      }
      if (!match.node.relations.some(r => r.id === nodeA.id)) {
        match.node.relations.push({ id: nodeA.id, type: 'related', title: nodeA.title });
        addedRelations++;
      }
    }
  }

  // 3. Conectar glosario ↔ glosario
  console.log('3️⃣ Conectando glosario ↔ glosario...');
  for (let i = 0; i < glossaryNodes.length; i++) {
    const nodeA = glossaryNodes[i];
    const aTags = (nodeA as any)._normTags;
    if (!aTags || aTags.size === 0) continue;

    if ((nodeA.relations?.length || 0) >= MAX_RELS_PER_NODE) continue;

    let bestMatches: Array<{ node: KnowledgeNode; score: number }> = [];

    for (let j = i + 1; j < glossaryNodes.length; j++) {
      const nodeB = glossaryNodes[j];
      const bTags = (nodeB as any)._normTags;
      if (!bTags || bTags.size === 0) continue;

      if (nodeA.relations?.some(r => r.id === nodeB.id)) continue;
      if (nodeB.relations?.some(r => r.id === nodeA.id)) continue;

      const score = jaccard(aTags, bTags);
      if (score >= MIN_JACCARD) {
        bestMatches.push({ node: nodeB, score });
      }
    }

    bestMatches.sort((a, b) => b.score - a.score);
    const needed = MAX_RELS_PER_NODE - (nodeA.relations?.length || 0);
    const topMatches = bestMatches.slice(0, needed);

    for (const match of topMatches) {
      if (!nodeA.relations.some(r => r.id === match.node.id)) {
        nodeA.relations.push({ id: match.node.id, type: 'related', title: match.node.title });
        addedRelations++;
      }
      if (!match.node.relations.some(r => r.id === nodeA.id)) {
        match.node.relations.push({ id: nodeA.id, type: 'related', title: nodeA.title });
        addedRelations++;
      }
    }
  }

  // 4. Conectar orfanos restantes sin tags a nodos "hub" por categoría
  console.log('4️⃣ Conectando orfanos sin tags a nodos hub...');
  const orphans = nodes.filter(n => !n.relations || n.relations.length === 0);
  console.log(`   Orfanos totales: ${orphans.length}`);

  // Identificar nodos hub (los más conectados por categoría)
  const hubsByCategory = new Map<string, KnowledgeNode[]>();
  for (const node of nodes) {
    const cats = (node as any)._categories || [];
    for (const cat of cats) {
      if (!hubsByCategory.has(cat)) hubsByCategory.set(cat, []);
      hubsByCategory.get(cat)!.push(node);
    }
  }
  // Ordenar hubs por número de relaciones (más conectados primero)
  for (const [cat, hubs] of hubsByCategory) {
    hubs.sort((a, b) => (b.relations?.length || 0) - (a.relations?.length || 0));
    hubsByCategory.set(cat, hubs.slice(0, 10)); // Top 10 hubs por categoría
  }

  for (const orphan of orphans) {
    if (orphan.relations && orphan.relations.length > 0) continue; // Ya conectado

    const derivedTags = (orphan as any)._derivedTags || extractKeywords((orphan.title || '') + ' ' + (orphan.summary || ''));
    if (derivedTags.length === 0) continue;

    // Encontrar categoría del orfano
    const orphanCats = getCategoryFromTags(derivedTags);
    if (orphanCats.length === 0) continue;

    // Conectar a hubs de la misma categoría
    let connected = 0;
    for (const cat of orphanCats) {
      const hubs = hubsByCategory.get(cat) || [];
      for (const hub of hubs) {
        if (hub.id === orphan.id) continue;
        if (orphan.relations?.some(r => r.id === hub.id)) continue;
        if (hub.relations?.some(r => r.id === orphan.id)) continue;

        orphan.relations.push({ id: hub.id, type: 'related', title: hub.title });
        hub.relations.push({ id: orphan.id, type: 'related', title: orphan.title });
        addedRelations++;
        connected++;
        if (connected >= 3) break; // Máx 3 conexiones por orfano
      }
      if (connected >= 3) break;
    }
  }

  // 5. Asegurar conectividad: conectar componentes pequeños al componente mayor
  console.log('5️⃣ Conectando componentes aislados...');
  const visited = new Set<string>();
  const components: KnowledgeNode[][] = [];

  function dfs(nodeId: string, comp: KnowledgeNode[]) {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);
    const node = nodeMap.get(nodeId);
    if (!node) return;
    comp.push(node);
    if (!node.relations) return;
    for (const rel of node.relations) dfs(rel.id, comp);
  }

  for (const node of nodes) {
    if (!visited.has(node.id)) {
      const comp: KnowledgeNode[] = [];
      dfs(node.id, comp);
      components.push(comp);
    }
  }

  const sorted = components.sort((a, b) => b.length - a.length);
  const mainComponent = sorted[0];
  console.log(`   Componente mayor: ${mainComponent.length} nodos`);
  console.log(`   Componentes a conectar: ${sorted.length - 1}`);

  // Conectar cada componente pequeño al mayor
  for (let i = 1; i < sorted.length; i++) {
    const comp = sorted[i];
    if (comp.length < 5) {
      // Para componentes muy pequeños, conectar un nodo al hub del componente mayor
      const nodeA = comp[0];
      const hubs = mainComponent.filter(n => (n.relations?.length || 0) > 5).slice(0, 5);
      for (const hub of hubs) {
        if (!nodeA.relations.some(r => r.id === hub.id)) {
          nodeA.relations.push({ id: hub.id, type: 'related', title: hub.title });
          hub.relations.push({ id: nodeA.id, type: 'related', title: nodeA.title });
          addedRelations++;
        }
      }
    }
  }

  // Guardar. `_normTags`/`_categories`/`_derivedTags` se usaron para calcular
  // relaciones, pero no son datos del grafo: se eliminan antes de serializar
  // para no publicar `Set`s como `{}` ni duplicar el tamaño del archivo (N-49).
  fs.writeFileSync(GRAPH_PATH, JSON.stringify(stripInternalFields(nodes), null, 2));

  console.log(`\n✅ Relaciones añadidas: ${addedRelations}`);
  console.log(`💾 Grafo actualizado: ${GRAPH_PATH}`);

  // Verificar resultado
  const updatedNodes = JSON.parse(fs.readFileSync(GRAPH_PATH, 'utf-8')) as KnowledgeNode[];
  const finalOrphans = updatedNodes.filter(n => !n.relations || n.relations.length === 0);
  console.log(`\n📊 Nodos huérfanos finales: ${finalOrphans.length} (${((finalOrphans.length/updatedNodes.length)*100).toFixed(1)}%)`);
}

enrichGraph().catch(console.error);