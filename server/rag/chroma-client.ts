import { ChromaClient, Collection } from 'chromadb';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { cosineSimilarity } from './similarity';
import { CHROMA_TIMEOUT_MS, withTimeout } from './timeout';
import { recordChromaAvailable, recordChromaFallback, type ChromaFallbackReason } from './telemetry';

const CHROMA_URL = process.env.CHROMA_URL || 'http://localhost:8000';
const COLLECTION_NAME = 'agricultura-antigua';
const FALLBACK_FILE = join(process.cwd(), 'rag_data', 'vectors.json');

let client: ChromaClient | null = null;
let collection: Collection | null = null;
let useFallback = false;
let fallbackVectors: any[] = [];

function loadFallback(): void {
  if (existsSync(FALLBACK_FILE)) {
    try {
      fallbackVectors = JSON.parse(readFileSync(FALLBACK_FILE, 'utf-8'));
      console.log(`[ChromaDB] Fallback loaded: ${fallbackVectors.length} vectors from JSON`);
    } catch {
      fallbackVectors = [];
    }
  }
}

function saveFallback(): void {
  const dir = join(process.cwd(), 'rag_data');
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(FALLBACK_FILE, JSON.stringify(fallbackVectors), 'utf-8');
}

/**
 * Activa el modo JSON y deja rastro (B-05). Antes cada caída se resolvía con un
 * `console.log` y una petición posterior volvía a intentar Chroma.
 */
function activateFallback(reason: ChromaFallbackReason, error?: unknown): void {
  if (!useFallback) {
    useFallback = true;
    collection = null;
    loadFallback();
  }
  recordChromaFallback(reason, error instanceof Error ? error.message : String(error ?? ''));
}

async function tryChroma(): Promise<boolean> {
  if (useFallback) return false;
  try {
    const c = new ChromaClient({ path: CHROMA_URL });
    await withTimeout('chroma.heartbeat', () => c.heartbeat(), CHROMA_TIMEOUT_MS);
    client = c;
    recordChromaAvailable();
    return true;
  } catch (err) {
    activateFallback('heartbeat', err);
    return false;
  }
}

export async function getChromaClient(): Promise<ChromaClient> {
  if (!client && !useFallback) {
    await tryChroma();
  }
  if (useFallback) throw new Error('Using fallback mode');
  return client!;
}

export async function getCollection(): Promise<Collection> {
  if (!collection && !useFallback) {
    const c = await getChromaClient();
    try {
      collection = await withTimeout(
        'chroma.getCollection',
        () => c.getCollection({ name: COLLECTION_NAME }),
        CHROMA_TIMEOUT_MS,
      );
    } catch {
      collection = await withTimeout(
        'chroma.createCollection',
        () => c.createCollection({ name: COLLECTION_NAME, metadata: { 'hnsw:space': 'cosine' } }),
        CHROMA_TIMEOUT_MS,
      );
    }
  }
  if (useFallback) throw new Error('Using fallback mode');
  return collection!;
}

export async function resetCollection(): Promise<void> {
  invalidateCorpusCache();
  const available = await tryChroma();
  if (available) {
    const c = await getChromaClient();
    try {
      await withTimeout(
        'chroma.deleteCollection',
        () => c.deleteCollection({ name: COLLECTION_NAME }),
        CHROMA_TIMEOUT_MS,
      );
    } catch {}
    collection = await withTimeout(
      'chroma.createCollection',
      () => c.createCollection({ name: COLLECTION_NAME, metadata: { 'hnsw:space': 'cosine' } }),
      CHROMA_TIMEOUT_MS,
    );
  } else {
    fallbackVectors = [];
    saveFallback();
  }
}

export async function getCollectionStats(): Promise<{ count: number; name: string }> {
  const available = await tryChroma();
  if (available) {
    try {
      const coll = await getCollection();
      const count = await withTimeout('chroma.count', () => coll.count(), CHROMA_TIMEOUT_MS);
      return { count, name: COLLECTION_NAME };
    } catch (err) {
      // Chroma respondió al heartbeat pero se cayó al contar: degradar sin 500.
      activateFallback('count', err);
    }
  }
  return { count: fallbackVectors.length, name: COLLECTION_NAME + '-fallback' };
}

export interface ChromaDocument {
  id: string;
  embedding: number[];
  document: string;
  metadata: Record<string, string | number | boolean>;
}

export interface CorpusChunk {
  id: string;
  document: string;
  metadata: Record<string, string | number | boolean>;
}

let corpusCache: CorpusChunk[] | null = null;

/**
 * Corpus completo (id, texto y metadatos) para la recuperación léxica.
 * Se cachea porque BM25 necesita todos los documentos; en Chroma se pide una
 * sola vez y en fallback se reutiliza `vectors.json`.
 */
