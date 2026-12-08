import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEEPSEEK_URL = 'https://api.deepseek.com/v1/chat/completions';

const INPUT_FILE = path.join(__dirname, '../library/metadata/glosario-completo.json');
const ENRICHED_FILE = path.join(__dirname, '../library/metadata/glosario-enriquecido-full.json');
const RETRY_OUTPUT = path.join(__dirname, '../library/metadata/glosario-enriquecido-retry.json');
const RETRY_CHECKPOINT = path.join(__dirname, '../retry-checkpoint.json');

// Mapear terminología raw a formato enriquecido
function normalizeTerm(e: any): any {
  return {
    id: `glosario:${e.termino.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')}`,
    title: e.termino,
    definition: e.definicion,
  };
}

// Identificar términos faltantes
function findMissingTerms(): any[] {
  const raw: any[] = JSON.parse(fs.readFileSync(INPUT_FILE, 'utf-8'));
  const original = raw.map(normalizeTerm);
  
  let enriched: any[] = [];
  if (fs.existsSync(ENRICHED_FILE)) {
    enriched = JSON.parse(fs.readFileSync(ENRICHED_FILE, 'utf-8'));
  }
  
  const enrichedIds = new Set(enriched.map(t => t.id));
  
  const missing = original.filter(t => !enrichedIds.has(t.id));
  console.log(` Original: ${original.length} | Enriquecidos: ${enriched.length} | Faltantes: ${missing.length}`);
  
  return missing;
}

// Parseo JSON ultra-tolerante con múltiples estrategias
function parseJSONTolerant(text: string): any {
  // Estrategia 1: Limpieza estándar
  let cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  
  // Estrategia 2: Extraer objeto JSON
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('No se encontró objeto JSON');
  }
  
  let jsonStr = jsonMatch[0];
  
  // Estrategia 3: Limpiar trailing commas
  jsonStr = jsonStr.replace(/,(\s*[}\]])/g, '$1');
  
  // Estrategia 4: Limpiar comillas escapadas problemáticas
  jsonStr = jsonStr.replace(/\\"/g, '"').replace(/\\'/g, "'");
  
  // Estrategia 5: Intentar parsear
  try {
    return JSON.parse(jsonStr);
  } catch (e) {
    // Estrategia 6: Si falla, intentar con comillas simples
    try {
      jsonStr = jsonStr.replace(/'/g, '"');
      jsonStr = jsonStr.replace(/,(\s*[}\]])/g, '$1');
      return JSON.parse(jsonStr);
    } catch (e2) {
      throw new Error(`Parseo JSON falló: ${e.message}`);
    }
  }
}

// Prompt simplificado y más directo
function buildRetryPrompt(term: any): string {
  const isScientific = term.definition.length > 500;
  
  if (isScientific) {
    return `Término: "${term.title}"
Definición técnica: "${term.definition.substring(0, 1500)}"

Genera JSON con estos campos exactos:
- simple_definition: explicación en 2 frases para principiante (usa analogía)
- technical_definition: la definición técnica resumida
- key_concepts: array de 3 objetos {term, id} con conceptos técnicos mencionados
- difficulty: "avanzado"
- route: objeto {number, name, module, moduleName} asignando ruta 1-7

Responde SOLO el JSON, sin markdown, sin texto extra.`;
  }
  
  return `Término: "${term.title}"
Definición: "${term.definition}"

Genera JSON con estos campos exactos:
- simple_definition: la definición actual
- technical_definition: expansión técnica en 3-4 frases
- key_concepts: array de 3 objetos {term, id} con conceptos relacionados
- difficulty: "básico" o "intermedio"
- route: objeto {number, name, module, moduleName} asignando ruta 1-7

Responde SOLO el JSON, sin markdown, sin texto extra.`;
}

async function callDeepSeekWithRetry(term: any, maxRetries = 2): Promise<any> {
  const prompt = buildRetryPrompt(term);
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(DEEPSEEK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'deepseek-chat',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.5,
          max_tokens: 800,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`API Error ${response.status}: ${errText}`);
      }

      const data = await response.json();
      const message = data.choices[0].message;
      const content = message.content || message.reasoning_content;
      
      if (!content) throw new Error('Respuesta vacía');
      
      const parsed = parseJSONTolerant(content);
      return parsed;
      
    } catch (error: any) {
      console.log(`     ⚠️ Intento ${attempt}/${maxRetries} falló: ${error.message}`);
      if (attempt === maxRetries) throw error;
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
}

