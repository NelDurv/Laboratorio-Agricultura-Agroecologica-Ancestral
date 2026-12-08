// src/assistant/orchestrator.ts
// Assistant Orchestrator: una recuperación RAG compartida por respuesta y citas.

import type { AnswerProfile, KnowledgeAnswer } from '../../shared/assistant';
import { generateAnswerFromResults } from '../../server/rag/answer';
import { searchChunks } from '../../server/rag/chroma';
import type { RagSearchResult } from '../../server/rag/types';
import type { KnowledgeItem, KnowledgeItemType } from '../providers/IProvider';

export interface AssistantResponse extends KnowledgeAnswer {
  commands: AssistantCommand[];
  metadata: {
    executionTime: number;
    providersUsed: string[];
    intent?: string;
  };
}

export interface AssistantCommand {
  action: 'navigate' | 'open-panel' | 'search' | 'highlight' | 'show-results';
  target?: string;
  params?: Record<string, any>;
}

export class AssistantOrchestrator {
  private conversationHistory: Array<{ query: string; response: AssistantResponse }> = [];

  async processQuery(query: string, profile: AnswerProfile = 'community'): Promise<AssistantResponse> {
    const startTime = Date.now();
    const intent = this.analyzeIntent(query);
    const results = await searchChunks(query, 5);
    const answer = await generateAnswerFromResults(query, results, profile);
    const citedChunkIds = new Set(answer.sources.map(source => source.id));
    const knowledgeItems = results
      .filter(result => citedChunkIds.has(result.chunkId))
      .map(toKnowledgeItem);
    const commands = answer.sources.length > 0
      ? this.generateCommands(knowledgeItems, intent)
      : [];

    const response: AssistantResponse = {
      ...answer,
      commands,
      metadata: {
        executionTime: Date.now() - startTime,
        providersUsed: results.length > 0 ? ['rag'] : [],
        intent,
      },
    };

    // 5. Guardar en historial
    this.conversationHistory.push({ query, response });
    if (this.conversationHistory.length > 10) {
      this.conversationHistory.shift(); // Mantener solo últimas 10
    }

    return response;
  }

  private analyzeIntent(query: string): string {
    const queryLower = query.toLowerCase();
    
    if (queryLower.includes('cómo') || queryLower.includes('como')) return 'learn';
    if (queryLower.includes('qué es') || queryLower.includes('que es')) return 'define';
    if (queryLower.includes('comparar') || queryLower.includes('diferencia')) return 'compare';
    if (queryLower.includes('mostrar') || queryLower.includes('listar')) return 'explore';
    if (queryLower.includes('buscar') || queryLower.includes('encontrar')) return 'search';
    
    return 'unknown';
  }

  private generateCommands(sources: KnowledgeItem[], intent: string): AssistantCommand[] {
    const commands: AssistantCommand[] = [];

    // Si hay resultados, mostrarlos
    if (sources.length > 0) {
      commands.push({
        action: 'show-results',
        params: { results: sources },
      });
    }

    // Si el intent es explorar, abrir el primer resultado
    if (intent === 'explore' && sources.length > 0) {
      commands.push({
        action: 'open-panel',
        target: String(sources[0].metadata.path || sources[0].id),
      });
    }

    return commands;
  }

  getConversationHistory() {
    return this.conversationHistory;
  }

  clearHistory() {
    this.conversationHistory = [];
  }
}

function toKnowledgeItem(result: RagSearchResult): KnowledgeItem {
  const type: KnowledgeItemType = result.sourceType === 'course32'
    ? 'course-advanced'
    : result.sourceType === 'glosario'
      ? 'term'
      : result.sourceType === 'comunidad' || result.sourceType === 'pilar' || result.sourceType === 'mito'
        ? 'concept'
        : result.sourceType === 'receta'
          ? 'recipe'
          : result.sourceType === 'course'
            ? 'course'
            : 'document';

  return {
    id: result.chunkId,
    type,
    title: result.title,
    content: result.text,
    summary: result.text.slice(0, 200),
    metadata: {
      source: 'rag',
      path: result.source,
      sourceType: result.sourceType,
      tags: result.tags,
    },
    score: result.score,
  };
}
