import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { KnowledgeAnswer } from '../../shared/assistant';
import type { RagSearchResult } from '../../server/rag/types';

const { searchChunks, generateAnswerFromResults } = vi.hoisted(() => ({
  searchChunks: vi.fn(),
  generateAnswerFromResults: vi.fn(),
}));

vi.mock('../../server/rag/chroma', () => ({ searchChunks }));
vi.mock('../../server/rag/answer', () => ({ generateAnswerFromResults }));

import { AssistantOrchestrator } from '../assistant/orchestrator';

function result(chunkId: string): RagSearchResult {
  return {
    chunkId,
    text: `Contenido de ${chunkId}`,
    source: chunkId,
    sourceType: 'biblioteca',
    title: chunkId,
    tags: [],
    metadata: {},
    score: 0.9,
  };
}

describe('AssistantOrchestrator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('only emits navigation commands for sources cited in the answer', async () => {
    const results = [result('relevant-chunk'), result('incidental-chunk')];
    const answer: KnowledgeAnswer = {
      answer: 'Respuesta sustentada.',
      status: 'answered',
      profile: 'community',
      sources: [{
        id: 'relevant-chunk',
        title: 'Fuente relevante',
        sourceType: 'biblioteca',
        resourceId: 'relevant-chunk',
      }],
      chunksUsed: 1,
    };
    searchChunks.mockResolvedValue(results);
    generateAnswerFromResults.mockResolvedValue(answer);

    const response = await new AssistantOrchestrator().processQuery('¿Cómo preparo el suelo?');
    const commandResults = response.commands[0].params?.results as { id: string }[];

    expect(commandResults.map(item => item.id)).toEqual(['relevant-chunk']);
  });
});
