// shared/golden-mapping.ts
// Mapeo compartido entre el test de integridad del golden dataset y la evaluación RAG.
// Vive en `shared/` para que el cliente (tests y scripts) no dependa de `server/`.
//
// El dataset mezcla dos vocabularios: `expected_type` (glosario, receta, comunidad, …)
// y prefijos de chunk (`kn__`, `rec__`, `course32__`, …). `kn__` agrupa nodos de
// conocimiento con sourceType `glosario` **y** `comunidad`, por eso ambos tipos lo
// aceptan. Sin este mapeo explícito, la comprobación ingenua
// `relevant_id.split('__')[0] === expected_type` falla en 65 de 100 entradas.

export const FAMILY_BY_TYPE: Record<string, string[]> = {
  glosario: ['kn__', 'glosario'],
  comunidad: ['kn__', 'comunidad'],
  receta: ['rec__'],
  course32: ['course32__'],
  biblioteca: ['bib__'],
  mito: ['mito__'],
  pilar: ['pilar__'],
};

export const EXPECTED_TYPES = Object.keys(FAMILY_BY_TYPE);

/** ¿El id de un chunk pertenece a una familia compatible con el tipo esperado? */
export function isCompatibleRelevantId(relevantId: string, expectedType: string): boolean {
  const families = FAMILY_BY_TYPE[expectedType] ?? [];
  return families.some(family => relevantId.startsWith(family));
}

/**
 * Un resultado cuenta como relevante si su id de chunk está en `relevant_ids`
 * (match exacto), o si coincide la familia de prefijo. `relevant_ids` contiene
 * slugs sin el prefijo del chunker, por eso se acepta el sufijo.
 */
export function matchesRelevantId(chunkId: string, relevantIds: string[]): boolean {
  const normalized = String(chunkId);
  return relevantIds.some(rawId => {
    if (normalized === rawId) return true;
    // El chunker antepone el prefijo: `kn__<slug>`, `course32__<slug>`, `auto__<id>`.
    const [prefix, slug] = normalized.includes('__') ? normalized.split('__', 2) : ['', normalized];
    if (!slug) return false;
    return slug === rawId || `${prefix}__${slug}` === rawId || normalized.endsWith(`__${rawId}`);
  });
}
