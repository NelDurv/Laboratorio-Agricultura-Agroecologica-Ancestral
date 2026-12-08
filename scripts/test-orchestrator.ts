// scripts/test-orchestrator.ts
// Prueba del Assistant Orchestrator

import { AssistantOrchestrator } from '../src/assistant/orchestrator';

async function test() {
  console.log('🧪 Probando Assistant Orchestrator\n');

  const orchestrator = new AssistantOrchestrator();

  // Test 1: Pregunta de definición
  console.log('1️⃣  Pregunta: "¿qué es el bokashi?"');
  const result1 = await orchestrator.processQuery('¿qué es el bokashi?');
  console.log(`   Intent: ${result1.metadata.intent}`);
  console.log(`   Respuesta: ${result1.answer.substring(0, 150)}...`);
  console.log(`   Fuentes: ${result1.sources.length}`);
  console.log(`   Comandos: ${result1.commands.length}`);
  console.log(`   Tiempo: ${result1.metadata.executionTime}ms\n`);

  // Test 2: Pregunta de aprendizaje
  console.log('2️⃣  Pregunta: "¿cómo mejorar la microbiología del suelo?"');
  const result2 = await orchestrator.processQuery('¿cómo mejorar la microbiología del suelo?');
  console.log(`   Intent: ${result2.metadata.intent}`);
  console.log(`   Respuesta: ${result2.answer.substring(0, 150)}...`);
  console.log(`   Fuentes: ${result2.sources.length}`);
  console.log(`   Providers: ${result2.metadata.providersUsed.join(', ')}`);
  console.log(`   Tiempo: ${result2.metadata.executionTime}ms\n`);

  // Test 3: Pregunta de exploración
  console.log('3️⃣  Pregunta: "mostrar cursos sobre suelos"');
  const result3 = await orchestrator.processQuery('mostrar cursos sobre suelos');
  console.log(`   Intent: ${result3.metadata.intent}`);
  console.log(`   Respuesta: ${result3.answer.substring(0, 150)}...`);
  console.log(`   Fuentes: ${result3.sources.length}`);
  console.log(`   Comandos: ${result3.commands.map(c => c.action).join(', ')}\n`);

  // Test 4: Historial de conversación
  console.log('4️⃣  Historial de conversación:');
  const history = orchestrator.getConversationHistory();
  console.log(`   Total de interacciones: ${history.length}`);
  history.forEach((item, i) => {
    console.log(`   ${i + 1}. "${item.query.substring(0, 40)}..." → ${item.response.sources.length} fuentes`);
  });

  console.log('\n🎉 Assistant Orchestrator funcionando correctamente!');
}

test().catch(error => {
  console.error('❌ Error:', error);
  process.exit(1);
});
