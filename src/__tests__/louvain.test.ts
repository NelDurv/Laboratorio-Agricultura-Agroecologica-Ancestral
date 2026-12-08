import { describe, it, expect } from 'vitest';
import { louvain, type LouvainEdge } from '../../shared/louvain';

function clique(start: number, size: number): LouvainEdge[] {
  const edges: LouvainEdge[] = [];
  for (let i = start; i < start + size; i++) {
    for (let j = i + 1; j < start + size; j++) {
      edges.push({ source: i, target: j });
    }
  }
  return edges;
}

function communitiesSignature(communities: number[]): string[] {
  const groups = new Map<number, number[]>();
  communities.forEach((community, node) => {
    groups.set(community, [...(groups.get(community) ?? []), node]);
  });
  return [...groups.values()].map(nodes => nodes.join(',')).sort();
}

describe('Louvain (N-48)', () => {
  it('separa dos cliques unidos por un puente y reporta modularidad alta', () => {
    const edges: LouvainEdge[] = [
      ...clique(0, 4),
      ...clique(4, 4),
      { source: 3, target: 4 },
    ];

    const result = louvain(8, edges, { seed: 7 });

    expect(communitiesSignature(result.communities)).toEqual(['0,1,2,3', '4,5,6,7']);
    expect(result.modularity).toBeGreaterThan(0.4);
    expect(result.moved).toBe(true);
  });

  it('no inventa comunidades en un grafo sin aristas', () => {
    const result = louvain(5, []);

    expect(result.communities).toEqual([0, 1, 2, 3, 4]);
    expect(result.modularity).toBe(0);
    expect(result.moved).toBe(false);
  });

  it('es determinista con la misma semilla', () => {
    const edges = [
      ...clique(0, 3),
      ...clique(3, 3),
      { source: 2, target: 3 },
      { source: 0, target: 5 },
    ];

    const first = louvain(6, edges, { seed: 123 });
    const second = louvain(6, edges, { seed: 123 });

    expect(second.communities).toEqual(first.communities);
    expect(second.modularity).toBeCloseTo(first.modularity, 12);
  });

  it('la ganancia usa el tamaño de la comunidad (sin sigmaTot = 0)', () => {
    // Dos grupos densos de distinto tamaño: si la ganancia ignorara Σtot,
    // todos los nodos acabarían en la comunidad con más peso entrante.
    const edges: LouvainEdge[] = [...clique(0, 6), ...clique(6, 3), { source: 5, target: 6 }];

    const result = louvain(9, edges, { seed: 5 });
    const signature = communitiesSignature(result.communities);

    expect(signature).toEqual(['0,1,2,3,4,5', '6,7,8']);
    expect(result.modularity).toBeGreaterThan(0.2);
  });

  it('ignora aristas inválidas y pesos no positivos', () => {
    const result = louvain(3, [
      { source: 0, target: 0 },
      { source: 0, target: 9 },
      { source: 1, target: 2, weight: 0 },
    ]);

    expect(result.communities).toEqual([0, 1, 2]);
    expect(result.modularity).toBe(0);
  });
});
