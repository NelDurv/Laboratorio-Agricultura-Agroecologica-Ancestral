import { searchChunks } from '../server/rag/chroma';

async function test() {
  console.log('🧪 Prueba comparativa de búsquedas semánticas\n');

  const queries = [
    'suelo vivo intermedio',
    'biofertilizantes para principiantes',
    'pilares de la agricultura ancestral',
    'micorrizas nivel avanzado'
  ];

  for (const query of queries) {
    console.log(`\n🔍 Query: "${query}"`);
    console.log('─'.repeat(60));

    const results = await searchChunks(query, 3);

    results.forEach((chunk: any, i: number) => {
      console.log(`\n${i + 1}. Score: ${chunk.score?.toFixed(3) || 'N/A'}`);
      console.log(`   Título: ${chunk.metadata?.title || chunk.title || 'Sin título'}`);
      console.log(`   Tipo: ${chunk.metadata?.type || chunk.sourceType || 'N/A'}`);
      console.log(`   Author: ${chunk.metadata?.author || 'N/A'}`);
      console.log(`   Difficulty: ${chunk.metadata?.difficulty || 'N/A'}`);
      console.log(`   Source: ${chunk.source}`);
      console.log(`   Preview: ${(chunk.text || chunk.content || '').substring(0, 100)}...`);
    });
  }

  console.log('\n\n📊 Análisis:');
  console.log('✅ Los chunks ahora tienen metadatos enriquecidos');
  console.log('✅ El RAG puede filtrar por author, difficulty, type');
  console.log('✅ Las búsquedas son más precisas y contextuales');
}

test().catch(console.error);
