import { describe, it, expect } from 'vitest';
import { buildEdges, buildKnowledgeGraph } from '../core/knowledge/graph';
import type { KnowledgeNode } from '../core/knowledge/types';
import { COMMUNITY_POSTS } from '../services/index-data';

function makeNode(id: string, overrides: Partial<KnowledgeNode> = {}): KnowledgeNode {
  return {
    id,
    type: 'article',
    title: `Nodo ${id}`,
    description: '',
    fullText: '',
    tags: [],
    keywords: [],
    relatedTo: [],
    taxons: [],
    ...overrides,
  };
}

describe('buildEdges (N-25)', () => {
  it('genera una arista curada con relación "related"', () => {
    const nodes = [
      makeNode('a', { relatedTo: ['b'] }),
      makeNode('b'),
    ];

    expect(buildEdges(nodes)).toEqual([
      { sourceId: 'a', targetId: 'b', relation: 'related', strength: 1 },
    ]);
  });

  it('marca las aristas por etiqueta compartida como "shared-tag"', () => {
    const nodes = [
      makeNode('a', { tags: ['Compostaje'] }),
      makeNode('b', { tags: [' compostaJE '] }),
      makeNode('c', { tags: [] }),
    ];

    const edges = buildEdges(nodes);

    expect(edges).toHaveLength(1);
    expect(edges[0].relation).toBe('shared-tag');
    expect(new Set([edges[0].sourceId, edges[0].targetId])).toEqual(new Set(['a', 'b']));
  });

  it('no duplica aristas cuando hay relación curada y etiqueta compartida', () => {
    const nodes = [
      makeNode('a', { tags: ['suelo'], relatedTo: ['b'] }),
      makeNode('b', { tags: ['suelo'] }),
    ];

    const edges = buildEdges(nodes);

    expect(edges).toHaveLength(1);
    expect(edges[0].relation).toBe('related');
  });

  it('ignora etiquetas presentes en un solo nodo y destinatarios inexistentes', () => {
    const nodes = [
      makeNode('a', { tags: ['unico'], relatedTo: ['fantasma'] }),
      makeNode('b'),
    ];

    expect(buildEdges(nodes)).toEqual([]);
  });

  it('un tag grande no descarta el grupo ni genera una camarilla completa', () => {
    const total = 60;
    const nodes = Array.from({ length: total }, (_, i) =>
      makeNode(`n${String(i).padStart(3, '0')}`, { tags: ['suelo-vivo'] }),
    );

    const edges = buildEdges(nodes);
    const cliqueSize = (total * (total - 1)) / 2;

    expect(edges.length).toBeGreaterThan(0);
    expect(edges.length).toBeLessThan(cliqueSize);
    expect(edges.every(e => e.relation === 'shared-tag')).toBe(true);

    // Todos los nodos siguen conectados: ningún tag se descarta en bloque.
    const connected = new Set<string>();
    for (const e of edges) {
      connected.add(e.sourceId);
      connected.add(e.targetId);
    }
    expect(connected.size).toBe(total);
  });

  it('es acotado en coste para grupos muy grandes', () => {
    const total = 500;
    const nodes = Array.from({ length: total }, (_, i) =>
      makeNode(`n${i}`, { tags: ['agua', 'suelo'] }),
    );

    const edges = buildEdges(nodes);

    // Dos tags grandes con ventana 3 → como máximo 3 aristas por nodo y tag.
    expect(edges.length).toBeLessThanOrEqual(total * 2 * 3);
    expect(new Set(edges.map(e => `${e.sourceId}|${e.targetId}`)).size).toBe(edges.length);
  });
});

describe('buildEdges (F4 — grafo determinista)', () => {
  it('no genera auto-aristas aunque relatedTo apunte al propio nodo', () => {
    const nodes = [
      makeNode('a', { relatedTo: ['a', 'b'] }),
      makeNode('b'),
    ];

    const edges = buildEdges(nodes);

    expect(edges).toHaveLength(1);
    expect(edges[0]).toMatchObject({ sourceId: 'a', targetId: 'b', relation: 'related' });
    expect(edges.every(e => e.sourceId !== e.targetId)).toBe(true);
  });

  it('asigna strength 1 a las relaciones curadas', () => {
    const nodes = [makeNode('a', { relatedTo: ['b'] }), makeNode('b')];

    expect(buildEdges(nodes)[0].strength).toBe(1);
  });

  it('calcula strength de una arista inferida como Jaccard de etiquetas', () => {
    const nodes = [
      makeNode('a', { tags: ['suelo', 'agua'] }),
      makeNode('b', { tags: ['Suelo'] }),
    ];

    const edge = buildEdges(nodes)[0];

    expect(edge.relation).toBe('shared-tag');
    expect(edge.strength).toBe(0.5); // 1 intersección / 2 de unión
  });

  it('toda arista tiene strength en [0, 1] y no se repite', () => {
    const nodes = Array.from({ length: 40 }, (_, i) =>
      makeNode(`n${i}`, { tags: ['suelo', `tag${i % 7}`] }),
    );

    const edges = buildEdges(nodes);
    expect(edges.every(e => e.strength > 0 && e.strength <= 1)).toBe(true);
    expect(new Set(edges.map(e => `${e.sourceId}|${e.targetId}|${e.relation}`)).size).toBe(edges.length);
  });
});

describe('grafo completo (F4)', () => {
  const graph = buildKnowledgeGraph();

  it('no tiene IDs de nodo duplicados', () => {
    const ids = new Set(graph.nodes.map(n => n.id));
    expect(ids.size).toBe(graph.nodes.length);
  });

  it('no tiene auto-aristas', () => {
    expect(graph.edges.filter(e => e.sourceId === e.targetId)).toEqual([]);
  });

  it('todas las aristas tienen strength numérico en [0, 1]', () => {
    const invalid = graph.edges.filter(e => typeof e.strength !== 'number' || e.strength <= 0 || e.strength > 1);
    expect(invalid).toEqual([]);
  });

  it('no repite aristas dirigidas ni recíprocas', () => {
    const pairs = graph.edges.map(e => [e.sourceId, e.targetId].sort().join('|'));
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it('incluye todos los hilos de la comunidad (F7)', () => {
    const community = graph.nodes.filter(n => n.id.startsWith('comunidad:'));

    expect(COMMUNITY_POSTS.length).toBeGreaterThan(0);
    expect(community.length).toBe(COMMUNITY_POSTS.length);
    expect(community.every(n => n.type === 'news')).toBe(true);
    // Sin esto el buscador local perdía 2 468 de los nodos canónicos.
    expect(community.length).toBeGreaterThan(2000);
  });
});
