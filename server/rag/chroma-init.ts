import { getCollection, getCollectionStats, resetCollection } from './chroma-client';

async function main() {
  console.log('🚀 Inicializando ChromaDB...');

  try {
    await resetCollection();
    const stats = await getCollectionStats();
    console.log(`✅ ChromaDB inicializado. Colección: "${stats.name}" (${stats.count} vectores)`);
  } catch (error) {
    console.error('❌ Error inicializando ChromaDB:', error);
    process.exit(1);
  }
}

main();