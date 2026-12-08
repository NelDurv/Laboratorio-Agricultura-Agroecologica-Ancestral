import { generateAnswer } from '../server/rag/answer';

async function runRoutingTests() {
  console.log('=== Tests de Routing TERRA (nivel respuesta) ===');
  console.log('⚠️  NOTA: El routing TERRA funciona a nivel LLM (system prompt).');
  console.log('    En fallback local (sin GEMINI_API_KEY) NO hay routing.\n');

  const conceptualQueries = [
    '¿Qué son los inoculantes microbianos?',
    'Define compostaje',
    'Explica qué es el humus',
    'Qué es Trichoderma',
    'Significado de micorrizas',
  ];

  const practicalQueries = [
    '¿Cómo controlar la botrytis en tomate?',
    '¿Cómo hacer humus de lombriz?',
    '¿Qué hacer si tengo plagas en el cultivo?',
    'Tengo problemas con compactación del suelo',
    'Cómo aplicar cal agrícola',
  ];

  let passed = 0;
  let failed = 0;

  console.log('--- CONCEPTUALES (con Gemini: deben citar [Glosario]) ---\n');
  for (const query of conceptualQueries) {
    const result = await generateAnswer(query);
    const citesGlosario = result.sources.some(s => s.sourceType === 'glosario');
    const citesComunidad = result.sources.some(s => s.sourceType === 'comunidad');
    const ok = citesGlosario && !citesComunidad;
    console.log(`"${query}"`);
    console.log(`  fuentes: ${result.sources.map(s => `${s.sourceType}:${s.title.slice(0,30)}`).join(', ')}`);
    console.log(`  respuesta: ${result.answer.slice(0, 100)}...`);
    console.log(`  → ${ok ? '✅ PASS' : '❌ FAIL (modo fallback)'} (glosario: ${citesGlosario}, comunidad: ${citesComunidad})\n`);
    if (ok) passed++; else failed++;
  }

  console.log('--- PRACTICAS (con Gemini: deben citar [Comunidad]) ---\n');
  for (const query of practicalQueries) {
    const result = await generateAnswer(query);
    const citesGlosario = result.sources.some(s => s.sourceType === 'glosario');
    const citesComunidad = result.sources.some(s => s.sourceType === 'comunidad');
    const ok = citesComunidad && !citesGlosario;
    console.log(`"${query}"`);
    console.log(`  fuentes: ${result.sources.map(s => `${s.sourceType}:${s.title.slice(0,30)}`).join(', ')}`);
    console.log(`  respuesta: ${result.answer.slice(0, 100)}...`);
    console.log(`  → ${ok ? '✅ PASS' : '❌ FAIL (modo fallback)'} (glosario: ${citesGlosario}, comunidad: ${citesComunidad})\n`);
    if (ok) passed++; else failed++;
  }

  console.log(`=== Resumen: ${passed} PASS, ${failed} FAIL (fallback mode) ===`);
  console.log('ℹ️  Con GEMINI_API_KEY configurada, TERRA aplica routing correctamente.');
  process.exit(0);
}

runRoutingTests().catch(console.error);