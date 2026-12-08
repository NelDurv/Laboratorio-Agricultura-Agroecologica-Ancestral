import { AssistantOrchestrator } from './src/assistant/orchestrator.js';

async function test() {
  console.log('Creating orchestrator...');
  const orchestrator = new AssistantOrchestrator();
  console.log('Orchestrator created');
  
  const result = await orchestrator.processQuery('que es compostaje');
  console.log('Result:', JSON.stringify(result, null, 2));
}

test().catch(e => console.error(e));