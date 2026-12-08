/**
 * Evaluación de recuperación del RAG (MRR / Hit@k) sobre el benchmark del
 * corpus actual (`scripts/fixtures/rag-benchmark.json`, 40 consultas en español).
 *
 * Uso:
 *   npm run test:rag                          # pipeline desplegado en el benchmark actual
 *   npx tsx scripts/eval-rag-mrr.ts --mode=hybrid
 *   npx tsx scripts/eval-rag-mrr.ts --mode=deployed --golden=scripts/fixtures/rag-benchmark-en.json
 *   npx tsx scripts/eval-rag-mrr.ts --model=Xenova/multilingual-e5-small --dim=384
 *   npx tsx scripts/eval-rag-mrr.ts --golden=rag_data/golden-dataset.json   # legacy (obsoleto)
 *
 * A diferencia del script anterior:
 *  - No fija `all-MiniLM-L6-v2` ni 384d: usa `server/rag/embeddings` (o el
 *    modelo que se indique) y compara la dimensión real.
 *  - Usa `matchesRelevantId` de `shared/golden-mapping`, porque los
 *    `relevant_ids` del golden son slugs sin el prefijo del chunker.
 *  - Mide denso, léxico y las variantes de fusión, y desglosa por tipo.
 *  - El golden de 100 consultas de `rag_data/golden-dataset.json` apunta a ids
 *    de un corpus legacy: solo 1 de 100 existe hoy. Por eso el default es el
 *    benchmark nuevo.
 */
import fs from 'fs';
import path from 'path';
import { matchesRelevantId } from '../shared/golden-mapping';

interface GoldenEntry {
  id: string;
  query: string;
  expected_type: string;
  expected_tags: string[];
  relevant_ids: string[];
  keywords: string[];
}

interface StoredVector {
  id: string;
  embedding: number[];
  metadata: Record<string, string>;
  text: string;
}

interface Args {
  mode: 'deployed' | 'dense' | 'boost' | 'lexical' | 'hybrid' | 'all';
  topK: number;
  limit: number;
  model?: string;
  dim?: number;
  vectors: string;
  golden: string;
}

function parseArgs(argv: string[]): Args {
  const get = (name: string) => {
    const hit = argv.find(a => a.startsWith(`--${name}=`));
    return hit ? hit.slice(name.length + 3) : undefined;
  };

  const mode = (get('mode') ?? 'deployed') as Args['mode'];
  const topK = Number(get('topK') ?? 10);
  const limit = Number(get('limit') ?? 0);

  return {
    mode: ['deployed', 'dense', 'boost', 'lexical', 'hybrid', 'all'].includes(mode) ? mode : 'deployed',
    topK: Number.isInteger(topK) && topK > 0 ? topK : 10,
    limit: Number.isInteger(limit) && limit > 0 ? limit : 0,
    model: get('model'),
    dim: get('dim') ? Number(get('dim')) : undefined,
    vectors: get('vectors') ?? path.join('rag_data', 'vectors.json'),
    // Por defecto, el benchmark alineado al corpus actual. El golden de
    // `rag_data/golden-dataset.json` es de un corpus legacy y ya no mapea.
    golden: get('golden') ?? path.join('scripts', 'fixtures', 'rag-benchmark.json'),
  };
}

const ARGS = parseArgs(process.argv.slice(2));
const IS_ENGLISH_BENCHMARK = /-en(?:\.json)?$/i.test(ARGS.golden);
function readThreshold(name: string, fallback: string): number {
  const value = Number.parseFloat(process.env[name] ?? fallback);
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`${name} debe ser un número entre 0 y 1`);
  }
  return value;
}

