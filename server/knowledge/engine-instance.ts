// server/knowledge/engine-instance.ts
//
// Instancia unica del KnowledgeEngine para todo el proceso. Antes cada router
// construia la suya (knowledge.ts y, tras la correccion, search.ts), lo que
// duplicaba providers e indices en memoria.
import { KnowledgeEngine } from '../../src/knowledge/engine';

let engine: KnowledgeEngine | null = null;

export function getKnowledgeEngine(): KnowledgeEngine {
  if (!engine) {
    engine = new KnowledgeEngine();
  }
  return engine;
}
