import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Fix para ESM en tsx
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuración desde variables de entorno
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEEPSEEK_URL = 'https://api.deepseek.com/v1/chat/completions';

interface EnrichmentConfig {
  batchSize: number;
  concurrency: number;
  resumeFrom: number;
  checkpointFile: string;
  delayMs: number;
}

interface Checkpoint {
  processedCount: number;
  enrichedTerms: any[];
  lastSavedAt: string;
}

// Rutas de archivos
const INPUT_FILE = path.join(__dirname, '../library/metadata/glosario-completo.json');
const OUTPUT_FILE = path.join(__dirname, '../library/metadata/glosario-enriquecido-full.json');
const CHECKPOINT_FILE = path.join(__dirname, '../enrichment-checkpoint.json');

// Prompts
function buildScientificPrompt(term: any): string {
  return `Eres un experto en agricultura regenerativa y divulgación científica.
Término científico: "${term.title}"
Definición técnica actual (truncada): "${term.definition.substring(0, 2000)}..."

Tu tarea:
1. Escribe una definición SIMPLE (2-3 frases) como si se la explicaras a un agricultor principiante. Usa analogías de la naturaleza.
2. Mantén la definición técnica completa (puedes resumirla ligeramente si es muy larga, pero mantén el rigor).
3. Extrae 3-5 conceptos técnicos clave mencionados que un principiante no conocería.
4. Asigna nivel: avanzado.
5. Asigna ruta (1-7) basada en el tema (1:Fundamentos, 2:Vida Suelo, 3:Química, 4:Ecología, 5:Biotecnología, 6:Fisiología, 7:Práctica).

Responde SOLO en JSON válido, sin texto adicional:
{
  "simple_definition": "...",
  "technical_definition": "...",
  "key_concepts": [{ "term": "Concepto", "id": "glosario:concepto-id" }],
  "difficulty": "avanzado",
  "route": { "number": 5, "name": "Biotecnología Agrícola", "module": "5.2", "moduleName": "Genómica" }
}`;
}

function buildTraditionalPrompt(term: any): string {
  return `Eres un experto en agricultura regenerativa.
Término básico: "${term.title}"
Definición actual (corta): "${term.definition}"

Tu tarea:
1. Mantén la definición simple actual como "simple_definition".
2. Expande con una explicación técnica más profunda (3-5 frases) para usuarios avanzados en "technical_definition".
3. Identifica 3-5 conceptos relacionados en el glosario.
4. Asigna nivel: básico o intermedio.
5. Asigna ruta (1-7) basada en el tema.

Responde SOLO en JSON válido, sin texto adicional:
{
  "simple_definition": "...",
  "technical_definition": "...",
  "key_concepts": [{ "term": "Término", "id": "glosario:termino-id" }],
  "difficulty": "básico",
  "route": { "number": 1, "name": "Fundamentos", "module": "1.2", "moduleName": "El Suelo" }
}`;
}

// Limpieza y parseo seguro de JSON
function parseSafeJSON(text: string): any {
  // 1. Quitar markdown fences
  let cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  
  // 2. Extraer solo el objeto JSON
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No se encontró objeto JSON en la respuesta');
  
  // 3. Limpiar trailing commas (comas al final antes de } o ])
  let jsonStr = jsonMatch[0].replace(/,(\s*[}\]])/g, '$1');
  
  return JSON.parse(jsonStr);
}

async function callDeepSeek(term: any): Promise<any> {
  const isScientific = term.definition.length > 500;
  const prompt = isScientific ? buildScientificPrompt(term) : buildTraditionalPrompt(term);

  const response = await fetch(DEEPSEEK_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'deepseek-v4-flash',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      max_tokens: 1024,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`API Error ${response.status}: ${errText}`);
  }

  const data = await response.json();
  
  // Fallback crítico para DeepSeek thinking mode
  const message = data.choices[0].message;
  const content = message.content || message.reasoning_content;
  
  if (!content) throw new Error('Respuesta vacía (content y reasoning_content vacíos)');
  
  return parseSafeJSON(content);
}

async function saveCheckpoint(checkpoint: Checkpoint) {
  fs.writeFileSync(CHECKPOINT_FILE, JSON.stringify(checkpoint, null, 2));
}

