import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chunkAllContent, clearLibraryCache } from '../server/rag/chunker';
import { buildStoredMetadata } from '../server/rag/stored-metadata';
import { generateEmbedding } from '../server/rag/embeddings';
import type { RagChunk } from '../server/rag/types';

/**
 * Reconcilia `rag_data/vectors.json` con el chunker canónico sin reindexar todo.
 *
 * Un reindexado completo vacía y reconstruye la colección: si se corta, hay que
 * empezar de cero. Este comando deja el índice consistente en el menor tiempo
 * posible: retira los vectores que ya no existen y reembebe solo los fragmentos
 * ausentes o cuyo texto cambió. Es reanudable: si se interrumpe, el archivo
 * anterior queda intacto y la siguiente ejecución continúa donde quedó.
 *
 * Uso:
 *   npm run rag:reconcile            # aplica
 *   npm run rag:reconcile -- --dry-run
 *
 * Después de aplicarlo hay que reiniciar la API: `chroma-client` carga el
 * archivo en memoria al arrancar.
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const FILE = process.env.RAG_VECTORS_FILE || path.join(ROOT, 'rag_data/vectors.json');
const SAVE_EVERY = 100;

interface StoredVector {
  id: string;
  embedding: number[];
  text: string;
  metadata: Record<string, string | number | boolean>;
}

function toStoredVector(chunk: RagChunk, embedding: number[]): StoredVector {
  return {
    id: chunk.id,
    embedding,
    text: chunk.text,
    metadata: buildStoredMetadata(chunk),
  };
}

function writeVectors(vectors: StoredVector[]): void {
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(vectors), 'utf-8');
  fs.renameSync(tmp, FILE);
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');

  if (!fs.existsSync(FILE)) {
    console.error(`[rag:reconcile] no existe ${FILE}; usa npm run rag:reindex`);
    process.exit(1);
  }

  clearLibraryCache();
  const chunks = chunkAllContent();
  const vectors = JSON.parse(fs.readFileSync(FILE, 'utf-8')) as StoredVector[];
  const chunkById = new Map(chunks.map((chunk) => [chunk.id, chunk]));
  const vectorById = new Map(vectors.map((vector) => [vector.id, vector]));

  const kept = vectors.filter((vector) => chunkById.has(vector.id));
  const obsolete = vectors.length - kept.length;
  const pending = chunks.filter((chunk) => {
    const vector = vectorById.get(chunk.id);
    return !vector || vector.text !== chunk.text;
  });

  // F6.5: los metadatos también tienen que coincidir con el chunker. Refrescarlos
  // no exige reembeber: el embedding depende del texto, no de los metadatos.
  let staleMeta = 0;
  for (const vector of kept) {
    const expected = buildStoredMetadata(chunkById.get(vector.id)!);
    if (JSON.stringify(vector.metadata) !== JSON.stringify(expected)) {
      vector.metadata = expected;
      staleMeta += 1;
    }
  }

  console.log(`[rag:reconcile] chunks canonicos: ${chunks.length}`);
  console.log(`[rag:reconcile] vectores actuales: ${vectors.length}`);
  console.log(`[rag:reconcile] obsoletos a retirar: ${obsolete}`);
  console.log(`[rag:reconcile] faltantes o con texto cambiado: ${pending.length}`);
  console.log(`[rag:reconcile] metadatos desfasados: ${staleMeta}`);

  if (dryRun) {
    for (const chunk of pending.slice(0, 10)) console.log(`  pendiente: ${chunk.id}`);
    if (pending.length > 10) console.log(`  ... y ${pending.length - 10} mas`);
    if (staleMeta > 0) console.log(`  metadatos desfasados: ${staleMeta} (se refrescan sin reembeber)`);
    console.log('[rag:reconcile] dry-run: no se escribio nada');
    return;
  }

  let done = 0;
  for (const chunk of pending) {
    const embedding = await generateEmbedding(chunk.embeddingText || chunk.text, 'passage');
    const entry = toStoredVector(chunk, embedding);
    const index = kept.findIndex((vector) => vector.id === chunk.id);
    if (index >= 0) kept[index] = entry;
    else kept.push(entry);

    done += 1;
    if (done % SAVE_EVERY === 0) {
      writeVectors(kept);
      console.log(`[rag:reconcile] guardado parcial: ${done}/${pending.length}`);
    }
  }

  writeVectors(kept);
  console.log(
    `[rag:reconcile] listo: ${kept.length} vectores (${done} reembebidos, ${obsolete} retirados, ${staleMeta} metadatos)`,
  );
}

main().catch((error) => {
  console.error('[rag:reconcile] error:', error);
  process.exit(1);
});
