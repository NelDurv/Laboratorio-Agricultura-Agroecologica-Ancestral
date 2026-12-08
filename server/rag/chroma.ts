import type { RagChunk, RagSearchResult } from './types';
import { generateEmbedding } from './embeddings';
import {
  getAllChunks,
  invalidateCorpusCache,
  addDocuments,
  searchDocuments,
  getCollectionStats,
  resetCollection,
  type CorpusChunk,
} from './chroma-client';
import { Bm25Index, isLikelyEnglish } from './lexical';
import { rerankResults } from './reranker';
import { buildStoredMetadata } from './stored-metadata';

const MIN_SCORE_THRESHOLD = 0.3;

/**
 * Peso de cada señal en la fusión. El corpus es en español y el modelo denso
 * es inglés: la evidencia léxica (BM25) corrige nombres propios, siglas y
 * términos técnicos en consultas en español. Medido sobre
 * `scripts/fixtures/rag-benchmark.json`: 0.5/0.5 es el mejor reparto para
 * español (MRR 0.830). En consultas en inglés el BM25 solo aporta cognados
 * sueltos y baja el MRR de 0.62 (denso) a 0.49, así que se reduce su peso
 * (0.8/0.2), con lo que el inglés vuelve a 0.696 (ver docs/adr/009-rag-hibrido.md).
 */
const DENSE_WEIGHT_ES = 0.5;
const LEXICAL_WEIGHT_ES = 0.5;
const DENSE_WEIGHT_EN = 0.8;
const LEXICAL_WEIGHT_EN = 0.2;

/** El cross-encoder es inglés y no discrimina en español: opt-in explícito. */
const RERANKER_ENABLED = process.env.RAG_RERANKER === 'true';

interface CorpusIndex {
  signature: string;
  bm25: Bm25Index;
  docs: Map<string, CorpusChunk>;
}

let corpusIndex: CorpusIndex | null = null;

function corpusSignature(chunks: CorpusChunk[]): string {
  return `${chunks.length}:${chunks[0]?.id ?? ''}:${chunks[chunks.length - 1]?.id ?? ''}`;
}

async function getCorpusIndex(): Promise<CorpusIndex> {
  const chunks = await getAllChunks();
  const signature = corpusSignature(chunks);

  if (corpusIndex?.signature === signature) return corpusIndex;

  const bm25 = new Bm25Index(
    chunks.map(chunk => ({
      id: chunk.id,
      text: `${chunk.metadata.title ?? ''} ${chunk.metadata.tags ?? ''} ${chunk.document}`,
    })),
  );

  corpusIndex = {
    signature,
    bm25,
    docs: new Map(chunks.map(chunk => [chunk.id, chunk])),
  };
  return corpusIndex;
}

function matchesFilters(
  chunk: CorpusChunk | undefined,
  typeFilter?: string,
  tagFilter?: string[],
): boolean {
  if (!chunk) return false;
  if (typeFilter && chunk.metadata.sourceType !== typeFilter) return false;
  if (tagFilter && tagFilter.length > 0) {
    const tags = String(chunk.metadata.tags ?? '').split(',').filter(Boolean);
    if (!tagFilter.some(tag => tags.includes(tag))) return false;
  }
  return true;
}

export async function indexChunks(chunks: RagChunk[]): Promise<number> {
  console.log(`[ChromaDB] Indexing ${chunks.length} chunks...`);

  const batchSize = 100;
  let indexed = 0;

  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const docs = await Promise.all(
      batch.map(async (chunk) => {
        const textToEmbed = chunk.embeddingText || chunk.text;
        const embedding = await generateEmbedding(textToEmbed, 'passage');
        return {
          id: chunk.id,
          embedding,
          document: chunk.text,
          metadata: buildStoredMetadata(chunk),
        };
      })
    );

    await addDocuments(docs);
    indexed += docs.length;
    console.log(`[ChromaDB] Indexed batch ${i / batchSize + 1}/${Math.ceil(chunks.length / batchSize)} (${indexed}/${chunks.length})`);
  }

  corpusIndex = null;
  const stats = await getCollectionStats();
  console.log(`[ChromaDB] Done. ${stats.count} vectors in collection "${stats.name}".`);
  return indexed;
}

/**
 * Búsqueda híbrida: candidatos densos (Chroma o JSON) + candidatos léxicos
 * (BM25 sobre el corpus) fusionados con pesos fijos. La señal densa aporta
 * sinónimos y paráfrasis; la léxica, coincidencia exacta de términos en el
 * idioma del corpus. Sin re-ranking por defecto (ver `RERANKER_ENABLED`).
 */
