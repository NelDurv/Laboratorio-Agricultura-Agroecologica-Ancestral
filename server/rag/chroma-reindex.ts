import { chunkAllContent, clearLibraryCache } from './chunker';
import { indexChunks, getCollectionStats } from './chroma';
import { clearIndex } from './chroma';

async function main() {
  console.log('🚀 Reindexado completo con ChromaDB...');

  try {
    await clearIndex();
    console.log('[ChromaDB] Generando chunks...');
    clearLibraryCache();
    const chunks = chunkAllContent();
    console.log(`[ChromaDB] Generados ${chunks.length} chunks. Indexando...`);

    const indexed = await indexChunks(chunks);
    const stats = await getCollectionStats();

    console.log(`\n🎉 Reindexado completado!`);
    console.log(`📊 Total chunks procesados: ${chunks.length}`);
    console.log(`📊 Total vectores indexados: ${indexed}`);
    console.log(`📊 Colección: "${stats.name}" (${stats.count} vectores)`);
  } catch (error) {
    console.error('❌ Error en reindexado:', error);
    process.exit(1);
  }
}

main();