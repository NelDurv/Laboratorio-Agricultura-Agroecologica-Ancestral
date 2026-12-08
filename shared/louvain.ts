/**
 * Louvain multinivel (movimiento local + agregación) con ganancia de
 * modularidad correcta.
 *
 * El script anterior usaba `sigmaTot = 0`, así que la ganancia ignoraba el
 * tamaño de la comunidad. Aquí se mantienen la suma de grados y el peso
 * interno por comunidad, se agrega el grafo tras cada nivel y se devuelve la
 * mejor partición encontrada (la modularidad no baja entre niveles).
 */

export interface LouvainEdge {
  source: number;
  target: number;
  weight?: number;
}

export interface LouvainOptions {
  /** Pasadas máximas de movimiento local por nivel. */
  iterations?: number;
  /** Niveles máximos de agregación. */
  levels?: number;
  /** Semilla para un orden reproducible; sin semilla se usa el orden natural. */
  seed?: number;
  /** Resolución: >1 favorece comunidades pequeñas, <1 las grandes. */
  resolution?: number;
}

export interface LouvainResult {
  /** Comunidad (0..k-1) por índice de nodo. */
  communities: number[];
  modularity: number;
  passes: number;
  moved: boolean;
}

interface Graph {
  size: number;
  /** Vecinos con peso; puede incluir un self-loop en `adjacency[i].get(i)`. */
  adjacency: Map<number, number>[];
  degree: number[];
  twoM: number;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildGraph(size: number, edges: LouvainEdge[]): Graph {
  const adjacency: Map<number, number>[] = Array.from({ length: size }, () => new Map<number, number>());
  for (const edge of edges) {
    const { source, target } = edge;
    if (source < 0 || target < 0 || source >= size || target >= size) continue;
    const weight = edge.weight ?? 1;
    if (weight <= 0) continue;
    adjacency[source].set(target, (adjacency[source].get(target) ?? 0) + weight);
    if (source !== target) {
      adjacency[target].set(source, (adjacency[target].get(source) ?? 0) + weight);
    }
  }

  // Un self-loop aporta 2w al grado (los dos extremos son el mismo nodo).
  const degree = adjacency.map((neighbors, node) => {
    let total = 0;
    for (const [neighbor, weight] of neighbors) {
      total += neighbor === node ? 2 * weight : weight;
    }
    return total;
  });

  return { size, adjacency, degree, twoM: degree.reduce((sum, value) => sum + value, 0) };
}

function modularityOf(graph: Graph, partition: number[], resolution: number): number {
  const { twoM } = graph;
  if (twoM === 0) return 0;

  const totals = new Map<number, number>();
  for (let node = 0; node < graph.size; node++) {
    const community = partition[node];
    totals.set(community, (totals.get(community) ?? 0) + graph.degree[node]);
  }

  const internal = new Map<number, number>();
  for (let node = 0; node < graph.size; node++) {
    const community = partition[node];
    for (const [neighbor, weight] of graph.adjacency[node]) {
      if (partition[neighbor] === community) {
        // Un self-loop tiene los dos extremos en el mismo nodo: cuenta doble.
        internal.set(community, (internal.get(community) ?? 0) + (neighbor === node ? 2 * weight : weight));
      }
    }
  }

  let modularity = 0;
  for (const [community, total] of totals) {
    const share = total / twoM;
    modularity += (internal.get(community) ?? 0) / twoM - resolution * share * share;
  }
  return modularity;
}

interface LocalMoveResult {
  partition: number[];
  modularity: number;
  passes: number;
  moved: boolean;
}

/** Fase 1: movimiento local de nodos entre comunidades. */
function localMoving(graph: Graph, resolution: number, iterations: number, seed?: number): LocalMoveResult {
  const { size, adjacency, degree, twoM } = graph;
  const random = seed === undefined ? null : mulberry32(seed);

  let partition = Array.from({ length: size }, (_, i) => i);
  if (twoM === 0) {
    return { partition, modularity: 0, passes: 0, moved: false };
  }

  const totals = degree.slice();
  const internal = degree.map((_, node) => 2 * (adjacency[node].get(node) ?? 0));

  let bestPartition = partition.slice();
  let bestModularity = modularityOf(graph, partition, resolution);
  let moved = false;
  let passes = 0;

  for (let pass = 0; pass < iterations; pass++) {
    let movedThisPass = false;
    const order = Array.from({ length: size }, (_, i) => i);
    if (random) {
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
    }

    for (const node of order) {
      if (degree[node] === 0) continue;

      const current = partition[node];
      const ki = degree[node];
      const selfWeight = adjacency[node].get(node) ?? 0;

      // Peso desde `node` hacia cada comunidad vecina (sin self-loop).
      const weightTo = new Map<number, number>();
      for (const [neighbor, weight] of adjacency[node]) {
        if (neighbor === node) continue;
        const community = partition[neighbor];
        weightTo.set(community, (weightTo.get(community) ?? 0) + weight);
      }

      const weightToCurrent = weightTo.get(current) ?? 0;

      // Sacar el nodo de su comunidad antes de evaluar movimientos.
      totals[current] -= ki;
      internal[current] -= 2 * (weightToCurrent + selfWeight);

      let bestCommunity = current;
      let bestGain = 0;

      for (const [community, weight] of weightTo) {
        if (community === current) continue;
        // ΔQ = k_i,in - resolution * Σ_tot(c) * k_i / (2m)
        const gain = weight - resolution * (totals[community] * ki) / twoM;
        if (gain > bestGain + 1e-12) {
          bestGain = gain;
          bestCommunity = community;
        }
      }

      const weightToBest = weightTo.get(bestCommunity) ?? 0;
      totals[bestCommunity] += ki;
      internal[bestCommunity] += 2 * (weightToBest + selfWeight);
      partition[node] = bestCommunity;

      if (bestCommunity !== current) {
        movedThisPass = true;
        moved = true;
      }
    }

    passes = pass + 1;
    const modularity = modularityOf(graph, partition, resolution);
    if (modularity > bestModularity + 1e-12) {
      bestModularity = modularity;
      bestPartition = partition.slice();
    }
    if (!movedThisPass) break;

    // Oscilación: dos particiones equivalentes se alternan. Nos quedamos con
    // la mejor y dejamos que la agregación continúe.
    if (pass > 0 && samePartition(partition, bestPartition)) break;
  }

  return {
    partition: renumber(bestPartition),
    modularity: bestModularity,
    passes,
    moved,
  };
}

function samePartition(first: number[], second: number[]): boolean {
  if (first.length !== second.length) return false;
  for (let i = 0; i < first.length; i++) {
    if (first[i] !== second[i]) return false;
  }
  return true;
}

/** Construye el grafo agregado: cada comunidad pasa a ser un supernodo. */
function aggregate(graph: Graph, partition: number[]): { graph: Graph; count: number } {
  const count = Math.max(...partition) + 1;
  const edges: LouvainEdge[] = [];

  for (let node = 0; node < graph.size; node++) {
    const source = partition[node];
    for (const [neighbor, weight] of graph.adjacency[node]) {
      if (neighbor < node) continue;
      const target = partition[neighbor];
      edges.push({ source, target, weight });
    }
  }

  return { graph: buildGraph(count, edges), count };
}

function renumber(communities: number[]): number[] {
  const mapping = new Map<number, number>();
  return communities.map(community => {
    const existing = mapping.get(community);
    if (existing !== undefined) return existing;
    const next = mapping.size;
    mapping.set(community, next);
    return next;
  });
}

export function louvain(nodeCount: number, edges: LouvainEdge[], options: LouvainOptions = {}): LouvainResult {
  const iterations = Math.max(1, options.iterations ?? 10);
  const maxLevels = Math.max(1, options.levels ?? 10);
  const resolution = options.resolution ?? 1;

  let graph = buildGraph(nodeCount, edges);
  const originalGraph = graph;
  if (graph.size === 0 || graph.twoM === 0) {
    return {
      communities: Array.from({ length: nodeCount }, (_, i) => i),
      modularity: 0,
      passes: 0,
      moved: false,
    };
  }

  let nodeToCommunity = Array.from({ length: nodeCount }, (_, i) => i);
  let passes = 0;
  let moved = false;

  for (let level = 0; level < maxLevels; level++) {
    const seed = options.seed === undefined ? undefined : options.seed + level * 101;
    const result = localMoving(graph, resolution, iterations, seed);
    passes += result.passes;
    moved = moved || result.moved;

    for (let node = 0; node < nodeToCommunity.length; node++) {
      nodeToCommunity[node] = result.partition[nodeToCommunity[node]];
    }

    const aggregated = aggregate(graph, result.partition);
    if (aggregated.count === graph.size) break;
    graph = aggregated.graph;

    if (graph.twoM === 0) break;
  }

  return {
    communities: renumber(nodeToCommunity),
    modularity: modularityOf(originalGraph, nodeToCommunity, resolution),
    passes,
    moved,
  };
}
