/**
 * Recuperación léxica (BM25) para combinar con la búsqueda vectorial.
 *
 * El corpus y las consultas son en español, pero el modelo denso por defecto
 * (`bge-base-en-v1.5`) es inglés. La señal léxica no depende del idioma del
 * modelo: si la consulta dice "bocashi" y el chunk dice "bocashi", suma.
 * La fusión se hace con Reciprocal Rank Fusion (RRF), que no exige que las
 * escalas de ambos rankings sean comparables.
 */

const ACCENTS = /[\u0300-\u036f]/g;

/** Palabras vacías frecuentes en español (no aportan a la recuperación). */
export const STOPWORDS_ES = new Set([
  'a', 'al', 'algo', 'ante', 'antes', 'como', 'con', 'contra', 'cual', 'cuales',
  'cuando', 'de', 'del', 'desde', 'donde', 'dos', 'el', 'él', 'ella', 'ellas',
  'ellos', 'en', 'entre', 'era', 'es', 'esa', 'ese', 'eso', 'esta', 'este',
  'esto', 'estos', 'fue', 'ha', 'hace', 'hacer', 'hacia', 'hasta', 'hay',
  'la', 'las', 'le', 'les', 'lo', 'los', 'más', 'me', 'mi', 'mis', 'mucho',
  'muy', 'no', 'nos', 'o', 'otra', 'otro', 'para', 'pero', 'poco', 'por',
  'porque', 'que', 'qué', 'se', 'ser', 'si', 'sí', 'sin', 'sobre', 'son',
  'su', 'sus', 'te', 'tiene', 'todo', 'todos', 'tu', 'tus', 'un', 'una',
  'uno', 'unos', 'y', 'ya', 'yo',
  // Muletillas de consulta que no discriminan.
  'favor', 'paso', 'pasos',
]);

/** Minúsculas, sin acentos y sin signos; conserva la ñ. */
export function normalizeForSearch(text: string): string {
  return String(text ?? '')
    .toLowerCase()
    .replace(/ñ/g, '\u0001')
    .normalize('NFD')
    .replace(ACCENTS, '')
    .replace(/\u0001/g, 'ñ');
}

export function tokenizeEs(text: string): string[] {
  return normalizeForSearch(text)
    .split(/[^a-z0-9ñ]+/)
    .filter(token => token.length > 1 && !STOPWORDS_ES.has(token));
}

/** Marcadores que delatan una consulta escrita en inglés. */
const ENGLISH_MARKERS = new Set([
  'the', 'how', 'what', 'is', 'are', 'of', 'and', 'to', 'for', 'with', 'does',
  'do', 'my', 'in', 'on', 'why', 'when', 'which', 'can', 'should', 'step', 'by',
  'from', 'about', 'into', 'between', 'there', 'this', 'that',
]);

/** Marcadores de español (ya sin acentos tras `normalizeForSearch`). */
const SPANISH_MARKERS = new Set([
  'el', 'la', 'los', 'las', 'de', 'del', 'que', 'como', 'para', 'por', 'con',
  'sin', 'una', 'un', 'en', 'y', 'o', 'al', 'se', 'su', 'sus', 'es', 'son',
  'cuando', 'donde', 'porque', 'cual', 'cuanto',
]);

/**
 * Heurística de idioma para elegir el peso de la señal léxica: BM25 en
 * español ayuda mucho a las consultas en español y aporta poco a las que
 * vienen en inglés (solo coincidencias de cognados). No es un detector
 * general: basta con separar los dos casos que atiende el buscador.
 */
export function isLikelyEnglish(query: string): boolean {
  const tokens = normalizeForSearch(query)
    .split(/[^a-z0-9ñ]+/)
    .filter(Boolean);
  return (
    tokens.some(token => ENGLISH_MARKERS.has(token)) &&
    !tokens.some(token => SPANISH_MARKERS.has(token))
  );
}

export interface LexicalDocument {
  id: string;
  text: string;
}

export interface LexicalHit {
  id: string;
  score: number;
}

const K1 = 1.2;
const B = 0.75;

