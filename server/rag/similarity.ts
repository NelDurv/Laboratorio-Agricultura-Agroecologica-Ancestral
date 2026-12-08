/**
 * Similitud coseno entre dos embeddings.
 *
 * N-35: la versión anterior recorría `a` y leía `b[i]` sin comprobar
 * longitudes. Si el corpus se indexó con un modelo distinto (384d vs 768d),
 * `b[i]` era `undefined`, el producto daba `NaN` y el resultado se colaba en
 * el ranking sin error. Ahora una dimensión incompatible falla explícitamente.
 */
export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (!Array.isArray(a) || !Array.isArray(b)) {
    throw new TypeError('cosineSimilarity espera dos arrays de números');
  }
  if (a.length !== b.length) {
    throw new Error(
      `Dimensión de embedding incompatible: ${a.length} vs ${b.length}. ` +
      'Reindexa el corpus con el mismo modelo de embeddings antes de buscar.'
    );
  }
  if (a.length === 0) {
    throw new Error('No se puede calcular la similitud de vectores vacíos');
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  // Un vector nulo no tiene dirección: similitud 0, no NaN.
  return denominator === 0 ? 0 : dot / denominator;
}
