// scripts/test-ui-integration.ts
// Simula la integración UI ↔ Orchestrator (sin React, solo lógica)

import { AssistantOrchestrator } from '../src/assistant/orchestrator';

// Simulación del store (sin React)
const mockStore = {
  messages: [] as any[],
  currentSection: 'inicio',
  openPanels: [] as string[],
  isLoading: false,
};

function executeCommand(command: any) {
  console.log(`   🎯 Comando UI: ${command.action}`);
  if (command.target) console.log(`      Target: ${command.target}`);
  
  switch (command.action) {
    case 'navigate':
      mockStore.currentSection = command.target;
      console.log(`      → Sección actual: ${mockStore.currentSection}`);
      break;
    case 'open-panel':
      mockStore.openPanels.push(command.target);
      console.log(`      → Paneles abiertos: ${mockStore.openPanels.length}`);
      break;
    case 'show-results':
      console.log(`      → Resultados mostrados: ${command.params?.results?.length || 0}`);
      break;
  }
}

async function simulateUserQuery(query: string) {
  console.log(`\n💬 Usuario: "${query}"`);
  
  // 1. Agregar mensaje del usuario
  mockStore.messages.push({ role: 'user', content: query });
  mockStore.isLoading = true;
  
  // 2. Procesar con Orchestrator
  const orchestrator = new AssistantOrchestrator();
  const response = await orchestrator.processQuery(query);
  
  // 3. Ejecutar comandos
  console.log(`   🤖 Asistente: ${response.answer.substring(0, 100)}...`);
  console.log(`   📊 Fuentes: ${response.sources.length} | Intent: ${response.metadata.intent}`);
  
  for (const command of response.commands) {
    executeCommand(command);
  }
  
  // 4. Agregar respuesta
  mockStore.messages.push({ role: 'assistant', content: response.answer });
  mockStore.isLoading = false;
}

async function test() {
  console.log('🧪 Simulación de integración UI ↔ Orchestrator\n');
  console.log(`Estado inicial: sección=${mockStore.currentSection}, paneles=${mockStore.openPanels.length}`);
  
  await simulateUserQuery('¿qué es el bokashi?');
  await simulateUserQuery('mostrar cursos sobre suelos');
  await simulateUserQuery('¿cómo mejorar la microbiología del suelo?');
  
  console.log('\n📋 Estado final del store:');
  console.log(`   Mensajes: ${mockStore.messages.length}`);
  console.log(`   Sección actual: ${mockStore.currentSection}`);
  console.log(`   Paneles abiertos: ${mockStore.openPanels.length}`);
  console.log(`   Loading: ${mockStore.isLoading}`);
  
  console.log('\n🎉 Integración UI ↔ Orchestrator validada!');
}

test().catch(error => {
  console.error('❌ Error:', error);
  process.exit(1);
});