/** Distancia de edición ≤ 1 (inserción, borrado o sustitución). */
export function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;

  let i = 0;
  let j = 0;
  let edits = 0;

  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length === b.length) {
      i++;
      j++;
    } else if (a.length > b.length) {
      i++;
    } else {
      j++;
    }
  }

  return true;
}

/**
 * Índice BM25 en memoria. Se construye una sola vez por corpus (5.500 chunks
 * tardan milisegundos) y se reutiliza entre consultas.
 */
export class Bm25Index {
  private readonly ids: string[] = [];
  private readonly termFreqs: Map<string, number>[] = [];
  private readonly docLengths: number[] = [];
  private readonly docFreq = new Map<string, number>();
  private readonly vocabulary: string[] = [];
  private readonly avgLength: number;

  constructor(documents: LexicalDocument[]) {
    for (const doc of documents) {
      const tokens = tokenizeEs(doc.text);
      const tf = new Map<string, number>();
      for (const token of tokens) tf.set(token, (tf.get(token) ?? 0) + 1);

      this.ids.push(doc.id);
      this.termFreqs.push(tf);
      this.docLengths.push(tokens.length);
      for (const token of tf.keys()) {
        if (!this.docFreq.has(token)) this.vocabulary.push(token);
        this.docFreq.set(token, (this.docFreq.get(token) ?? 0) + 1);
      }
    }

    const total = this.docLengths.reduce((sum, len) => sum + len, 0);
    this.avgLength = this.docLengths.length > 0 ? total / this.docLengths.length : 0;
  }

  get size(): number {
    return this.ids.length;
  }

  /** IDF con la variante BM25 que nunca es negativa. */
  private idf(term: string): number {
    const df = this.docFreq.get(term) ?? 0;
    if (df === 0) return 0;
    const n = this.ids.length;
    return Math.log(1 + (n - df + 0.5) / (df + 0.5));
  }

  search(query: string, topK = 10): LexicalHit[] {
    const rawTerms = [...new Set(tokenizeEs(query))];
    if (rawTerms.length === 0 || this.ids.length === 0) return [];

    // Expansión tolerante a erratas solo para términos raros: si el término
    // exacto existe en pocos chunks (p. ej. un único apunte con "bocashi"),
    // se añaden sus variantes a distancia 1 ("bokashi"). Expandir términos
    // frecuentes o inexistentes añadía ruido y bajaba el MRR.
    const terms = new Map<string, number>();
    for (const term of rawTerms) {
      const df = this.docFreq.get(term) ?? 0;
      terms.set(term, 1);
      if (df > 3 || term.length < 6) continue;

      for (const candidate of this.vocabulary) {
        if (candidate === term) continue;
        if (Math.abs(candidate.length - term.length) > 1) continue;
        if (withinOneEdit(term, candidate)) {
          terms.set(candidate, Math.max(terms.get(candidate) ?? 0, 0.85));
        }
      }
    }

    const scores: LexicalHit[] = [];
    for (let i = 0; i < this.ids.length; i++) {
      const tf = this.termFreqs[i];
      const length = this.docLengths[i];
      let score = 0;

      for (const [term, weight] of terms) {
        const freq = tf.get(term);
        if (!freq) continue;
        const norm = freq + K1 * (1 - B + (B * length) / (this.avgLength || 1));
        score += weight * this.idf(term) * ((freq * (K1 + 1)) / norm);
      }

      if (score > 0) {
        scores.push({ id: this.ids[i], score });
      }
    }

    scores.sort((a, b) => b.score - a.score);
    return scores.slice(0, Math.max(1, topK));
  }
}

/**
 * Reciprocal Rank Fusion: combina varios rankings sin normalizar scores.
 * `rrf(d) = Σ 1 / (k + rank_i(d))`, con `rank` empezando en 1.
 */
export function fuseRrf(rankings: string[][], k = 60): string[] {
  const fused = new Map<string, number>();

  for (const ranking of rankings) {
    ranking.forEach((id, index) => {
      fused.set(id, (fused.get(id) ?? 0) + 1 / (k + index + 1));
    });
  }

  return [...fused.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([id]) => id);
}