export async function searchChunks(
  query: string,
  topK = 10,
  typeFilter?: string,
  tagFilter?: string[],
  useReranker: boolean = RERANKER_ENABLED,
): Promise<RagSearchResult[]> {
  const queryEmbedding = await generateEmbedding(query, 'query');

  const denseResults = await searchDocuments({
    queryEmbedding,
    topK: topK * 3,
    typeFilter,
    tagFilter,
  });

  type Candidate = RagSearchResult & { denseScore: number; lexicalScore: number };
  const candidates = new Map<string, Candidate>();

  for (const { id, document, metadata, distance } of denseResults) {
    const score = 1 - distance;
    const tags = String(metadata.tags ?? '').split(',').filter(Boolean);
    candidates.set(id, {
      chunkId: id,
      text: document,
      source: String(metadata.source ?? ''),
      sourceType: String(metadata.sourceType ?? ''),
      title: String(metadata.title ?? ''),
      tags,
      metadata: metadata as Record<string, string>,
      score,
      denseScore: score,
      lexicalScore: 0,
    });
  }

  // Señal léxica. Si Chroma no expone el corpus o falla, se degrada a denso.
  try {
    const { bm25, docs } = await getCorpusIndex();
    const lexicalHits = bm25
      .search(query, topK * 3)
      .filter(hit => matchesFilters(docs.get(hit.id), typeFilter, tagFilter));

    const maxLexical = lexicalHits[0]?.score || 1;
    for (const hit of lexicalHits) {
      const normalized = hit.score / maxLexical;
      const existing = candidates.get(hit.id);

      if (existing) {
        existing.lexicalScore = normalized;
        continue;
      }

      const chunk = docs.get(hit.id)!;
      const metadata = chunk.metadata as Record<string, string | number | boolean>;
      candidates.set(hit.id, {
        chunkId: hit.id,
        text: chunk.document,
        source: String(metadata.source ?? ''),
        sourceType: String(metadata.sourceType ?? ''),
        title: String(metadata.title ?? ''),
        tags: String(metadata.tags ?? '').split(',').filter(Boolean),
        metadata: metadata as Record<string, string>,
        score: 0,
        denseScore: 0,
        lexicalScore: normalized,
      });
    }
  } catch (err) {
    console.warn('[RAG] Señal léxica no disponible; se usa solo la densa:', err);
  }

  // Orden y score salen de la misma fusión, para que la lista publicada no
  // quede desordenada respecto al porcentaje que muestra la UI. Después se
  // colapsan los títulos repetidos: el corpus de comunidad tiene preguntas
  // duplicadas que ocupaban varios puestos del top-K.
  const [denseWeight, lexicalWeight] = isLikelyEnglish(query)
    ? [DENSE_WEIGHT_EN, LEXICAL_WEIGHT_EN]
    : [DENSE_WEIGHT_ES, LEXICAL_WEIGHT_ES];
  const seenTitles = new Set<string>();
  const fused = [...candidates.values()]
    .map(candidate => ({
      candidate,
      score: denseWeight * candidate.denseScore + lexicalWeight * candidate.lexicalScore,
    }))
    .filter(entry => entry.score >= MIN_SCORE_THRESHOLD)
    .sort((a, b) => b.score - a.score)
    .filter(entry => {
      const key = (entry.candidate.title || entry.candidate.chunkId).trim().toLowerCase();
      if (seenTitles.has(key)) return false;
      seenTitles.add(key);
      return true;
    })
    .slice(0, topK * 2);

  if (useReranker && fused.length > 1) {
    try {
      const reranked = await rerankResults({
        query,
        documents: fused.map(({ candidate, score }) => ({
          id: candidate.chunkId,
          text: candidate.text,
          score,
          metadata: candidate.metadata,
        })),
        topK,
      });
      return reranked.map(r => ({
        chunkId: r.id,
        text: r.text,
        source: r.metadata?.source || '',
        sourceType: r.metadata?.sourceType || '',
        title: r.metadata?.title || '',
        tags: (r.metadata?.tags as string || '').split(',').filter(Boolean),
        metadata: r.metadata || {},
        score: r.rerankScore,
      }));
    } catch (err) {
      console.warn('[ReRanker] Failed, using original scores:', err);
    }
  }

  return fused.slice(0, topK).map(({ candidate, score }) => ({
    chunkId: candidate.chunkId,
    text: candidate.text,
    source: candidate.source,
    sourceType: candidate.sourceType,
    title: candidate.title,
    tags: candidate.tags,
    metadata: candidate.metadata,
    score,
  }));
}

export async function clearIndex(): Promise<void> {
  console.log('[ChromaDB] Clearing collection...');
  await resetCollection();
  corpusIndex = null;
  invalidateCorpusCache();
  console.log('[ChromaDB] Collection cleared.');
}

export { getCollectionStats };
