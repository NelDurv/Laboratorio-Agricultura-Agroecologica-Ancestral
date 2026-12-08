import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildCatalog } from '../../scripts/lib/catalog';
import { buildRecipeDocumentChunks } from '../../server/rag/chunker';

describe('Markdown recipe ingestion', () => {
  it('derives searchable fullText from a recipe document body', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'terra-recipe-catalog-'));
    const recipePath = path.join(root, 'library', 'content', 'recipes', 'compost-te.md');
    fs.mkdirSync(path.dirname(recipePath), { recursive: true });

    fs.writeFileSync(recipePath, `---
id: compost-te
type: recipe
title: Té de compost
description: Preparación tradicional de extracto de compost.
created_at: 2026-12-08
updated_at: 2026-12-08
version: 1
---
# Té de compost

Este procedimiento describe cómo preparar y aplicar el extracto en condiciones
locales, conservando el contexto y las observaciones de quien comparte la práctica.
`, 'utf8');

    try {
      const item = buildCatalog(root).items.find(candidate => candidate.id === 'compost-te');
      expect(item?.path).toBe('library/content/recipes/compost-te.md');
      expect(item?.fullText).toContain('conservando el contexto');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('creates source-traceable RAG chunks and rejects IDs already owned by home-recetas', () => {
    const document = {
      id: 'compost-te',
      type: 'recipe',
      title: 'Té de compost',
      description: 'Preparación tradicional.',
      fullText: `${'A'.repeat(800)}. ${'B'.repeat(800)}.`,
    };

    const chunks = buildRecipeDocumentChunks([document]);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.map((chunk, index) => chunk.id)).toEqual(
      chunks.map((_, index) => `rec__compost-te__p${index}`),
    );
    expect(chunks.every(chunk =>
      chunk.text.length <= 750 &&
      chunk.source === 'compost-te' &&
      chunk.sourceType === 'receta',
    )).toBe(true);

    expect(() => buildRecipeDocumentChunks([document], [{ id: 'compost-te' }]))
      .toThrow(/duplican IDs del dataset home-recetas/);

    expect(buildRecipeDocumentChunks(
      [{ ...document, role: 'home-view' }],
      [{ id: 'compost-te' }],
    )).toEqual([]);
  });
});
