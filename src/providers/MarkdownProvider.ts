// src/providers/MarkdownProvider.ts
// Provider que lee archivos Markdown de library/content/

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { IKnowledgeProvider, KnowledgeItem, SearchOptions, KnowledgeItemType } from './IProvider';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LIBRARY_PATH = path.resolve(__dirname, '../../library/content');
const METADATA_PATH = path.resolve(__dirname, '../../library/metadata/index.json');

interface MetadataIndex {
  generated_at: string;
  version: string;
  items: Array<{
    id?: string;
    type?: string;
    title?: string;
    category?: string[];
    tags?: string[];
    path?: string;
    [key: string]: any;
  }>;
}

export class MarkdownProvider implements IKnowledgeProvider {
  readonly name = 'markdown';
  private metadata: MetadataIndex | null = null;

  constructor() {
    this.loadMetadata();
  }

  private loadMetadata() {
    try {
      if (fs.existsSync(METADATA_PATH)) {
        const content = fs.readFileSync(METADATA_PATH, 'utf-8');
        this.metadata = JSON.parse(content);
      }
    } catch (error) {
      console.error('Error loading metadata:', error);
    }
  }

  private parseFrontmatter(content: string): { metadata: Record<string, any>; body: string } {
    const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!match) {
      return { metadata: {}, body: content };
    }

    const metadata: Record<string, any> = {};
    const lines = match[1].split('\n');
    let currentKey = '';
    let currentArray: string[] = [];

    for (const line of lines) {
      if (line.startsWith('  - ')) {
        currentArray.push(line.substring(4).replace(/^"|"$/g, ''));
      } else if (line.includes(':')) {
        if (currentKey && currentArray.length > 0) {
          metadata[currentKey] = currentArray;
          currentArray = [];
        }
        const [key, ...valueParts] = line.split(':');
        const value = valueParts.join(':').trim();
        currentKey = key.trim();
        if (value) {
          metadata[currentKey] = value.replace(/^"|"$/g, '');
        }
      }
    }
    if (currentKey && currentArray.length > 0) {
      metadata[currentKey] = currentArray;
    }

    return { metadata, body: match[2] };
  }

  private toArray(val: any): string[] {
    if (Array.isArray(val)) return val;
    if (typeof val === 'string') return [val];
    return [];
  }

  private async getAllItems(): Promise<KnowledgeItem[]> {
    const items: KnowledgeItem[] = [];

    if (!this.metadata || !this.metadata.items) {
      return items;
    }

    for (const meta of this.metadata.items) {
      const filePath = path.resolve(__dirname, '../../', meta.path || '');
      
      if (!fs.existsSync(filePath)) {
        continue;
      }

      try {
        const content = fs.readFileSync(filePath, 'utf-8');
        const { metadata: frontmatter, body } = this.parseFrontmatter(content);

        items.push({
          id: meta.id || path.basename(filePath, '.md'),
          type: (meta.type as KnowledgeItemType) || 'document',
          title: meta.title || frontmatter.title || path.basename(filePath, '.md'),
          content: body,
          summary: body.substring(0, 200),
          metadata: {
            source: 'library',
            path: meta.path,
            ...frontmatter,
            ...meta,
            category: this.toArray(meta.category || frontmatter.category),
            tags: this.toArray(meta.tags || frontmatter.tags),
          },
        });
      } catch (error) {
        console.error(`Error reading ${filePath}:`, error);
      }
    }

    return items;
  }

  async search(query: string, options?: SearchOptions): Promise<KnowledgeItem[]> {
    const items = await this.getAllItems();
    const queryLower = query.toLowerCase();
    const limit = options?.limit || 10;

    const results = items
      .map(item => {
        let score = 0;
        const matches: string[] = [];

        if (item.title.toLowerCase().includes(queryLower)) {
          score += 10;
          matches.push(`title: ${item.title}`);
        }

        if (item.content?.toLowerCase().includes(queryLower)) {
          score += 5;
          const index = item.content.toLowerCase().indexOf(queryLower);
          const snippet = item.content.substring(Math.max(0, index - 50), index + query.length + 50);
          matches.push(`content: ...${snippet}...`);
        }

        if (item.metadata.tags?.some((tag: string) => tag.toLowerCase().includes(queryLower))) {
          score += 3;
          matches.push('tags');
        }

        if (item.metadata.category?.some((cat: string) => cat.toLowerCase().includes(queryLower))) {
          score += 2;
          matches.push('category');
        }

        return { ...item, score, matches };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return results;
  }

  async get(id: string): Promise<KnowledgeItem | null> {
    const items = await this.getAllItems();
    return items.find(item => item.id === id) || null;
  }

  async list(options?: SearchOptions): Promise<KnowledgeItem[]> {
    let items = await this.getAllItems();
    const limit = options?.limit || items.length;

    if (options?.filters) {
      if (options.filters.type) {
        items = items.filter(item => item.type === options.filters.type);
      }
      if (options.filters.category) {
        items = items.filter(item => 
          item.metadata.category?.includes(options.filters.category)
        );
      }
      if (options.filters.tags) {
        const tags = Array.isArray(options.filters.tags) 
          ? options.filters.tags 
          : [options.filters.tags];
        items = items.filter(item =>
          tags.some((tag: string) => item.metadata.tags?.includes(tag))
        );
      }
    }

    if (!options?.includeContent) {
      items = items.map(({ content, ...rest }) => rest as KnowledgeItem);
    }

    return items.slice(0, limit);
  }

  async healthcheck(): Promise<boolean> {
    try {
      return fs.existsSync(LIBRARY_PATH) && this.metadata !== null;
    } catch {
      return false;
    }
  }
}
