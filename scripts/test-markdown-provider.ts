// scripts/test-markdown-provider.ts
// Script para probar el MarkdownProvider

import { MarkdownProvider } from '../src/providers/MarkdownProvider';

async function test() {
  console.log('🧪 Probando MarkdownProvider...\n');

  const provider = new MarkdownProvider();

  // Test 1: Healthcheck
  console.log('1️⃣  Healthcheck:');
  const healthy = await provider.healthcheck();
  console.log(`   ${healthy ? '✅ OK' : '❌ FAIL'}\n`);

  // Test 2: Listar todos los items
  console.log('2️⃣  Listar todos los items:');
  const allItems = await provider.list();
  console.log(`   Total: ${allItems.length} items`);
  console.log(`   Primeros 5:`);
  allItems.slice(0, 5).forEach(item => {
    console.log(`   - [${item.type}] ${item.title}`);
  });
  console.log();

  // Test 3: Buscar "suelo"
  console.log('3️⃣  Buscar "suelo":');
  const results = await provider.search('suelo', { limit: 5 });
  console.log(`   Encontrados: ${results.length} items`);
  results.forEach(item => {
    console.log(`   - ${item.title} (score: ${item.score})`);
    if (item.matches && item.matches.length > 0) {
      console.log(`     Matches: ${item.matches.slice(0, 2).join(', ')}`);
    }
  });
  console.log();

  // Test 4: Buscar "biofertilizante"
  console.log('4️⃣  Buscar "biofertilizante":');
  const results2 = await provider.search('biofertilizante', { limit: 3 });
  console.log(`   Encontrados: ${results2.length} items`);
  results2.forEach(item => {
    console.log(`   - ${item.title} (score: ${item.score})`);
  });
  console.log();

  // Test 5: Filtrar por tipo
  console.log('5️⃣  Filtrar por tipo "course":');
  const courses = await provider.list({ filters: { type: 'course' } });
  console.log(`   Cursos encontrados: ${courses.length}`);
  courses.slice(0, 3).forEach(item => {
    console.log(`   - ${item.title}`);
  });
  console.log();

  // Test 6: Obtener item por ID
  console.log('6️⃣  Obtener item por ID:');
  if (allItems.length > 0) {
    const firstId = allItems[0].id;
    const item = await provider.get(firstId);
    if (item) {
      console.log(`   ✅ ID: ${item.id}`);
      console.log(`   ✅ Título: ${item.title}`);
      console.log(`   ✅ Tipo: ${item.type}`);
      console.log(`   ✅ Contenido: ${item.content?.substring(0, 100)}...`);
    } else {
      console.log(`   ❌ No encontrado`);
    }
  }

  console.log('\n🎉 Pruebas completadas!');
}

test().catch(error => {
  console.error('❌ Error:', error);
  process.exit(1);
});