export async function getAllChunks(): Promise<CorpusChunk[]> {
  if (corpusCache) return corpusCache;

  const available = await tryChroma();
  if (available) {
    try {
      const coll = await getCollection();
      const result = await withTimeout(
        'chroma.get',
        () => coll.get({ include: ['documents', 'metadatas'] }),
        CHROMA_TIMEOUT_MS,
      );
      const documents = (result.documents ?? []) as (string | null)[];
      const metadatas = (result.metadatas ?? []) as Record<string, string | number | boolean>[];
      const ids = (result.ids ?? []) as string[];

      corpusCache = ids.map((id, i) => ({
        id,
        document: documents[i] ?? '',
        metadata: metadatas[i] ?? {},
      }));
      return corpusCache;
    } catch (err) {
      // Si no se puede leer el corpus, la búsqueda sigue con la señal densa.
      activateFallback('collection', err);
    }
  }

  corpusCache = fallbackVectors.map(v => ({
    id: v.id,
    document: v.text,
    metadata: v.metadata ?? {},
  }));
  return corpusCache;
}

/** Invalida el corpus en caché tras reindexar o vaciar la colección. */
export function invalidateCorpusCache(): void {
  corpusCache = null;
}


export async function addDocuments(docs: ChromaDocument[]): Promise<void> {
  if (docs.length === 0) return;
  invalidateCorpusCache();

  const available = await tryChroma();
  if (available) {
    try {
      const coll = await getCollection();
      await withTimeout(
        'chroma.add',
        () => coll.add({
          ids: docs.map(d => d.id),
          embeddings: docs.map(d => d.embedding),
          documents: docs.map(d => d.document),
          metadatas: docs.map(d => d.metadata),
        }),
        CHROMA_TIMEOUT_MS,
      );
      return;
    } catch (err) {
      // Si falla la escritura, los documentos van al JSON para no perderlos.
      activateFallback('add', err);
    }
  }

  for (const doc of docs) {
    const idx = fallbackVectors.findIndex(v => v.id === doc.id);
    const entry = {
      id: doc.id,
      embedding: doc.embedding,
      text: doc.document,
      metadata: doc.metadata,
    };
    if (idx >= 0) fallbackVectors[idx] = entry;
    else fallbackVectors.push(entry);
  }
  saveFallback();
}

export interface SearchOptions {
  queryEmbedding: number[];
  topK?: number;
  typeFilter?: string;
  tagFilter?: string[];
}

export async function searchDocuments(opts: SearchOptions): Promise<Array<{
  id: string;
  document: string;
  metadata: Record<string, string | number | boolean>;
  distance: number;
}>> {
  const { queryEmbedding, topK = 10, typeFilter, tagFilter } = opts;

  const available = await tryChroma();
  if (available) {
    try {
      const coll = await getCollection();
      const where: Record<string, any> = {};
      if (typeFilter) where.sourceType = { $eq: typeFilter };
      if (tagFilter && tagFilter.length > 0) {
        where.tags = { $contains: tagFilter[0] };
      }

      const results = await withTimeout(
        'chroma.query',
        () => coll.query({
          queryEmbeddings: [queryEmbedding],
          nResults: topK,
          where: Object.keys(where).length > 0 ? where : undefined,
          include: ['documents', 'metadatas', 'distances'],
        }),
        CHROMA_TIMEOUT_MS,
      );

      const out: Array<{ id: string; document: string; metadata: Record<string, string | number | boolean>; distance: number }> = [];
      if (results.ids && results.ids[0]) {
        for (let i = 0; i < results.ids[0].length; i++) {
          out.push({
            id: results.ids[0][i],
            document: results.documents[0][i],
            metadata: results.metadatas[0][i] as Record<string, string | number | boolean>,
            distance: results.distances[0][i],
          });
        }
      }
      return out;
    } catch (err) {
      // Un timeout o un 500 de `query` ya no rompe la búsqueda: se responde con
      // el índice JSON y el resto del proceso sigue vivo (B-05).
      activateFallback('query', err);
    }
  }

  return searchFallbackVectors(opts);
}

/** Búsqueda lineal sobre `rag_data/vectors.json`. */
function searchFallbackVectors(opts: SearchOptions): Array<{
  id: string;
  document: string;
  metadata: Record<string, string | number | boolean>;
  distance: number;
}> {
  const { queryEmbedding, topK = 10, typeFilter, tagFilter } = opts;

  let scored = fallbackVectors.map(vec => ({
    ...vec,
    score: cosineSimilarity(queryEmbedding, vec.embedding),
  }));

  if (typeFilter) {
    scored = scored.filter(v => v.metadata.sourceType === typeFilter);
  }
  if (tagFilter && tagFilter.length > 0) {
    scored = scored.filter(v => {
      const tags = (v.metadata.tags as string || '').split(',').filter(Boolean);
      return tagFilter.some(t => tags.includes(t));
    });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK).map(v => ({
    id: v.id,
    document: v.text,
    metadata: v.metadata,
    distance: 1 - v.score,
  }));
}