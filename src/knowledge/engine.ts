// src/knowledge/engine.ts
// Knowledge Engine: fusiona, rankea y deduplica resultados de múltiples providers

import { IKnowledgeProvider, KnowledgeItem, SearchOptions } from '../providers/IProvider';
import { MarkdownProvider } from '../providers/MarkdownProvider';
import { RAGProvider } from '../providers/RAGProvider';

export interface EngineSearchResult {
  results: KnowledgeItem[];
  totalProviders: number;
  providersUsed: string[];
  executionTime: number;
}

export class KnowledgeEngine {
  private providers: IKnowledgeProvider[] = [];

  constructor() {
    // Registrar providers por defecto
    this.registerProvider(new MarkdownProvider());
    this.registerProvider(new RAGProvider());
  }

  registerProvider(provider: IKnowledgeProvider): void {
    this.providers.push(provider);
    console.log(`✅ Provider registrado: ${provider.name}`);
  }

  async search(query: string, options?: SearchOptions): Promise<EngineSearchResult> {
    const startTime = Date.now();
    const limit = options?.limit || 10;

    // Llamar a todos los providers en paralelo
    const providerPromises = this.providers.map(async (provider) => {
      try {
        const results = await provider.search(query, { ...options, limit: limit * 2 });
        return { provider: provider.name, results };
      } catch (error) {
        console.error(`Error en provider ${provider.name}:`, error);
        return { provider: provider.name, results: [] };
      }
    });

    const providerResults = await Promise.all(providerPromises);

    // Fusionar todos los resultados
    const allResults: KnowledgeItem[] = [];
    const providersUsed: string[] = [];

    for (const { provider, results } of providerResults) {
      if (results.length > 0) {
        providersUsed.push(provider);
        allResults.push(...results);
      }
    }

    // Deduplicar por ID (priorizar el que tenga mayor score)
    const deduplicated = this.deduplicate(allResults);

    // Rankear con score compuesto
    const ranked = this.rankResults(deduplicated, query);

    // Limitar resultados finales
    const finalResults = ranked.slice(0, limit);

    const executionTime = Date.now() - startTime;

    return {
      results: finalResults,
      totalProviders: this.providers.length,
      providersUsed,
      executionTime,
    };
  }

  private deduplicate(items: KnowledgeItem[]): KnowledgeItem[] {
    const seen = new Map<string, KnowledgeItem>();

    for (const item of items) {
      const existing = seen.get(item.id);
      if (!existing || (item.score || 0) > (existing.score || 0)) {
        seen.set(item.id, item);
      }
    }

    return Array.from(seen.values());
  }

  private toArray(val: any): string[] {
    if (Array.isArray(val)) return val;
    if (typeof val === 'string') return [val];
    return [];
  }

  private rankResults(items: KnowledgeItem[], query: string): KnowledgeItem[] {
    // Score compuesto:
    // - 70% similitud semántica (score del provider)
    // - 20% bonus por match en título
    // - 10% bonus por match en tags

    const queryLower = query.toLowerCase();
    const queryWords = queryLower.split(/\s+/).filter(w => w.length > 3);

    return items
      .map(item => {
        let finalScore = (item.score || 0) * 0.7;

        // Bonus por título
        if (item.title.toLowerCase().includes(queryLower)) {
          finalScore += 0.2;
        } else {
          const titleWords = item.title.toLowerCase().split(/\s+/);
          const matches = queryWords.filter(qw => titleWords.some(tw => tw.includes(qw)));
          finalScore += (matches.length / queryWords.length) * 0.2;
        }

        // Bonus por tags
        const tags = this.toArray(item.metadata.tags);
        const tagMatches = queryWords.filter(qw => tags.some(tag => tag.toLowerCase().includes(qw)));
        finalScore += (tagMatches.length / Math.max(queryWords.length, 1)) * 0.1;

        return { ...item, score: finalScore };
      })
      .sort((a, b) => (b.score || 0) - (a.score || 0));
  }

  async healthcheck(): Promise<boolean> {
    const checks = await Promise.all(
      this.providers.map(p => p.healthcheck?.() ?? Promise.resolve(true))
    );
    return checks.every(healthy => healthy);
  }

  getProvidersInfo(): Array<{ name: string; healthy: boolean }> {
    return this.providers.map(p => ({
      name: p.name,
      healthy: true, // Simplificado, en producción sería async
    }));
  }
}
