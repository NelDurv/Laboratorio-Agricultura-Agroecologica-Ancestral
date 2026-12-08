import { AssistantOrchestrator } from '../src/assistant/orchestrator';

async function test() {
  console.log('🧪 Probando Assistant Orchestrator\n');
  const asst = new AssistantOrchestrator();

  const queries = [
    '¿qué es el Bokashi?',
    '¿cómo mejorar el suelo?',
    'mostrar cursos disponibles',
    'buscar fertilizantes orgánicos',
  ];

  for (const query of queries) {
    console.log(`🔍 "${query}"`);
    const r = await asst.processQuery(query);
    console.log(`   Intent: ${r.metadata.intent}`);
    console.log(`   Sources: ${r.sources.length}`);
    console.log(`   Commands: ${r.commands.length}`);
    console.log(`   Time: ${r.metadata.executionTime}ms`);
    console.log(`   Answer: ${r.answer.substring(0, 150)}...\n`);
  }

  console.log('🎉 Orchestrator OK');
}

test().catch(console.error);
