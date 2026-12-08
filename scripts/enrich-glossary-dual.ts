import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const API_KEY = process.env.DEEPSEEK_API_KEY;
const API_URL = 'https://api.deepseek.com/chat/completions';

interface GlossaryEntry {
  termino: string;
  definicion: string;
}

interface GlossaryTerm {
  id: string;
  title: string;
  definition: string;
}

interface EnrichedTerm extends GlossaryTerm {
  simple_definition: string;
  technical_definition: string;
  key_concepts: Array<{ term: string; id: string }>;
  difficulty: 'básico' | 'intermedio' | 'avanzado';
  route: {
    number: number;
    name: string;
    module: string;
    moduleName: string;
  };
}

// Detectar tipo de entrada por longitud
function detectEntryType(term: GlossaryTerm): 'scientific' | 'traditional' {
  return term.definition.length > 500 ? 'scientific' : 'traditional';
}

async function enrichScientificEntry(term: GlossaryTerm): Promise<Partial<EnrichedTerm>> {
  // Para entradas científicas largas: generar definición simple
  const prompt = `
Eres un experto en agricultura regenerativa y divulgación científica.

Término científico: "${term.title}"
Definición técnica actual (truncada a 2000 chars): "${term.definition.substring(0, 2000)}..."

Tu tarea:
1. Escribe una definición SIMPLE (2-3 frases) como si se la explicaras a un agricultor principiante. Usa analogías de la naturaleza.
2. Extrae 3-5 conceptos técnicos clave mencionados en la definición que un principiante no conocería.
3. Asigna nivel: avanzado (ya es contenido experto)
4. Asigna ruta (1-7) basada en el tema

Responde SOLO en JSON:
{
  "simple_definition": "...",
  "technical_definition": "${term.definition.substring(0, 2000)}",
  "key_concepts": [
    { "term": "Concepto técnico", "id": "glosario:concepto-id" }
  ],
  "difficulty": "avanzado",
  "route": {
    "number": 5,
    "name": "Biotecnología Agrícola",
    "module": "5.2",
    "moduleName": "Genómica y Biotecnología"
  }
}
`;

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${API_KEY}` },
    body: JSON.stringify({
      model: 'deepseek-v4-flash',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 2048,
    }),
  });

  const data = await response.json();
  if (!data.choices?.[0]?.message?.content) {
    console.error(`     ⚠️ Respuesta API: ${JSON.stringify(data).substring(0, 300)}`);
    throw new Error(`Respuesta vacía para ${term.title}`);
  }
  const content = data.choices?.[0]?.message?.content || data.choices?.[0]?.message?.reasoning_content || '';
  const jsonStr = content.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
  const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
  
  if (!jsonMatch) throw new Error(`No JSON en: ${content.substring(0, 200)}`);
  
  return JSON.parse(jsonMatch[0].replace(/,(\s*[}\]])/g, '$1'));
}

async function enrichTraditionalEntry(term: GlossaryTerm): Promise<Partial<EnrichedTerm>> {
  // Para entradas tradicionales cortas: expandir y conectar
  const prompt = `
Eres un experto en agricultura regenerativa.

Término básico: "${term.title}"
Definición actual (corta): "${term.definition}"

Tu tarea:
1. Mantén la definición simple actual (ya es buena para principiantes)
2. Expande con una explicación técnica más profunda (3-5 frases) para usuarios avanzados
3. Identifica 3-5 conceptos relacionados en el glosario (otros términos que podrían existir)
4. Asigna nivel: básico o intermedio
5. Asigna ruta (1-7) basada en el tema

Responde SOLO en JSON:
{
  "simple_definition": "${term.definition}",
  "technical_definition": "...",
  "key_concepts": [
    { "term": "Término relacionado", "id": "glosario:termino-id" }
  ],
  "difficulty": "básico",
  "route": {
    "number": 1,
    "name": "Fundamentos",
    "module": "1.2",
    "moduleName": "El Suelo como Ser Vivo"
  }
}
`;

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${API_KEY}` },
    body: JSON.stringify({
      model: 'deepseek-v4-flash',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 2048,
    }),
  });

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || data.choices?.[0]?.message?.reasoning_content || '';
  if (!content) {
    console.error(`     ⚠️ Respuesta API: ${JSON.stringify(data).substring(0, 300)}`);
    throw new Error(`Respuesta vacía para ${term.title}`);
  }
  const jsonStr = content.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
  const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
  
  if (!jsonMatch) throw new Error(`No JSON en: ${content.substring(0, 200)}`);
  
  return JSON.parse(jsonMatch[0].replace(/,(\s*[}\]])/g, '$1'));
}

async function main() {
  const glossaryPath = path.join(__dirname, '../library/metadata/glosario-completo.json');
  const raw: GlossaryEntry[] = JSON.parse(fs.readFileSync(glossaryPath, 'utf-8'));
  const glossary: GlossaryTerm[] = raw.map(e => ({
    id: `glosario:${e.termino.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')}`,
    title: e.termino,
    definition: e.definicion,
  }));
  
  console.log(`📊 Total términos: ${glossary.length}`);
  
  const scientific = glossary.filter(t => detectEntryType(t) === 'scientific');
  const traditional = glossary.filter(t => detectEntryType(t) === 'traditional');
  
  console.log(`🔬 Entradas científicas (largas): ${scientific.length}`);
  console.log(`📚 Entradas tradicionales (cortas): ${traditional.length}`);
  
  // Procesar lote de prueba: 5 científicas + 5 tradicionales
  const batch = [...scientific.slice(0, 5), ...traditional.slice(0, 5)];
  
  console.log(`\n🔄 Procesando ${batch.length} términos de prueba...\n`);
  
  const enriched: EnrichedTerm[] = [];
  
  for (const term of batch) {
    const type = detectEntryType(term);
    console.log(`  ${type === 'scientific' ? '🔬' : '📚'} ${term.title}...`);
    
    try {
      const enrichment = type === 'scientific' 
        ? await enrichScientificEntry(term)
        : await enrichTraditionalEntry(term);
      
      enriched.push({ ...term, ...enrichment } as EnrichedTerm);
      console.log(`     ✅ ${enrichment.difficulty} | Ruta ${enrichment.route.name}`);
    } catch (error) {
      console.error(`     ❌ ${error.message}`);
    }
  }
  
  const outputPath = path.join(__dirname, '../library/metadata/glosario-enriquecido.json');
  fs.writeFileSync(outputPath, JSON.stringify(enriched, null, 2));
  
  console.log(`\n✅ ${enriched.length} términos enriquecidos guardados`);
}

main().catch(console.error);
