import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Rutas
const INPUT_FILE = path.join(__dirname, '../../documentos/preguntas mas respuestas.md');
const OUTPUT_FILE = path.join(__dirname, '../library/metadata/comunidad-qa.json');

// Diccionario de categorías con palabras clave expandidas (en minúsculas)
const CATEGORY_KEYWORDS: Record<string, string[]> = {
  'Suelos': ['suelo', 'tierra', 'arcilla', 'arena', 'ph', 'cic', 'materia orgánica', 'humus', 'compactación', 'erosión', 'fertilidad', 'microbioma', 'rizosfera', 'carbono'],
  'Plagas': ['plaga', 'hongo', 'insecto', 'pulgón', 'trips', 'ácaro', 'nematodo', 'botrytis', 'mildiu', 'oidio', 'enfermedad', 'patógeno', 'virus', 'control biológico', 'depredador'],
  'Biofertilizantes': ['biofertilizante', 'bokashi', 'purín', 'abono verde', 'fermentado', 'té de compost', 'lixiviado', 'biol', 'compostaje'],
  'Bioinsumos': ['bioinsumo', 'trichoderma', 'bacillus', 'micorriza', 'jabón potásico', 'extracto', 'nim', 'neem', 'entomopatógeno', 'inoculante'],
  'Riego': ['riego', 'agua', 'humedad', 'sequía', 'goteo', 'aspersión', 'drenaje', 'estrés hídrico', 'infiltración', 'evapotranspiración'],
  'Casos de Éxito': ['éxito', 'resultado', 'testimonio', 'rendimiento', 'producción', 'experiencia', 'cosecha', 'mejora', 'logro'],
  'Intercambio de Semillas': ['semilla', 'variedad', 'criolla', 'nativa', 'germinación', 'banco de semillas', 'polinización', 'reserva', 'reproducción'],
  'General': ['agricultura', 'agroecología', 'sostenibilidad', 'biodiversidad', 'manejo', 'cultivo', 'sistema', 'práctica']
};

function categorizeText(text: string): { category: string; tags: string[] } {
  const lowerText = text.toLowerCase();
  let bestCategory = 'General';
  let maxScore = 0;
  const matchedTags = new Set<string>();

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    let score = 0;
    for (const keyword of keywords) {
      if (lowerText.includes(keyword)) {
        score++;
        // Normalizar el tag (reemplazar espacios por guiones para consistencia)
        matchedTags.add(keyword.replace(/\s+/g, '-'));
      }
    }
    if (score > maxScore) {
      maxScore = score;
      bestCategory = category;
    }
  }

  // Si la categoría es General pero tiene tags fuertes de otra categoría, forzamos el cambio
  if (bestCategory === 'General' && matchedTags.size > 0) {
    // Re-evaluar si hay tags que pertenezcan claramente a otra categoría
    for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
      if (category !== 'General') {
        const hasStrongMatch = keywords.some(k => matchedTags.has(k.replace(/\s+/g, '-')));
        if (hasStrongMatch) {
          bestCategory = category;
          break;
        }
      }
    }
  }

  return { 
    category: bestCategory, 
    tags: Array.from(matchedTags).slice(0, 4) // Máximo 4 tags por pregunta
  };
}

function main() {
  if (!fs.existsSync(INPUT_FILE)) {
    console.error(`❌ No se encontró el archivo: ${INPUT_FILE}`);
    console.log('💡 Asegúrate de que "preguntas mas respuestas.md" esté en la carpeta "documentos/" en la raíz del proyecto.');
    process.exit(1);
  }

  console.log('📖 Leyendo archivo Markdown...');
  const content = fs.readFileSync(INPUT_FILE, 'utf-8');

  // Regex mejorado para capturar PREGUNTA y RESPUESTA en múltiples líneas
  // Captura todo entre "PREGUNTA X:" y "RESPUESTA:", y luego hasta el siguiente "PREGUNTA Y:" o el final del archivo
  const regex = /PREGUNTA\s+\d+:\s*([\s\S]*?)\s*RESPUESTA:\s*([\s\S]*?)(?=\s*PREGUNTA\s+\d+:|$)/g;
  
  const matches = [...content.matchAll(regex)];
  console.log(`✅ Se encontraron ${matches.length} pares válidos de Pregunta/Respuesta.`);

  const qaData = matches.map((match, index) => {
    // Limpiamos espacios múltiples, saltos de línea innecesarios y caracteres raros al inicio
    const rawQuestion = match[1].trim().replace(/\s+/g, ' ');
    const rawAnswer = match[2].trim().replace(/\s+/g, ' ');
    
    const fullText = `${rawQuestion} ${rawAnswer}`;
    const { category, tags } = categorizeText(fullText);

    return {
      id: `comunidad:qa-${String(index + 1).padStart(4, '0')}`,
      title: rawQuestion,
      category: category,
      tags: tags,
      content: rawAnswer,
      source: 'comunidad-qa',
      created_at: new Date().toISOString()
    };
  });

  console.log('💾 Guardando en JSON estructurado...');
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(qaData, null, 2), 'utf-8');
  
  console.log(`\n🎉 ¡Proceso completado con éxito!`);
  console.log(`📁 Archivo generado: ${OUTPUT_FILE}`);
  console.log(`📊 Total de registros procesados: ${qaData.length}`);
  
  // Mostrar distribución final por categoría
  const distribution = qaData.reduce((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  console.log('\n📈 Distribución final por categoría:');
  const sortedDist = Object.entries(distribution).sort((a, b) => b[1] - a[1]);
  for (const [cat, count] of sortedDist) {
    const percentage = ((count / qaData.length) * 100).toFixed(1);
    console.log(`   - ${cat}: ${count} (${percentage}%)`);
  }
}

main();