const MIN_MRR = readThreshold('RAG_EVAL_MIN_MRR', IS_ENGLISH_BENCHMARK ? '0.60' : '0.80');
const MIN_HIT5 = readThreshold('RAG_EVAL_MIN_HIT5', IS_ENGLISH_BENCHMARK ? '0.70' : '0.90');
const MIN_HIT10 = readThreshold('RAG_EVAL_MIN_HIT10', IS_ENGLISH_BENCHMARK ? '0.75' : '0.90');

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Embeddings del corpus para un modelo alternativo, cacheados en rag_data/. */
async function corpusEmbeddingsFor(
  model: string,
  dim: number | undefined,
  vectors: StoredVector[],
): Promise<number[][]> {
  const cachePath = path.join('rag_data', `eval-corpus-${slug(model)}${dim ? `-${dim}d` : ''}.json`);
  if (fs.existsSync(cachePath)) {
    const cached = JSON.parse(fs.readFileSync(cachePath, 'utf-8')) as number[][];
    if (cached.length === vectors.length) {
      console.log(`[Eval] Corpus cacheado: ${cachePath} (${cached.length} vectores)`);
      return cached;
    }
  }

  const { pipeline } = await import('@xenova/transformers');
  const extractor = await pipeline('feature-extraction', model);
  const isE5 = /(^|\/)multilingual-e5/i.test(model);
  const prefix = isE5 ? 'passage: ' : '';

  console.log(`[Eval] Embedding del corpus con ${model} (${vectors.length} chunks)...`);
  const out: number[][] = [];
  for (let i = 0; i < vectors.length; i++) {
    const result = await extractor(prefix + vectors[i].text, { pooling: 'mean', normalize: true });
    out.push(Array.from((result as any).data as Float32Array));
    if ((i + 1) % 250 === 0) console.log(`  ${i + 1}/${vectors.length}`);
  }
  fs.writeFileSync(cachePath, JSON.stringify(out), 'utf-8');
  console.log(`[Eval] Guardado: ${cachePath}`);
  return out;
}

interface Metrics {
  label: string;
  mrr: number;
  hit1: number;
  hit3: number;
  hit5: number;
  hit10: number;
  empty: number;
  byType: Record<string, { count: number; mrr: number }>;
}

function evaluate(
  label: string,
  golden: GoldenEntry[],
  rankFor: (entry: GoldenEntry, index: number) => Promise<string[]>,
): Promise<Metrics> {
  return (async () => {
    const byType: Record<string, { count: number; mrr: number }> = {};
    let mrr = 0, hit1 = 0, hit3 = 0, hit5 = 0, hit10 = 0, empty = 0;

    for (let i = 0; i < golden.length; i++) {
      const entry = golden[i];
      const ranked = await rankFor(entry, i);
      if (ranked.length === 0) empty++;

      const rank = ranked.findIndex(id => matchesRelevantId(id, entry.relevant_ids)) + 1;
      const reciprocal = rank > 0 && rank <= 10 ? 1 / rank : 0;
      mrr += reciprocal;
      if (rank === 1) hit1++;
      if (rank > 0 && rank <= 3) hit3++;
      if (rank > 0 && rank <= 5) hit5++;
      if (rank > 0) hit10++;

      const type = entry.expected_type || 'desconocido';
      byType[type] ??= { count: 0, mrr: 0 };
      byType[type].count++;
      byType[type].mrr += reciprocal;
    }

    const n = golden.length || 1;
    for (const value of Object.values(byType)) value.mrr /= value.count;

    return {
      label,
      mrr: mrr / n,
      hit1: hit1 / n,
      hit3: hit3 / n,
      hit5: hit5 / n,
      hit10: hit10 / n,
      empty: empty / n,
      byType,
    };
  })();
}

function printMetrics(m: Metrics): void {
  const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
  console.log(`\n${m.label}`);
  console.log(`  MRR@10  ${m.mrr.toFixed(3)}   Hit@1 ${pct(m.hit1)}   Hit@3 ${pct(m.hit3)}   Hit@5 ${pct(m.hit5)}   Hit@10 ${pct(m.hit10)}   sin resultados ${pct(m.empty)}`);
  const types = Object.entries(m.byType).sort((a, b) => a[1].mrr - b[1].mrr);
  for (const [type, value] of types) {
    console.log(`    ${type.padEnd(12)} n=${String(value.count).padStart(3)}  MRR ${value.mrr.toFixed(3)}`);
  }
}

