import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decideAnswer } from '../server/rag/answer-policy';
import { searchChunks } from '../server/rag/chroma';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURE_PATH = path.join(ROOT, 'scripts/fixtures/rag-answer-benchmark.json');

interface AnswerCase {
  id: string;
  query: string;
  expected: ReturnType<typeof decideAnswer>;
}

async function main(): Promise<void> {
  const cases = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8')) as AnswerCase[];
  if (cases.length === 0) throw new Error('El benchmark de respuestas está vacío.');

  const failures: string[] = [];
  for (const testCase of cases) {
    const results = await searchChunks(testCase.query, 5);
    const actual = decideAnswer(testCase.query, results);
    const matches = actual === testCase.expected;
    console.log(`${matches ? 'PASS' : 'FAIL'} ${testCase.id}: ${actual} (esperado: ${testCase.expected})`);
    if (!matches) failures.push(`${testCase.id}: ${actual} != ${testCase.expected}`);
  }

  if (failures.length > 0) {
    throw new Error(`Política de respuesta fuera del benchmark:\n- ${failures.join('\n- ')}`);
  }
  console.log(`\nPolítica de respuesta validada: ${cases.length}/${cases.length} casos.`);
}

main().catch(error => {
  console.error('[Eval] Error en benchmark de respuesta:', error);
  process.exitCode = 1;
});
