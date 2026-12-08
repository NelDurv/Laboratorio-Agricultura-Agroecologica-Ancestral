import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();

interface KnowledgeNode {
  id: string;
  type: string;
  title: string;
  relations?: { id: string; type: string; title: string }[];
  tags?: string[];
}

describe('Graph integrity', () => {
  const nodesPath = path.join(ROOT, 'library/metadata/knowledge-nodes.json');
  let nodes: KnowledgeNode[];

  try {
    nodes = JSON.parse(fs.readFileSync(nodesPath, 'utf-8'));
  } catch {
    nodes = [];
  }

  it('grafo tiene nodos', () => {
    expect(nodes.length).toBeGreaterThan(0);
  });

  it('nodos tienen tipos esperados', () => {
    const types = new Set(nodes.map(n => n.type));
    expect(types.has('glosario')).toBe(true);
    expect(types.has('comunidad')).toBe(true);
  });

  it('todos los nodos con relaciones apuntan a IDs existentes', () => {
    const ids = new Set(nodes.map(n => n.id));
    const bad: string[] = [];
    for (const node of nodes) {
      for (const rel of node.relations || []) {
        if (!ids.has(rel.id)) bad.push(`${node.id} -> ${rel.id} (not found)`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('no tiene auto-relaciones', () => {
    const self: string[] = [];
    for (const node of nodes) {
      for (const rel of node.relations || []) {
        if (rel.id === node.id) self.push(`${node.id} -> ${rel.id} (${rel.type})`);
      }
    }
    expect(self).toEqual([]);
  });

  it('no repite relaciones por ID y tipo dentro de un nodo', () => {
    const duplicates: string[] = [];
    for (const node of nodes) {
      const seen = new Set<string>();
      for (const rel of node.relations || []) {
        const key = `${rel.id}|${rel.type}`;
        if (seen.has(key)) duplicates.push(`${node.id} -> ${key}`);
        else seen.add(key);
      }
    }
    expect(duplicates).toEqual([]);
  });

  it('relaciones son funcionalmente bidireccionales (mejorable)', () => {
    const relMap = new Map<string, Set<string>>();
    for (const node of nodes) {
      for (const rel of node.relations || []) {
        if (!relMap.has(node.id)) relMap.set(node.id, new Set());
        relMap.get(node.id)!.add(rel.id);
      }
    }
    let bidirectional = 0;
    let total = 0;
    for (const [fromId, targets] of relMap) {
      for (const toId of targets) {
        total++;
        if (relMap.get(toId)?.has(fromId)) bidirectional++;
      }
    }
    const ratio = total > 0 ? bidirectional / total : 0;
    expect(ratio).toBeGreaterThan(0.15);
  });

  it('menos del 2% de nodos estan huerfanos (sin relaciones)', () => {
    const orphanCount = nodes.filter(n => !n.relations || n.relations.length === 0).length;
    const ratio = orphanCount / nodes.length;
    // N-30: el umbral anterior (20 %) permitía que el grafo se degradara sin
    // que la suite lo notara. El dato real es 0 %, así que se ancla en 2 %.
    expect(ratio).toBeLessThan(0.02);
  });

  it('todos los nodos tienen title no vacio', () => {
    const empty = nodes.filter(n => !n.title || n.title.trim() === '');
    expect(empty).toEqual([]);
  });
});

describe('Grafo publico determinista (F4)', () => {
  interface GraphEdge {
    sourceId: string;
    targetId: string;
    relation: string;
    strength?: number;
  }

  const graphPath = path.join(ROOT, 'public/knowledge-graph.json');
  let graph: { nodes: KnowledgeNode[]; edges: GraphEdge[] };

  try {
    graph = JSON.parse(fs.readFileSync(graphPath, 'utf-8'));
  } catch {
    graph = { nodes: [], edges: [] };
  }

  it('el artefacto existe y tiene nodos y aristas', () => {
    expect(graph.nodes.length).toBeGreaterThan(0);
    expect(graph.edges.length).toBeGreaterThan(0);
  });

  it('no hay nodos con ID duplicado', () => {
    const ids = new Set(graph.nodes.map(n => n.id));
    expect(ids.size).toBe(graph.nodes.length);
  });

  it('no hay auto-aristas', () => {
    expect(graph.edges.filter(e => e.sourceId === e.targetId)).toEqual([]);
  });

  it('el 100% de las aristas tiene strength en [0, 1]', () => {
    const invalid = graph.edges.filter(
      e => typeof e.strength !== 'number' || e.strength <= 0 || e.strength > 1,
    );
    expect(invalid).toEqual([]);
  });

  it('no hay aristas repetidas ni reciprocas', () => {
    const pairs = graph.edges.map(e => [e.sourceId, e.targetId].sort().join('|'));
    expect(new Set(pairs).size).toBe(pairs.length);
  });
});
