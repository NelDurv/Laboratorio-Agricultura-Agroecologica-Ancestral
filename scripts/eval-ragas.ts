import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { searchChunks } from '../server/rag/chroma';
import { isCompatibleRelevantId, matchesRelevantId } from '../shared/golden-mapping';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const GOLDEN_PATH = path.join(ROOT, 'rag_data/golden-dataset.json');

/**
 * Umbrales de aceptación (C-05).
 *
 * Son deliberadamente conservadores: el runner de CI descarga el modelo de
 * embeddings por primera vez y el índice real puede variar. Se pueden subir por
 * env a medida que la calidad medida lo justifique (`RAG_EVAL_MIN_MRR`, etc.).
 * Si un umbral no se cumple, el script sale con código 1 para que el job falle.
 */
const MIN_MRR = Number.parseFloat(process.env.RAG_EVAL_MIN_MRR ?? '0.40');
const MIN_HIT5 = Number.parseFloat(process.env.RAG_EVAL_MIN_HIT5 ?? '0.55');
const MIN_HIT10 = Number.parseFloat(process.env.RAG_EVAL_MIN_HIT10 ?? '0.70');
const MIN_QUERIES = Number.parseInt(process.env.RAG_EVAL_MIN_QUERIES ?? '50', 10);

interface GoldenQuery {
  id: string;
  query: string;
  expected_type: string;
  expected_tags: string[];
  relevant_ids: string[];
  keywords: string[];
}

interface SearchResult {
  chunkId: string;
  score: number;
  sourceType: string;
  text: string;
  title: string;
}

function normalizeText(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Un resultado es relevante si:
 *  1. su chunk id coincide con algún `relevant_ids` (match exacto o por slug), o
 *  2. pertenece a una familia de prefijo compatible con `expected_type` y
 *     además comparte al menos una keyword con la query.
 *
 * El criterio anterior (`result.sourceType !== item.expected_type` con una
 * excepción glosario↔comunidad) descartaba aciertos correctos: 172 de los
 * `relevant_ids` del dataset son slugs sin prefijo y 65/100 entradas mezclan
 * familias (`kn__`, `course32__`, `rec__`…). Ver docs/audit y N-04.
 */
function checkRelevance(result: SearchResult, item: GoldenQuery): boolean {
  if (matchesRelevantId(result.chunkId, item.relevant_ids)) return true;

  if (!isCompatibleRelevantId(result.chunkId, item.expected_type)) return false;

  const text = normalizeText(result.text + ' ' + result.title);
  return item.keywords.some(kw => text.includes(normalizeText(kw)));
}

async function evaluate() {
  console.log('📊 Iniciando evaluación RAG...\n');

  const goldenData = JSON.parse(fs.readFileSync(GOLDEN_PATH, 'utf-8')) as GoldenQuery[];

  if (goldenData.length < MIN_QUERIES) {
    throw new Error(`Golden dataset insuficiente: ${goldenData.length} queries (mínimo ${MIN_QUERIES})`);
  }

  let mrr = 0;
  let hit1 = 0, hit5 = 0, hit10 = 0;
  let total = 0;
  const details: Array<{ id: string; query: string; mrr: number; hit1: boolean; hit5: boolean; hit10: boolean; rank: number | null }> = [];

  for (const item of goldenData) {
    total++;
    console.log(`[${total}/${goldenData.length}] ${item.query}`);

    // Sin filtro por `expected_type`: 65/100 entradas tienen relevant_ids de
    // varias familias, y filtrar por tipo elimina candidatos válidos de entrada.
    const results = await searchChunks(item.query, 10);
    const foundRank = results.findIndex(r => checkRelevance(r, item));

    const reciprocalRank = foundRank >= 0 ? 1 / (foundRank + 1) : 0;
    mrr += reciprocalRank;

    const h1 = foundRank === 0;
    const h5 = foundRank >= 0 && foundRank < 5;
    const h10 = foundRank >= 0 && foundRank < 10;

    if (h1) hit1++;
    if (h5) hit5++;
    if (h10) hit10++;

    details.push({
      id: item.id,
      query: item.query,
      mrr: reciprocalRank,
      hit1: h1,
      hit5: h5,
      hit10: h10,
      rank: foundRank >= 0 ? foundRank + 1 : null,
    });

    if (foundRank >= 0) {
      console.log(`  ✅ Rank: ${foundRank + 1} | Score: ${results[foundRank].score.toFixed(3)} | ${results[foundRank].title}`);
    } else {
      console.log(`  ❌ No encontrado en top-10`);
      if (results.length > 0) {
        console.log(`     Top-1: ${results[0].chunkId} (${results[0].score.toFixed(3)}) | ${results[0].title}`);
      }
    }
  }

  const report = {
    timestamp: new Date().toISOString(),
    totalQueries: total,
    mrr: mrr / total,
    hit1: hit1 / total,
    hit5: hit5 / total,
    hit10: hit10 / total,
    thresholds: { minMrr: MIN_MRR, minHit5: MIN_HIT5, minHit10: MIN_HIT10 },
    details,
  };

  console.log('\n📈 RESULTADOS:');
  console.log(`  Total queries: ${total}`);
  console.log(`  MRR: ${report.mrr.toFixed(4)} (mínimo ${MIN_MRR})`);
  console.log(`  Hit@1: ${(report.hit1 * 100).toFixed(1)}%`);
  console.log(`  Hit@5: ${(report.hit5 * 100).toFixed(1)}% (mínimo ${(MIN_HIT5 * 100).toFixed(0)}%)`);
  console.log(`  Hit@10: ${(report.hit10 * 100).toFixed(1)}% (mínimo ${(MIN_HIT10 * 100).toFixed(0)}%)`);

  const reportPath = path.join(ROOT, 'rag_data', `eval-report-${Date.now()}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`\n💾 Reporte guardado en: ${reportPath}`);

  return report;
}

/**
 * Gate del CI (C-05): sin esto el job `rag-eval` salía 0 aunque la calidad
 * estuviera por los suelos. `process.exit(1)` hace que el pipeline lo refleje.
 */
evaluate()
  .then(report => {
    const failures: string[] = [];
    if (report.mrr < MIN_MRR) failures.push(`MRR ${report.mrr.toFixed(4)} < ${MIN_MRR}`);
    if (report.hit5 < MIN_HIT5) failures.push(`Hit@5 ${(report.hit5 * 100).toFixed(1)}% < ${MIN_HIT5 * 100}%`);
    if (report.hit10 < MIN_HIT10) failures.push(`Hit@10 ${(report.hit10 * 100).toFixed(1)}% < ${MIN_HIT10 * 100}%`);

    if (failures.length > 0) {
      console.error('\n❌ Evaluación RAG por debajo del umbral:');
      for (const failure of failures) console.error(`   - ${failure}`);
      process.exit(1);
    }

    console.log('\n✅ Evaluación RAG dentro de los umbrales.');
    process.exit(0);
  })
  .catch(err => {
    console.error('\n❌ Error ejecutando la evaluación RAG:', err);
    process.exit(1);
  });