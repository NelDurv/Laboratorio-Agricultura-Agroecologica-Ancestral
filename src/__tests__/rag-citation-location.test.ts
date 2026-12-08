import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateAnswerFromResults } from '../../server/rag/answer';
import { isKnowledgeAnswer } from '../../shared/assistant';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('RAG citation locations', () => {
  it('returns and validates the source path, section, and explicit page', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');

    const answer = await generateAnswerFromResults('¿Cómo preparo compostaje?', [{
      chunkId: 'bib__compostaje__p1',
      text: 'Guía para elaborar compostaje con residuos orgánicos.',
      source: 'compostaje',
      sourceType: 'biblioteca',
      title: 'Manual de compostaje',
      tags: ['suelo'],
      metadata: {
        source_path: 'library/content/manuals/compostaje.md',
        section: 'Preparación > Aireación',
        page_number: '14',
      },
      score: 0.8,
    }]);

    expect(isKnowledgeAnswer(answer)).toBe(true);
    expect(answer.sources[0]).toMatchObject({
      resourceId: 'compostaje',
      sourcePath: 'library/content/manuals/compostaje.md',
      section: 'Preparación > Aireación',
      pageNumber: '14',
    });
  });
});
