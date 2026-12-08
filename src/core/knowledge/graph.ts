import type { KnowledgeNode, KnowledgeRelationship, KnowledgeGraph } from './types';
import { buildUnifiedIndex, entriesToNodes } from '../search/unifiedIndex';

/**
 * Un tag compartido por muchos nodos (p. ej. `suelo-vivo`) no debe generar
 * una camarilla completa: con 200 nodos serían ~20 000 aristas y el grafo
 * dejaría de ser útil. Por encima de este tamaño se conecta solo una
 * ventana de vecinos por nodo (N-25).
 */
const FULL_PAIRING_MAX_NODES = 12;
const LARGE_TAG_WINDOW = 3;

/** Jaccard de dos conjuntos de etiquetas, redondeado a 3 decimales. */
function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  let intersection = 0;
  for (const value of small) if (large.has(value)) intersection += 1;
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : Math.round((intersection / union) * 1000) / 1000;
}

export function buildEdges(nodes: KnowledgeNode[]): KnowledgeRelationship[] {
  const edges: KnowledgeRelationship[] = [];
  const edgeSet = new Set<string>();
  const idSet = new Set(nodes.map(n => n.id));
  const tagIndex = new Map<string, string[]>();
  const tagSets = new Map<string, Set<string>>();

  const addEdge = (
    sourceId: string,
    targetId: string,
    relation: KnowledgeRelationship['relation'],
  ) => {
    // F4.3: un nodo que se relaciona consigo mismo no aporta información.
    if (!sourceId || !targetId || sourceId === targetId) return;
    const key = sourceId < targetId ? `${sourceId}|${targetId}` : `${targetId}|${sourceId}`;
    if (edgeSet.has(key)) return;
    edgeSet.add(key);
    edges.push({ sourceId, targetId, relation, strength: 0 });
  };

  for (const n of nodes) {
    const set = new Set<string>();
    for (const tag of n.tags) {
      const key = tag.toLowerCase().trim();
      // Una etiqueta repetida en el mismo nodo no debe indexarse dos veces:
      // eso convertía el par i<j en una auto-arista (F4.3).
      if (!key || set.has(key)) continue;
      set.add(key);
      if (!tagIndex.has(key)) tagIndex.set(key, []);
      tagIndex.get(key)!.push(n.id);
    }
    tagSets.set(n.id, set);
  }

  // 1. Relaciones curadas en el contenido (`relatedTo`).
  for (const n of nodes) {
    for (const relatedId of n.relatedTo) {
      if (idSet.has(relatedId)) addEdge(n.id, relatedId, 'related');
    }
  }

  // 2. Relaciones inferidas por etiqueta compartida.
  for (const [, ids] of tagIndex) {
    if (ids.length < 2) continue;

    if (ids.length <= FULL_PAIRING_MAX_NODES) {
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          addEdge(ids[i], ids[j], 'shared-tag');
        }
      }
      continue;
    }

    // Tags grandes: ventana deslizante acotada en lugar de descartar el tag.
    for (let i = 0; i < ids.length; i++) {
      const limit = Math.min(i + LARGE_TAG_WINDOW, ids.length - 1);
      for (let j = i + 1; j <= limit; j++) {
        addEdge(ids[i], ids[j], 'shared-tag');
      }
    }
  }

  // F4.4: `strength` obligatorio. Una relación curada es máxima; una inferida
  // vale el Jaccard completo de etiquetas (no solo el tag que la disparó).
  return edges.map(edge => ({
    ...edge,
    strength:
      edge.relation === 'related'
        ? 1
        : jaccard(tagSets.get(edge.sourceId) ?? new Set(), tagSets.get(edge.targetId) ?? new Set()),
  }));
}

let _graph: KnowledgeGraph | null = null;

// prebuilt knowledge-graph.json removed — graph is always built from source

export function invalidateGraph(): void {
  _graph = null;
}

export function buildKnowledgeGraph(): KnowledgeGraph {
  if (_graph) return _graph;
  const entries = buildUnifiedIndex();
  const nodes = entriesToNodes(entries);
  const edges = buildEdges(nodes);
  _graph = { nodes, edges };
  return _graph;
}

export function getRelatedIds(id: string): string[] {
  const graph = buildKnowledgeGraph();
  const related = new Set<string>();
  for (const e of graph.edges) {
    if (e.sourceId === id) related.add(e.targetId);
    if (e.targetId === id) related.add(e.sourceId);
  }
  return Array.from(related);
}

export function getRelatedNodes(id: string): KnowledgeNode[] {
  const graph = buildKnowledgeGraph();
  const ids = getRelatedIds(id);
  return graph.nodes.filter(n => ids.includes(n.id));
}

export function getNode(id: string): KnowledgeNode | undefined {
  return buildKnowledgeGraph().nodes.find(n => n.id === id);
}

export function getNodesByType(type: string): KnowledgeNode[] {
  return buildKnowledgeGraph().nodes.filter(n => n.type === type);
}

