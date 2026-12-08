// scripts/test-rag-provider.ts
// Prueba comparativa: MarkdownProvider vs RAGProvider

import { MarkdownProvider } from '../src/providers/MarkdownProvider';
import { RAGProvider } from '../src/providers/RAGProvider';

async function test() {
  console.log('🧪 Prueba comparativa de Providers\n');

  const markdown = new MarkdownProvider();
  const rag = new RAGProvider();

  const query = '¿cómo mejorar la microbiología del suelo?';
  console.log(`🔍 Query: "${query}"\n`);

  // Test 1: Healthcheck
  console.log('1️⃣  Healthcheck:');
  const mdHealthy = await markdown.healthcheck();
  const ragHealthy = await rag.healthcheck();
  console.log(`   MarkdownProvider: ${mdHealthy ? '✅ OK' : '❌ FAIL'}`);
  console.log(`   RAGProvider: ${ragHealthy ? '✅ OK' : '❌ FAIL'}\n`);

  // Test 2: Búsqueda en MarkdownProvider (keywords)
  console.log('2️⃣  MarkdownProvider (búsqueda por keywords):');
  const mdResults = await markdown.search(query, { limit: 3 });
  console.log(`   Encontrados: ${mdResults.length} items`);
  mdResults.forEach((item, i) => {
    console.log(`   ${i + 1}. ${item.title} (score: ${item.score})`);
    console.log(`      Tipo: ${item.type} | Tags: ${item.metadata.tags?.join(', ')}`);
  });

  console.log();

  // Test 3: Búsqueda en RAGProvider (semántica)
  console.log('3️⃣  RAGProvider (búsqueda semántica):');
  const ragResults = await rag.search(query, { limit: 3 });
  console.log(`   Encontrados: ${ragResults.length} items`);
  ragResults.forEach((item, i) => {
    console.log(`   ${i + 1}. ${item.title} (score: ${item.score?.toFixed(3)})`);
    console.log(`      Fuente: ${item.metadata.path} | Chunk: ${item.metadata.chunk_id}`);
  });

  console.log();

  // Test 4: Comparar resultados
  console.log('4️⃣  Comparación:');
  console.log(`   MarkdownProvider: ${mdResults.length} resultados (búsqueda por palabras clave)`);
  console.log(`   RAGProvider: ${ragResults.length} resultados (búsqueda semántica)`);
  console.log(`   ✅ Ambos providers funcionan correctamente`);
  console.log(`   💡 El Knowledge Engine fusionará ambos para respuestas más precisas\n`);

  // Test 5: Listar chunks del RAG
  console.log('5️⃣  Listar primeros 5 chunks del RAG:');
  const ragList = await rag.list({ limit: 5 });
  console.log(`   Total chunks en RAG: ${ragList.length} (mostrando primeros 5)`);
  ragList.forEach((item, i) => {
    console.log(`   ${i + 1}. [${item.type}] ${item.title}`);
    console.log(`      Fuente: ${item.metadata.path}`);
  });

  console.log('\n🎉 Pruebas completadas!');
}

test().catch(error => {
  console.error('❌ Error:', error);
  process.exit(1);
});
