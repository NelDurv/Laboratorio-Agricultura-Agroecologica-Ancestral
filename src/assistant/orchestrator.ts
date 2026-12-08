// src/assistant/orchestrator.ts
// Assistant Orchestrator: integra Knowledge Engine + RAG + Gemini

import { KnowledgeEngine } from '../knowledge/engine';
import { KnowledgeItem } from '../providers/IProvider';
import { generateAnswer as ragGenerateAnswer } from '../../server/rag/answer';

export interface AssistantResponse {
  answer: string;
  sources: KnowledgeItem[];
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
  private engine: KnowledgeEngine;
  private conversationHistory: Array<{ query: string; response: AssistantResponse }> = [];

  constructor() {
    this.engine = new KnowledgeEngine();
  }

  async processQuery(query: string): Promise<AssistantResponse> {
    const startTime = Date.now();

    // 1. Analizar intent (simplificado por ahora)
    const intent = this.analyzeIntent(query);

    // 2. Buscar en Knowledge Engine
    const searchResult = await this.engine.search(query, { limit: 5 });

    // 3. Generar respuesta
    const answer = await this.generateAnswer(query, searchResult.results, intent);

    // 4. Generar comandos para la UI
    const commands = this.generateCommands(searchResult.results, intent);

    const response: AssistantResponse = {
      answer,
      sources: searchResult.results,
      commands,
      metadata: {
        executionTime: Date.now() - startTime,
        providersUsed: searchResult.providersUsed,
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

  private async generateAnswer(query: string, sources: KnowledgeItem[], intent: string): Promise<string> {
    if (sources.length === 0) {
      return 'No encontré información relevante sobre ese tema. ¿Podrías reformular tu pregunta?';
    }

    try {
      // Llamar al pipeline RAG+Gemini del servidor
      const ragResult = await ragGenerateAnswer(query, 5);
      if (ragResult.answer) {
        // Agregar fuentes locales al final si el RAG no las incluyó
        let answer = ragResult.answer;
        if (!answer.includes('Fuentes:') && !answer.includes('[')) {
          answer += `\n\n---\n*Fuentes: ${sources.length} documentos consultados*`;
        }
        return answer;
      }
    } catch {
      // Fallback a plantillas si Gemini no está disponible
    }

    // Fallback: respuesta basada en plantillas
    const topSource = sources[0];
    let answer = '';

    switch (intent) {
      case 'define':
        answer = `Según la información disponible, ${topSource.title} se refiere a:\n\n`;
        if (topSource.content) {
          answer += topSource.content.substring(0, 300) + '...';
        }
        break;

      case 'learn':
        answer = `Para ${query}, te recomiendo consultar:\n\n`;
        sources.slice(0, 3).forEach((source, i) => {
          answer += `${i + 1}. **${source.title}** (relevancia: ${(source.score || 0).toFixed(2)})\n`;
        });
        break;

      case 'explore':
        answer = `Encontré ${sources.length} recursos relacionados:\n\n`;
        sources.forEach((source, i) => {
          answer += `${i + 1}. **${source.title}** [${source.type}]\n`;
          if (source.summary) {
            answer += `   ${source.summary.substring(0, 100)}...\n`;
          }
        });
        break;

      default:
        answer = `Basándome en la información disponible:\n\n`;
        if (topSource.content) {
          answer += topSource.content.substring(0, 400) + '...';
        }
    }

    answer += `\n\n---\n*Fuentes: ${sources.length} documentos consultados*`;
    return answer;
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
        target: sources[0].id,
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