// ─────────────────────────────────────
// Search — tokenized + scored + fullText + keywords
// ─────────────────────────────────────

const STOP_WORDS = new Set([
  'que', 'del', 'las', 'los', 'con', 'para', 'como', 'una', 'más',
  'este', 'esta', 'entre', 'sobre', 'tiene', 'hasta', 'todo', 'pero',
  'muy', 'cómo', 'qué', 'por', 'puede', 'debe', 'hace', 'hacer',
  'cuál', 'eres', 'sabes', 'dime', 'quiero', 'necesito', 'ayuda',
  'hola', 'gracias', 'bueno', 'buena', 'son', 'sus', 'han', 'era',
  // Muletillas de instrucción: "paso a paso" aparece en cientos de textos y
  // hacía que cualquier ficha con la palabra "paso" ganara la búsqueda.
  'paso', 'pasos', 'favor',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-záéíóúñüA-ZÁÉÍÓÚÑÜ0-9\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOP_WORDS.has(w));
}

/** Quita tildes y diacríticos para comparar insensible a acentos */
function stripAccents(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const MAX_FULLTEXT_WORDS = 300;

/**
 * Palabras normalizadas de cada campo, calculadas una sola vez por nodo.
 *
 * Comparar el token contra el campo completo (`field.includes(token)`) parecía
 * suficiente, pero para un `fullText` largo cualquier subcadena de 3 letras
 * coincidía y el bigrama se diluía. Trabajar palabra a palabra permite además
 * tolerar una errata: "bocashi" encuentra "Bokashi".
 */
const WORD_CACHE = new WeakMap<KnowledgeNode, {
  title: string[];
  keywords: string[];
  tags: string[];
  taxons: string[];
  full: string[];
  description: string[];
}>();

function toWords(text: string | undefined, limit = Number.POSITIVE_INFINITY): string[] {
  if (!text) return [];
  const words = stripAccents(text)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2);
  const unique = Array.from(new Set(words));
  return unique.length > limit ? unique.slice(0, limit) : unique;
}

function getWords(node: KnowledgeNode) {
  let cached = WORD_CACHE.get(node);
  if (!cached) {
    cached = {
      title: toWords(node.title),
      keywords: toWords((node.keywords || []).join(' ')),
      tags: toWords(node.tags.join(' ')),
      taxons: toWords(node.taxons.join(' ')),
      full: toWords(node.fullText, MAX_FULLTEXT_WORDS),
      description: toWords(node.description),
    };
    WORD_CACHE.set(node, cached);
  }
  return cached;
}

/** Distancia de edición acotada a 1 (inserciones, borrados o sustitución). */
function withinOneEdit(a: string, b: string): boolean {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;

  let i = 0;
  let j = 0;
  let edits = 0;

  while (i < la && j < lb) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (edits === 1) return false;
    edits++;
    if (la > lb) i++;
    else if (la < lb) j++;
    else { i++; j++; }
  }

  if (i < la || j < lb) edits++;
  return edits <= 1;
}

/** ¿El token aparece en alguna de las palabras del campo? */
function tokenInWords(token: string, words: string[]): boolean {
  const t = stripAccents(token);
  for (const w of words) {
    if (w === t) return true;
    if (t.length >= 4 && w.length >= 4 && (w.startsWith(t) || t.startsWith(w))) return true;
    if (t.length >= 5 && w.includes(t)) return true;
    // Una errata o transliteración ("bocashi" / "bokashi") no debe perder el nodo.
    if (t.length >= 5 && w.length >= 5 && withinOneEdit(t, w)) return true;
  }
  return false;
}

function scoreNode(node: KnowledgeNode, tokens: string[]): number {
  let score = 0;
  const words = getWords(node);

  if (tokens.length === 1 && node.id.toLowerCase() === tokens[0]) return 100;
  if (node.id.toLowerCase().includes(tokens.join('-'))) score += 50;

  for (const token of tokens) {
    if (tokenInWords(token, words.title)) score += 10;
    if (tokenInWords(token, words.keywords)) score += 9;
    if (tokenInWords(token, words.tags)) score += 8;
    if (tokenInWords(token, words.taxons)) score += 6;
    if (tokenInWords(token, words.full)) score += 3;
    if (tokenInWords(token, words.description)) score += 2;
  }

  // Boost richer content types over glossary/statistic/news. Solo si el nodo
  // ya coincide con algo: antes cualquier curso sumaba 10 puntos y entraba en
  // resultados aunque no tuviera relación con la consulta.
  const richTypes = ['course', 'article', 'manual', 'guide'];
  if (score > 0 && richTypes.includes(node.type)) score += 10;

  return score;
}

export function searchNodes(query: string): KnowledgeNode[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) return buildKnowledgeGraph().nodes.slice(0, 10);

  const scored = buildKnowledgeGraph()
    .nodes
    .map(n => ({ node: n, score: scoreNode(n, tokens) }))
    .filter(entry => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.map(entry => entry.node);
}
