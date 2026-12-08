// src/providers/RAGProvider.ts
// Provider que envuelve el RAG existente (vector store local)

import path from 'path';
import { fileURLToPath } from 'url';
import { IKnowledgeProvider, KnowledgeItem, SearchOptions, KnowledgeItemType } from './IProvider';

// Importar funciones del RAG existente
import { searchChunks } from '../../server/rag/chroma';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const VECTORS_PATH = path.resolve(__dirname, '../../rag_data/vectors.json');

export class RAGProvider implements IKnowledgeProvider {
  readonly name = 'rag';
  private initialized = false;

  constructor() {
    // El RAG se inicializa bajo demanda
  }

  private async ensureInitialized(): Promise<void> {
    if (!this.initialized) {
      // Verificar que el vector store existe
      const fs = await import('fs');
      if (!fs.existsSync(VECTORS_PATH)) {
        throw new Error('RAG vector store not found. Run: npm run build:rag');
      }
      this.initialized = true;
    }
  }

  async search(query: string, options?: SearchOptions): Promise<KnowledgeItem[]> {
    await this.ensureInitialized();

    const limit = options?.limit || 10;
    // El score ya viene filtrado y fusionado por `searchChunks` (umbral 0.3 en
    // `server/rag/chroma.ts`). Se repite el mismo umbral aquí para no recortar
    // los aciertos puramente densos, que tras la fusión 0.5/0.5 puntúan ~0.4.
    const threshold = options?.threshold || 0.3;

    try {
      // Usar searchChunks del RAG existente
      const chunks = await searchChunks(query, limit);
      const filteredChunks = chunks.filter((chunk: any) => (chunk.score || 0) >= threshold);

      // Mapear chunks a KnowledgeItem[]
      const items: KnowledgeItem[] = filteredChunks.map((chunk: any) => {
        // Determinar tipo basado en metadata del chunk
        let type: KnowledgeItemType = 'document';
        if (chunk.metadata?.type) {
          type = chunk.metadata.type as KnowledgeItemType;
        } else if (chunk.source?.includes('course')) {
          type = 'course';
        } else if (chunk.source?.includes('glossary')) {
          type = 'term';
        } else if (chunk.source?.includes('recipe')) {
          type = 'recipe';
        }

        return {
          id: chunk.id || chunk.chunk_id || `rag-${Math.random().toString(36).substring(7)}`,
          type,
          title: chunk.metadata?.title || chunk.title || this.extractTitle(chunk.content),
          content: chunk.content || chunk.text,
          summary: (chunk.content || chunk.text || '').substring(0, 200),
          metadata: {
            source: 'rag',
            path: chunk.source || chunk.metadata?.source,
            chunk_id: chunk.chunk_id || chunk.id,
            chunk_index: chunk.chunk_index,
            score: chunk.score,
            confidence: chunk.score, // Usar similitud coseno como confianza
            tags: chunk.metadata?.tags || [],
            category: chunk.metadata?.category || [],
            ...chunk.metadata,
          },
          score: chunk.score,
          matches: chunk.matches || [],
        };
      });

      return items;
    } catch (error) {
      console.error('Error in RAGProvider.search:', error);
      return [];
    }
  }

  async get(id: string): Promise<KnowledgeItem | null> {
    await this.ensureInitialized();

    try {
      // Buscar por ID específico en el vector store
      const fs = await import('fs');
      const vectorsData = JSON.parse(fs.readFileSync(VECTORS_PATH, 'utf-8'));

      const chunk = vectorsData.find((v: any) => v.id === id || v.chunk_id === id);
      if (!chunk) return null;

      return {
        id: chunk.id || chunk.chunk_id,
        type: (chunk.metadata?.type as KnowledgeItemType) || 'document',
        title: chunk.metadata?.title || this.extractTitle(chunk.content),
        content: chunk.content || chunk.text,
        summary: (chunk.content || chunk.text || '').substring(0, 200),
        metadata: {
          source: 'rag',
          path: chunk.source,
          chunk_id: chunk.chunk_id || chunk.id,
          ...chunk.metadata,
        },
      };
    } catch (error) {
      console.error('Error in RAGProvider.get:', error);
      return null;
    }
  }

  async list(options?: SearchOptions): Promise<KnowledgeItem[]> {
    await this.ensureInitialized();

    try {
      const fs = await import('fs');
      const vectorsData = JSON.parse(fs.readFileSync(VECTORS_PATH, 'utf-8'));

      let items: KnowledgeItem[] = vectorsData.map((chunk: any) => ({
        id: chunk.id || chunk.chunk_id,
        type: (chunk.metadata?.type as KnowledgeItemType) || 'document',
        title: chunk.metadata?.title || this.extractTitle(chunk.content),
        content: options?.includeContent ? (chunk.content || chunk.text) : undefined,
        summary: (chunk.content || chunk.text || '').substring(0, 200),
        metadata: {
          source: 'rag',
          path: chunk.source,
          chunk_id: chunk.chunk_id || chunk.id,
          ...chunk.metadata,
        },
      }));

      // Aplicar filtros
      if (options?.filters) {
        if (options.filters.type) {
          items = items.filter(item => item.type === options.filters!.type);
        }
        if (options.filters.source) {
          items = items.filter(item => item.metadata.path?.includes(options.filters!.source));
        }
      }

      const limit = options?.limit || items.length;
      return items.slice(0, limit);
    } catch (error) {
      console.error('Error in RAGProvider.list:', error);
      return [];
    }
  }

  async healthcheck(): Promise<boolean> {
    try {
      await this.ensureInitialized();
      return true;
    } catch {
      return false;
    }
  }

  private extractTitle(content: string): string {
    // Extraer título del contenido (primera línea o primeros 50 caracteres)
    const firstLine = content.split('\n')[0];
    if (firstLine && firstLine.length < 100) {
      return firstLine.replace(/^#+\s*/, ''); // Remover markdown headers
    }
    return content.substring(0, 50) + '...';
  }
}
