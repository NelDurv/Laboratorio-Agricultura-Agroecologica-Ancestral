import { KnowledgeEngine } from './src/knowledge/engine.js';

console.log('1. Import done');
const engine = new KnowledgeEngine();
console.log('2. Engine created');

try {
  const result = await engine.search('compostaje', { limit: 5 });
  console.log('Search works:', result.results.length, 'results');
} catch(e) {
  console.error('Search error:', e.message, e.stack);
}