async function loadCheckpoint(): Promise<Checkpoint> {
  if (fs.existsSync(CHECKPOINT_FILE)) {
    return JSON.parse(fs.readFileSync(CHECKPOINT_FILE, 'utf-8'));
  }
  return { processedCount: 0, enrichedTerms: [], lastSavedAt: new Date().toISOString() };
}

async function main() {
  if (!DEEPSEEK_API_KEY) {
    console.error('❌ Falta DEEPSEEK_API_KEY en las variables de entorno');
    process.exit(1);
  }

  const config: EnrichmentConfig = {
    batchSize: parseInt(process.env.BATCH_SIZE || '50'),
    concurrency: parseInt(process.env.CONCURRENCY || '3'), // Bajo para máxima seguridad
    resumeFrom: parseInt(process.env.RESUME_FROM || '0'),
    checkpointFile: CHECKPOINT_FILE,
    delayMs: parseInt(process.env.DELAY_MS || '1500'), // 1.5s entre lotes
  };

  const raw: any[] = JSON.parse(fs.readFileSync(INPUT_FILE, 'utf-8'));
  const glossary = raw.map(e => ({
    id: `glosario:${e.termino.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')}`,
    title: e.termino,
    definition: e.definicion,
  }));
  console.log(`📊 Total términos en glosario: ${glossary.length}`);

  // Cargar progreso
  const checkpoint = await loadCheckpoint();
  console.log(`🔄 Estado: ${checkpoint.processedCount} procesados. Reanudando desde índice ${checkpoint.processedCount}`);

  const remainingTerms = glossary.slice(checkpoint.processedCount);
  const totalBatches = Math.ceil(remainingTerms.length / config.batchSize);
  
  console.log(`🚀 Iniciando: ${remainingTerms.length} términos restantes en ${totalBatches} lotes.`);
  console.log(`⚙️ Concurrencia: ${config.concurrency} | Delay: ${config.delayMs}ms\n`);

  let globalIndex = checkpoint.processedCount;

  for (let batchIdx = 0; batchIdx < totalBatches; batchIdx++) {
    const batchStart = batchIdx * config.batchSize;
    const batchEnd = Math.min(batchStart + config.batchSize, remainingTerms.length);
    const batch = remainingTerms.slice(batchStart, batchEnd);

    console.log(`\n📦 Lote ${batchIdx + 1}/${totalBatches} (Índices ${globalIndex} - ${globalIndex + batch.length - 1})`);

    // Procesar en paralelo con concurrencia controlada
    const promises = batch.map(async (term) => {
      const currentIndex = globalIndex + batch.indexOf(term);
      console.log(`  [${currentIndex}/${glossary.length}] ${term.title}...`);
      
      try {
        const result = await callDeepSeek(term);
        console.log(`     ✅ ${result.difficulty} | Ruta ${result.route?.name || 'N/A'}`);
        return { ...term, ...result };
      } catch (error: any) {
        console.error(`     ❌ Error: ${error.message}`);
        return null; // No romper el lote si uno falla
      }
    });

    const results = await Promise.all(promises);
    const validResults = results.filter(r => r !== null);

    // Guardar en checkpoint
    checkpoint.enrichedTerms.push(...validResults);
    checkpoint.processedCount = globalIndex + batch.length;
    checkpoint.lastSavedAt = new Date().toISOString();
    
    await saveCheckpoint(checkpoint);
    console.log(`💾 Checkpoint guardado. Total enriquecidos: ${checkpoint.enrichedTerms.length}`);

    globalIndex = checkpoint.processedCount;

    // Delay para no saturar la API
    if (batchIdx < totalBatches - 1) {
      await new Promise(resolve => setTimeout(resolve, config.delayMs));
    }
  }

  // Guardar archivo final
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(checkpoint.enrichedTerms, null, 2));
  console.log(`\n🎉 ¡COMPLETADO! ${checkpoint.enrichedTerms.length} términos guardados en:`);
  console.log(`   ${OUTPUT_FILE}`);
}

main().catch((err) => {
  console.error('💥 Error fatal en el script:', err);
  process.exit(1);
});