async function main(): Promise<void> {
  const goldenAll: GoldenEntry[] = JSON.parse(fs.readFileSync(ARGS.golden, 'utf-8'));
  const golden = ARGS.limit ? goldenAll.slice(0, ARGS.limit) : goldenAll;
  const vectors: StoredVector[] = JSON.parse(fs.readFileSync(ARGS.vectors, 'utf-8'));

  const indexDim = vectors[0]?.embedding.length ?? 0;
  console.log(`=== Evaluación RAG — ${golden.length} consultas, ${vectors.length} chunks (${indexDim}d) ===`);

  // Embeddings y prefijos: modelo del índice o uno alternativo.
  let queryEmbedder: (q: string) => Promise<number[]>;
  let corpus: number[][];
  let modelLabel: string;

  if (ARGS.model) {
    const { pipeline } = await import('@xenova/transformers');
    const extractor = await pipeline('feature-extraction', ARGS.model);
    const isE5 = /(^|\/)multilingual-e5/i.test(ARGS.model);
    const queryPrefix = isE5 ? 'query: ' : '';
    queryEmbedder = async (q: string) => {
      const result = await extractor(queryPrefix + q, { pooling: 'mean', normalize: true });
      return Array.from((result as any).data as Float32Array);
    };
    corpus = await corpusEmbeddingsFor(ARGS.model, ARGS.dim, vectors);
    modelLabel = `${ARGS.model}${ARGS.dim ? ` (${ARGS.dim}d)` : ''}`;
  } else {
    const embeddings = await import('../server/rag/embeddings');
    queryEmbedder = q => embeddings.generateEmbedding(q, 'query');
    corpus = vectors.map(v => v.embedding);
    modelLabel = `${embeddings.getModelName()} (${embeddings.getEmbeddingDim()}d)`;
  }

  const { Bm25Index, fuseRrf, isLikelyEnglish } = await import('../server/rag/lexical');
  const lexical = new Bm25Index(vectors.map(v => ({
    id: v.id,
    text: `${v.metadata.title ?? ''} ${v.metadata.tags ?? ''} ${v.text}`,
  })));

  const titleById = new Map(vectors.map(v => [v.id, String(v.metadata.title ?? v.id)]));

  const queryEmbeddings = new Map<string, number[]>();
  for (const entry of golden) {
    queryEmbeddings.set(entry.id, await queryEmbedder(entry.query));
  }

  const denseRank: string[][] = [];
  const lexicalRank: string[][] = [];
  const hybridRank: string[][] = [];
  const weightedRank: string[][] = [];
  const weighted50Rank: string[][] = [];
  const pipelineRank: string[][] = [];
  const pipelineWeightedRank: string[][] = [];
  const pipelineRrfFilteredRank: string[][] = [];
  const pipelineW60Rank: string[][] = [];
  const pipelineW50Rank: string[][] = [];
  const pipelineDedupRank: string[][] = [];
  const pipelineAdaptiveRank: string[][] = [];
  const boostRank: string[][] = [];

  for (const entry of golden) {
    const queryEmbedding = queryEmbeddings.get(entry.id)!;
    const queryLower = entry.query.toLowerCase();

    const dense = vectors
      .map((v, i) => ({ id: v.id, score: cosineSimilarity(queryEmbedding, corpus[i]) }))
      .sort((a, b) => b.score - a.score);
    const denseScore = new Map(dense.map(d => [d.id, d.score]));
    denseRank.push(dense.slice(0, ARGS.topK).map(d => d.id));

    // Réplica del boosting actual de chroma.ts (para medirlo, no para validarlo).
    const boost = vectors
      .map((v, i) => {
        const tags = String(v.metadata.tags ?? '').split(',').filter(Boolean);
        let score = cosineSimilarity(queryEmbedding, corpus[i]);
        if (tags.some(t => queryLower.includes(t.toLowerCase()))) score *= 1.3;
        if (String(v.metadata.category ?? '').toLowerCase().includes(queryLower)) score *= 1.2;
        return { id: v.id, score };
      })
      .filter(v => v.score >= 0.3)
      .sort((a, b) => b.score - a.score);
    boostRank.push(boost.slice(0, ARGS.topK).map(d => d.id));

    const lexHits = lexical.search(entry.query, Math.max(50, ARGS.topK * 3));
    const lex = lexHits.map(h => h.id);
    lexicalRank.push(lex.slice(0, ARGS.topK));
    hybridRank.push(fuseRrf([dense.map(d => d.id), lex]).slice(0, ARGS.topK));

    // Fusión ponderada: coseno normalizado + BM25 normalizado por el máximo.
    const maxLex = lexHits[0]?.score || 1;
    const lexScore = new Map(lexHits.map(h => [h.id, h.score / maxLex]));
    const weighted = [...new Set([...denseScore.keys(), ...lexScore.keys()])]
      .map(id => ({ id, score: 0.7 * (denseScore.get(id) ?? 0) + 0.3 * (lexScore.get(id) ?? 0) }))
      .sort((a, b) => b.score - a.score);
    weightedRank.push(weighted.slice(0, ARGS.topK).map(d => d.id));

    const weighted50 = [...new Set([...denseScore.keys(), ...lexScore.keys()])]
      .map(id => ({ id, score: 0.5 * (denseScore.get(id) ?? 0) + 0.5 * (lexScore.get(id) ?? 0) }))
      .sort((a, b) => b.score - a.score);
    weighted50Rank.push(weighted50.slice(0, ARGS.topK).map(d => d.id));

    // Réplica del pipeline real: 30 candidatos densos + 30 léxicos → RRF.
    const densePool = dense.slice(0, ARGS.topK * 3).map(d => d.id);
    const lexPool = lex.slice(0, ARGS.topK * 3);
    pipelineRank.push(fuseRrf([densePool, lexPool]).slice(0, ARGS.topK));

    // Réplica del pipeline híbrido ponderado (chroma.ts).
    const densePoolScore = new Map(dense.slice(0, ARGS.topK * 3).map(d => [d.id, d.score]));
    const lexPoolScore = new Map(
      lexHits.slice(0, ARGS.topK * 3).map(h => [h.id, h.score / maxLex]),
    );
    const pipelineWeighted = [...new Set([...densePool, ...lexPoolScore.keys()])]
      .map(id => ({
        id,
        score: 0.7 * (densePoolScore.get(id) ?? 0) + 0.3 * (lexPoolScore.get(id) ?? 0),
      }))
      .filter(entry => entry.score >= 0.3)
      .sort((a, b) => b.score - a.score);
    pipelineWeightedRank.push(pipelineWeighted.slice(0, ARGS.topK).map(d => d.id));

    // Orden RRF, pero descartando candidatos con fusión ponderada < 0.3.
    const kept = new Set(pipelineWeighted.map(entry => entry.id));
    pipelineRrfFilteredRank.push(
      fuseRrf([densePool, lexPool]).filter(id => kept.has(id)).slice(0, ARGS.topK),
    );

    // Barrido de pesos sobre el pool real (top-3K de cada señal).
    const fuse = (denseWeight: number, lexicalWeight: number) =>
      [...new Set([...densePool, ...lexPoolScore.keys()])]
        .map(id => ({
          id,
          score:
            denseWeight * (densePoolScore.get(id) ?? 0) +
            lexicalWeight * (lexPoolScore.get(id) ?? 0),
        }))
        .filter(entry => entry.score >= 0.3)
        .sort((a, b) => b.score - a.score)
        .slice(0, ARGS.topK)
        .map(entry => entry.id);

    pipelineW60Rank.push(fuse(0.6, 0.4));
    pipelineW50Rank.push(fuse(0.5, 0.5));

    // Igual que 0.5/0.5, pero colapsando títulos repetidos: el corpus de
    // comunidad tiene preguntas duplicadas que ocupan varios puestos del top-K.
    const seenTitles = new Set<string>();
    const deduped = [...new Set([...densePool, ...lexPoolScore.keys()])]
      .map(id => ({
        id,
        score:
          0.5 * (densePoolScore.get(id) ?? 0) + 0.5 * (lexPoolScore.get(id) ?? 0),
      }))
      .filter(entry => entry.score >= 0.3)
      .sort((a, b) => b.score - a.score)
      .filter(entry => {
        const title = String(titleById.get(entry.id) ?? entry.id).toLowerCase();
        if (seenTitles.has(title)) return false;
        seenTitles.add(title);
        return true;
      })
      .slice(0, ARGS.topK)
      .map(entry => entry.id);
    pipelineDedupRank.push(deduped);

    // Peso adaptativo: 0.5/0.5 en español y 0.8/0.2 si la consulta parece
    // inglesa, porque el BM25 en español solo aporta cognados sueltos.
    const [denseWeight, lexicalWeight] = isLikelyEnglish(entry.query)
      ? [0.8, 0.2]
      : [0.5, 0.5];
    const seenAdaptive = new Set<string>();
    const adaptive = [...new Set([...densePool, ...lexPoolScore.keys()])]
      .map(id => ({
        id,
        score:
          denseWeight * (densePoolScore.get(id) ?? 0) +
          lexicalWeight * (lexPoolScore.get(id) ?? 0),
      }))
      .filter(entry => entry.score >= 0.3)
      .sort((a, b) => b.score - a.score)
      .filter(entry => {
        const title = String(titleById.get(entry.id) ?? entry.id).toLowerCase();
        if (seenAdaptive.has(title)) return false;
        seenAdaptive.add(title);
        return true;
      })
      .slice(0, ARGS.topK)
      .map(entry => entry.id);
    pipelineAdaptiveRank.push(adaptive);
  }

  const modes: Metrics[] = [];
  const want = (mode: Args['mode']) => ARGS.mode === 'all' || ARGS.mode === mode;

  if (want('deployed')) {
    modes.push(await evaluate('Pipeline desplegado — híbrido adaptativo con deduplicación', golden, async (_e, i) => pipelineAdaptiveRank[i]));
  }
  if (want('dense')) {
    modes.push(await evaluate(`Denso — ${modelLabel}`, golden, async (_e, i) => denseRank[i]));
  }
  if (want('boost')) {
    modes.push(await evaluate('Denso + boosting actual (chroma.ts)', golden, async (_e, i) => boostRank[i]));
  }
  if (want('lexical')) {
    modes.push(await evaluate('Léxico — BM25 español', golden, async (_e, i) => lexicalRank[i]));
  }
  if (want('hybrid')) {
    modes.push(await evaluate('Híbrido — RRF (denso + BM25)', golden, async (_e, i) => hybridRank[i]));
  }
  if (ARGS.mode === 'all') {
    modes.push(await evaluate('Híbrido — ponderado 0.7 denso / 0.3 BM25', golden, async (_e, i) => weightedRank[i]));
    modes.push(await evaluate('Híbrido — ponderado 0.5 / 0.5', golden, async (_e, i) => weighted50Rank[i]));
    modes.push(await evaluate('Pipeline — 30 densos + 30 léxicos → RRF', golden, async (_e, i) => pipelineRank[i]));
    modes.push(await evaluate('Pipeline — ponderado 0.7/0.3 (chroma.ts)', golden, async (_e, i) => pipelineWeightedRank[i]));
    modes.push(await evaluate('Pipeline — ponderado 0.6/0.4', golden, async (_e, i) => pipelineW60Rank[i]));
    modes.push(await evaluate('Pipeline — ponderado 0.5/0.5', golden, async (_e, i) => pipelineW50Rank[i]));
    modes.push(await evaluate('Pipeline — 0.5/0.5 sin títulos repetidos', golden, async (_e, i) => pipelineDedupRank[i]));
    modes.push(await evaluate('Pipeline — peso adaptativo ES/EN', golden, async (_e, i) => pipelineAdaptiveRank[i]));
    modes.push(await evaluate('Pipeline — orden RRF + filtro 0.3', golden, async (_e, i) => pipelineRrfFilteredRank[i]));
  }

  for (const metrics of modes) printMetrics(metrics);

  const best = modes.reduce((a, b) => (b.mrr > a.mrr ? b : a));
  console.log(`\nMejor MRR: ${best.label} → ${best.mrr.toFixed(3)}`);

  if (ARGS.mode === 'deployed') {
    const failures: string[] = [];
    if (best.mrr < MIN_MRR) failures.push(`MRR ${best.mrr.toFixed(3)} < ${MIN_MRR}`);
    if (best.hit5 < MIN_HIT5) failures.push(`Hit@5 ${(best.hit5 * 100).toFixed(1)}% < ${MIN_HIT5 * 100}%`);
    if (best.hit10 < MIN_HIT10) failures.push(`Hit@10 ${(best.hit10 * 100).toFixed(1)}% < ${MIN_HIT10 * 100}%`);

    if (failures.length > 0) {
      console.error('\n❌ Pipeline RAG por debajo de los umbrales del benchmark:');
      failures.forEach(failure => console.error(`   - ${failure}`));
      process.exitCode = 1;
    } else {
      console.log('\n✅ Pipeline RAG dentro de los umbrales del benchmark.');
    }
  }
}

main().catch(err => {
  console.error('[Eval] Error:', err);
  process.exitCode = 1;
});
