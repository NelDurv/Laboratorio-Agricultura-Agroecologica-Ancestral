import { pipeline } from '@xenova/transformers';

/**
 * Embeddings locales. El modelo y la dimensión se pueden cambiar por entorno
 * para poder evaluar modelos multilingües sin tocar código:
 *   EMBEDDING_MODEL=Xenova/multilingual-e5-small EMBEDDING_DIM=384
 *
 * Los modelos E5 exigen prefijos asimétricos (`query:` / `passage:`); sin ellos
 * la similitud baja y el ranking empeora. Para el resto de modelos los prefijos
 * son opcionales y se controlan con EMBEDDING_QUERY_PREFIX/PASSAGE_PREFIX.
 */
const MODEL_NAME = process.env.EMBEDDING_MODEL || 'Xenova/bge-base-en-v1.5';

function readDim(raw: string | undefined, fallback: number): number {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

const EXPECTED_DIM = readDim(process.env.EMBEDDING_DIM, 768);

const IS_E5 = /(^|\/)multilingual-e5/i.test(MODEL_NAME);

const PASSAGE_PREFIX = process.env.EMBEDDING_PASSAGE_PREFIX ?? (IS_E5 ? 'passage: ' : '');
const QUERY_PREFIX = process.env.EMBEDDING_QUERY_PREFIX ?? (IS_E5 ? 'query: ' : '');

export type EmbeddingKind = 'query' | 'passage';

let embedPipe: any = null;

async function getPipe(): Promise<any> {
  if (!embedPipe) {
    console.log(`[Embeddings] Loading model: ${MODEL_NAME} (${EXPECTED_DIM}d)...`);
    embedPipe = await pipeline('feature-extraction', MODEL_NAME);
    console.log(`[Embeddings] Model loaded successfully`);
  }
  return embedPipe;
}

function withPrefix(text: string, kind: EmbeddingKind): string {
  const prefix = kind === 'query' ? QUERY_PREFIX : PASSAGE_PREFIX;
  return prefix ? `${prefix}${text}` : text;
}

export async function generateEmbedding(
  text: string,
  kind: EmbeddingKind = 'passage',
): Promise<number[]> {
  const pipe = await getPipe();
  const result = await pipe(withPrefix(text, kind), { pooling: 'mean', normalize: true });
  const arr = Array.isArray(result) ? result[0] : result;
  const embedding = Array.from((arr as any).data || arr as number[]) as number[];

  if (embedding.length !== EXPECTED_DIM) {
    // N-35: no seguir con un vector de dimensión distinta. Antes solo se
    // avisaba y el vector incompatible acababa en ChromaDB, donde la búsqueda
    // devolvía NaN o resultados sin sentido.
    throw new Error(
      `[Embeddings] Dimensión inesperada: ${embedding.length} (esperada ${EXPECTED_DIM}). ` +
      `Modelo: ${MODEL_NAME}. Revisa EMBEDDING_MODEL/EMBEDDING_DIM o reindexa el corpus.`
    );
  }
  return embedding;
}

export function getEmbeddingDim(): number {
  return EXPECTED_DIM;
}

export function getModelName(): string {
  return MODEL_NAME;
}

/** Prefijos efectivos: útil para diagnóstico y para el script de evaluación. */
export function getEmbeddingPrefixes(): { query: string; passage: string } {
  return { query: QUERY_PREFIX, passage: PASSAGE_PREFIX };
}
