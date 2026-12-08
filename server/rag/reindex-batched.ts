import fs from 'fs';
import { chunkAllContent, clearLibraryCache } from './chunker';
import { addDocuments, getCollectionStats, resetCollection } from './chroma-client';
import { generateEmbedding } from './embeddings';
import { planResume, type ReindexProgress } from './reindex-progress';

const BATCH_SIZE = 50;
const PROGRESS_FILE = 'rag_data/reindex-progress.json';

type Progress = ReindexProgress;

function loadProgress(): Progress | null {
  try {
    if (fs.existsSync(PROGRESS_FILE)) {
      return JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf-8'));
    }
  } catch {}
  return null;
}

function saveProgress(p: Progress): void {
  const dir = 'rag_data';
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(PROGRESS_FILE, JSON.stringify(p, null, 2));
}

async function main() {
  console.log('🚀 Reindexado por lotes (resumible)...\n');

  const progress = loadProgress();
  clearLibraryCache();
  const chunks = chunkAllContent();
  const totalChunks = chunks.length;
  console.log(`📦 Total chunks: ${totalChunks}`);

  // N-36: la decisión de reanudar se toma una sola vez y con índices absolutos.
  // Antes se recortaba `chunks` y luego se sumaba `progress.processed` al
  // progreso guardado, contando dos veces y corrompiendo el archivo.
  const plan = planResume(totalChunks, progress);

  if (plan.resume) {
    console.log(`🔄 Reanudando desde chunk ${plan.startAt}/${totalChunks}...`);
  } else {
    if (plan.reason === 'corpus-changed') {
      console.warn('[Reindex] El corpus cambió desde la última ejecución: se reinicia.');
    } else if (plan.reason === 'out-of-range' || plan.reason === 'invalid-progress') {
      console.warn(`[Reindex] Progreso inválido (${plan.reason}): se reinicia.`);
    }
    await resetCollection();
    console.log('[ChromaDB] Colección limpiada.');
  }

  const startedAt = plan.resume && progress ? progress.startedAt : new Date().toISOString();
  const startAt = plan.startAt;
  const pending = totalChunks - startAt;
  let processed = startAt;
  const startTime = Date.now();

  for (let i = 0; i < pending; i += BATCH_SIZE) {
    const offset = startAt + i;
    const batch = chunks.slice(offset, offset + BATCH_SIZE);
    const batchNum = Math.floor(offset / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(totalChunks / BATCH_SIZE);

    console.log(`\n📦 Lote ${batchNum}/${totalBatches} (${batch.length} chunks)...`);

    const docs = await Promise.all(
      batch.map(async (chunk) => {
        const textToEmbed = chunk.embeddingText || chunk.text;
        const embedding = await generateEmbedding(textToEmbed);
        return {
          id: chunk.id,
          embedding,
          document: chunk.text,
          metadata: {
            source: chunk.source,
            sourceType: chunk.sourceType,
            title: chunk.title,
            tags: chunk.tags.join(','),
            fullText: chunk.text,
            ...Object.fromEntries(
              Object.entries(chunk.metadata).filter(([k]) => k !== 'fullText')
            ),
          },
        };
      })
    );

    await addDocuments(docs);
    processed += batch.length;

    const elapsed = (Date.now() - startTime) / 1000;
    const rate = processed / elapsed;
    const eta = (totalChunks - processed) / rate;
    console.log(`   ✅ ${processed}/${totalChunks} (${(processed / totalChunks * 100).toFixed(1)}%) | ${rate.toFixed(1)} chunk/s | ETA: ${(eta / 60).toFixed(1)} min`);

    saveProgress({
      totalChunks,
      processed,
      batchIndex: batchNum,
      startedAt,
    });
  }

  const stats = await getCollectionStats();
  console.log(`\n🎉 Reindexado completado!`);
  console.log(`📊 ${stats.count} vectores en "${stats.name}"`);

  // Limpiar progreso
  if (fs.existsSync(PROGRESS_FILE)) fs.unlinkSync(PROGRESS_FILE);
}

main().catch(console.error);
