/**
 * Serialización del grafo de conocimiento (N-49).
 *
 * `enrich-graph.ts` marca cada nodo con `_normTags` (un `Set`), `_categories` y
 * `_derivedTags` para calcular relaciones. Esos campos son de trabajo: al
 * escribirlos con `JSON.stringify` el `Set` se convertía en `{}` y el archivo
 * crecía con datos muertos. Este módulo los elimina antes de persistir y sirve
 * de punto único para tests y para cualquier otro script que escriba el grafo.
 */

export const INTERNAL_GRAPH_FIELDS = ['_normTags', '_categories', '_derivedTags'] as const;

type InternalField = (typeof INTERNAL_GRAPH_FIELDS)[number];

/** Devuelve copias de los nodos sin los campos internos de trabajo. */
export function stripInternalFields<T extends Record<string, any>>(
  nodes: T[],
): Array<Omit<T, InternalField>> {
  return nodes.map((node) => {
    const clean = { ...node };
    for (const field of INTERNAL_GRAPH_FIELDS) delete clean[field];
    return clean;
  });
}
