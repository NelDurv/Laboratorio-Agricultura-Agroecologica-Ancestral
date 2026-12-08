import { describe, expect, it } from 'vitest';
import { decideAnswer, getGroundedResults, hasLexicalEvidence } from '../../server/rag/answer-policy';
import type { RagSearchResult } from '../../server/rag/types';

function result(score: number, title = 'Compostaje'): RagSearchResult {
  return {
    chunkId: 'bib__compostaje',
    text: 'Guía para elaborar compostaje con residuos orgánicos.',
    source: 'compostaje',
    sourceType: 'biblioteca',
    title,
    tags: ['suelo'],
    metadata: {},
    score,
  };
}

describe('answer abstention policy', () => {
  it('answers only when the score and source text support the query', () => {
    expect(decideAnswer('¿Cómo preparo compostaje?', [result(0.8)])).toBe('answered');
  });

  it('abstains for a weak score even when a term overlaps', () => {
    expect(decideAnswer('¿Cómo preparo compostaje?', [result(0.5)])).toBe('abstained-low-confidence');
  });

  it('abstains when a high score has no meaningful evidence overlap', () => {
    expect(decideAnswer('¿Cuál es la capital de Japón?', [result(0.9)])).toBe('abstained-low-confidence');
  });

  it('rejects incidental mentions and filters unrelated results', () => {
    const incidentalMention = {
      ...result(0.9, 'Proceso de carga de conocimiento'),
      text: 'El proceso elimina datos personales de teléfonos.',
    };
    expect(decideAnswer('¿Cómo reparo la pantalla de un teléfono móvil?', [incidentalMention]))
      .toBe('abstained-low-confidence');
    expect(getGroundedResults('¿Cómo reparo la pantalla de un teléfono móvil?', [incidentalMention]))
      .toEqual([]);
  });

  it('distinguishes an empty retrieval from weak evidence', () => {
    expect(decideAnswer('¿Cómo preparo compostaje?', [])).toBe('abstained-no-results');
  });

  it('asks for agricultural context before answering a vague dose question', () => {
    expect(decideAnswer('¿Qué dosis aplico?', [result(0.95)])).toBe('needs-clarification');
    expect(decideAnswer('¿Qué dosis de compostaje uso en tomate?', [result(0.95)])).toBe('answered');
  });

  it('matches Spanish accents and plural forms without treating question words as evidence', () => {
    expect(hasLexicalEvidence('Protección contra heladas', 'Helada y protección de cultivos')).toBe(true);
    expect(hasLexicalEvidence('¿Cuál es la capital de Japón?', 'Capital del suelo vivo')).toBe(false);
  });
});
