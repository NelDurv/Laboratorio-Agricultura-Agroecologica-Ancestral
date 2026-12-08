// src/providers/IProvider.ts
// Contrato maestro del Knowledge OS

export type KnowledgeItemType = 
  | 'document' 
  | 'course' 
  | 'course-advanced'
  | 'recipe' 
  | 'video' 
  | 'audio' 
  | 'concept'
  | 'term'
  | 'manual'
  | 'glossary';

export interface KnowledgeItem {
  id: string;
  type: KnowledgeItemType;
  title: string;
  content?: string;
  summary?: string;
  metadata: {
    source: string;
    path?: string;
    author?: string;
    date?: string;
    language?: string;
    confidence?: number;
    tags?: string[];
    category?: string[];
    [key: string]: any;
  };
  score?: number;
  matches?: string[];
}

export interface SearchOptions {
  limit?: number;
  threshold?: number;
  filters?: Record<string, any>;
  fields?: string[];
  includeContent?: boolean;
}

export interface IKnowledgeProvider {
  readonly name: string;
  search(query: string, options?: SearchOptions): Promise<KnowledgeItem[]>;
  get(id: string): Promise<KnowledgeItem | null>;
  list(options?: SearchOptions): Promise<KnowledgeItem[]>;
  healthcheck?(): Promise<boolean>;
}
