// scripts/test-knowledge-engine.ts
// Prueba del Knowledge Engine (fusión de providers)

import { KnowledgeEngine } from '../src/knowledge/engine';

async function test() {
  console.log('🧪 Probando Knowledge Engine\n');

  const engine = new KnowledgeEngine();

  // Test 1: Healthcheck
  console.log('1️⃣  Healthcheck:');
  const healthy = await engine.healthcheck();
  console.log(`   ${healthy ? '✅ Todos los providers OK' : '❌ Algún provider falló'}\n`);

  // Test 2: Búsqueda semántica (debería encontrar resultados del RAG)
  console.log('2️⃣  Búsqueda semántica: "¿cómo mejorar la microbiología del suelo?"');
  const result1 = await engine.search('¿cómo mejorar la microbiología del suelo?', { limit: 5 });
  console.log(`   Resultados: ${result1.results.length}`);
  console.log(`   Providers usados: ${result1.providersUsed.join(', ')}`);
  console.log(`   Tiempo: ${result1.executionTime}ms`);
  result1.results.forEach((item, i) => {
    console.log(`   ${i + 1}. ${item.title} (score: ${item.score?.toFixed(3)}) [${item.metadata.source}]`);
  });
  console.log();

  // Test 3: Búsqueda por keyword (debería encontrar resultados del Markdown)
  console.log('3️⃣  Búsqueda por keyword: "Bokashi"');
  const result2 = await engine.search('Bokashi', { limit: 5 });
  console.log(`   Resultados: ${result2.results.length}`);
  console.log(`   Providers usados: ${result2.providersUsed.join(', ')}`);
  console.log(`   Tiempo: ${result2.executionTime}ms`);
  result2.results.forEach((item, i) => {
    console.log(`   ${i + 1}. ${item.title} (score: ${item.score?.toFixed(3)}) [${item.metadata.source}]`);
  });
  console.log();

  // Test 4: Búsqueda mixta (debería fusionar ambos providers)
  console.log('4️⃣  Búsqueda mixta: "suelo"');
  const result3 = await engine.search('suelo', { limit: 5 });
  console.log(`   Resultados: ${result3.results.length}`);
  console.log(`   Providers usados: ${result3.providersUsed.join(', ')}`);
  console.log(`   Tiempo: ${result3.executionTime}ms`);
  result3.results.forEach((item, i) => {
    console.log(`   ${i + 1}. ${item.title} (score: ${item.score?.toFixed(3)}) [${item.metadata.source}]`);
  });
  console.log();

  // Test 5: Info de providers
  console.log('5️⃣  Providers registrados:');
  const providers = engine.getProvidersInfo();
  providers.forEach(p => {
    console.log(`   - ${p.name}: ${p.healthy ? '✅' : '❌'}`);
  });

  console.log('\n🎉 Knowledge Engine funcionando correctamente!');
}

test().catch(error => {
  console.error('❌ Error:', error);
  process.exit(1);
});