// Fallback: crear estructura básica si todo falla
function createFallbackEnrichment(term: any): any {
  const isScientific = term.definition.length > 500;
  
  return {
    simple_definition: isScientific 
      ? `${term.title} es un concepto técnico avanzado relacionado con agricultura regenerativa.`
      : term.definition,
    technical_definition: term.definition,
    key_concepts: [],
    difficulty: isScientific ? 'avanzado' : 'básico',
    route: {
      number: 1,
      name: 'Fundamentos',
      module: '1.1',
      moduleName: 'Introducción'
    },
    enrichment_failed: true,
    enrichment_error: 'Modelo no pudo generar JSON válido'
  };
}

async function main() {
  if (!DEEPSEEK_API_KEY) {
    console.error('❌ Falta DEEPSEEK_API_KEY');
    process.exit(1);
  }

  const missingTerms = findMissingTerms();
  if (missingTerms.length === 0) {
    console.log('✅ No hay términos faltantes. ¡Todo enriquecido!');
    return;
  }

  console.log(`\n🔄 Iniciando reintento para ${missingTerms.length} términos\n`);

  // Cargar checkpoint de reintentos
  let checkpoint: { processed: number; enriched: any[] } = { processed: 0, enriched: [] };
  if (fs.existsSync(RETRY_CHECKPOINT)) {
    checkpoint = JSON.parse(fs.readFileSync(RETRY_CHECKPOINT, 'utf-8'));
    console.log(` Reanudando desde índice ${checkpoint.processed}`);
  }

  const remaining = missingTerms.slice(checkpoint.processed);
  const concurrency = 2;
  const delayMs = 2000;

  for (let i = 0; i < remaining.length; i += concurrency) {
    const batch = remaining.slice(i, i + concurrency);
    const globalIndex = checkpoint.processed + i;
    
    console.log(`\n Lote ${Math.floor(i/concurrency) + 1}/${Math.ceil(remaining.length/concurrency)} (Índices ${globalIndex}-${globalIndex + batch.length - 1})`);

    const promises = batch.map(async (term) => {
      console.log(`  [${globalIndex + batch.indexOf(term)}/${missingTerms.length}] ${term.title}...`);
      
      try {
        const result = await callDeepSeekWithRetry(term);
        console.log(`     ✅ ${result.difficulty} | Ruta ${result.route?.name || 'N/A'}`);
        return { ...term, ...result };
      } catch (error: any) {
        console.error(`     ❌ Falló después de reintentos: ${error.message}`);
        console.log(`     🔄 Usando fallback básico`);
        return { ...term, ...createFallbackEnrichment(term) };
      }
    });

    const results = await Promise.all(promises);
    checkpoint.enriched.push(...results);
    checkpoint.processed = globalIndex + batch.length;
    
    // Guardar checkpoint
    fs.writeFileSync(RETRY_CHECKPOINT, JSON.stringify(checkpoint, null, 2));
    console.log(`💾 Checkpoint: ${checkpoint.enriched.length} términos`);

    if (i + concurrency < remaining.length) {
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }

  // Fusionar con archivo enriquecido existente
  let existingEnriched: any[] = [];
  if (fs.existsSync(ENRICHED_FILE)) {
    existingEnriched = JSON.parse(fs.readFileSync(ENRICHED_FILE, 'utf-8'));
  }
  
  const finalEnriched = [...existingEnriched, ...checkpoint.enriched];
  fs.writeFileSync(RETRY_OUTPUT, JSON.stringify(finalEnriched, null, 2));
  
  console.log(`\n🎉 ¡REINTENTO COMPLETADO!`);
  console.log(`   Total enriquecidos: ${finalEnriched.length}/${1512}`);
  console.log(`   Archivo guardado: ${RETRY_OUTPUT}`);
  
  // Estadísticas
  const failed = checkpoint.enriched.filter(t => t.enrichment_failed).length;
  console.log(`   Con fallback básico: ${failed} términos`);
  console.log(`   Enriquecidos correctamente: ${checkpoint.enriched.length - failed} términos`);
}

main().catch((err) => {
  console.error('💥 Error fatal:', err);
  process.exit(1);
});
