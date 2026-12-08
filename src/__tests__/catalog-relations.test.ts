import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildCatalog } from '../../scripts/lib/catalog';
import { getCatalogRelatedResourceIds } from '../core/search/unifiedIndex';
import { buildEdges } from '../core/knowledge/graph';
import type { KnowledgeNode } from '../core/knowledge/types';

const temporaryRoots: string[] = [];

function createCatalogRoot(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'terra-catalog-relations-'));
  temporaryRoots.push(root);
  return root;
}

function writeDocument(root: string, id: string, relationFields = '', type = 'manual'): void {
  const filePath = path.join(root, 'library', 'content', 'manuals', `${id}.md`);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `---
id: ${id}
type: ${type}
title: Manual ${id}
created_at: 2026-12-08
updated_at: 2026-12-08
version: 1
${relationFields}---
# Manual ${id}

Contenido suficiente para indexar este documento y relacionarlo con otros
materiales de la biblioteca de forma explícita y verificable.
`, 'utf8');
}

function toKnowledgeNode(item: ReturnType<typeof buildCatalog>['items'][number]): KnowledgeNode {
  return {
    id: item.id,
    type: 'manual',
    title: item.title,
    description: '',
    fullText: typeof item.fullText === 'string' ? item.fullText : '',
    tags: [],
    keywords: [],
    relatedTo: getCatalogRelatedResourceIds(item),
    taxons: [],
  };
}

afterEach(() => {
  for (const root of temporaryRoots.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

describe('curated catalog relationships', () => {
  it('validates catalog IDs and builds one curated graph edge', () => {
    const root = createCatalogRoot();
    writeDocument(root, 'manual-a', 'related_resources:\n  - manual-b\n');
    writeDocument(root, 'manual-b');

    const catalog = buildCatalog(root);
    expect(catalog.issues).toEqual([]);
    const source = catalog.items.find(item => item.id === 'manual-a');
    expect(source).toBeDefined();
    expect(getCatalogRelatedResourceIds(source!)).toEqual(['manual-b']);

    expect(buildEdges(catalog.items.map(toKnowledgeNode))).toEqual([
      { sourceId: 'manual-a', targetId: 'manual-b', relation: 'related', strength: 1 },
    ]);
  });

  it('reports missing, self, duplicate, and malformed relationship references', () => {
    const root = createCatalogRoot();
    writeDocument(root, 'manual-a', `related_resources:
  - manual-missing
  - manual-a
  - manual-b
  - manual-b
`);
    writeDocument(root, 'manual-b');
    writeDocument(root, 'manual-c', 'related_resources: manual-b\n');
    writeDocument(root, 'research-only', '', 'research');
    writeDocument(root, 'manual-d', 'related_resources:\n  - research-only\n');
    writeDocument(root, 'research-source', 'related_resources:\n  - manual-a\n', 'research');

    const issues = buildCatalog(root).issues;
    expect(issues).toEqual(expect.arrayContaining([
      expect.stringContaining('related_resources referencia un ID inexistente "manual-missing"'),
      expect.stringContaining('related_resources no puede apuntar al mismo ID "manual-a"'),
      expect.stringContaining('related_resources repite el ID "manual-b"'),
      expect.stringContaining('related_resources debe ser una lista de IDs del catálogo'),
      expect.stringContaining('related_resources referencia un ID que no tiene nodo en el grafo "research-only"'),
      expect.stringContaining('related_resources solo se admite en recursos indexables de Biblioteca'),
    ]));
  });

  it('accepts a course as a graph-backed relation target', () => {
    const root = createCatalogRoot();
    writeDocument(root, 'manual-a', 'related_resources:\n  - course-one\n');
    writeDocument(root, 'course-one', '', 'course');

    expect(buildCatalog(root).issues).toEqual([]);
  });

  it('merges current course relations and the new resource references without duplicates', () => {
    expect(getCatalogRelatedResourceIds({
      related_resources: ['manual-a', 'shared-id'],
      related_courses: ['course-1'],
      relatedCourses: ['course-1', 'shared-id'],
    })).toEqual(['manual-a', 'shared-id', 'course-1']);
  });
});
