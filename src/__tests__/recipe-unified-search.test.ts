import { describe, expect, it, vi } from 'vitest';

const markdownRecipes = vi.hoisted(() => [{
  id: 'compost-te',
  type: 'recipe',
  title: 'Té de compost',
  description: 'Preparación tradicional.',
  fullText: 'Mezclar el compost maduro con agua y airear la preparación.',
  category: 'recetas tradicionales',
  tags: ['compost'],
}]);

vi.mock('../services/index-data', () => ({
  COURSES: [],
  COURSES32: [],
  BIBLIOTECA: markdownRecipes,
  RECETAS: [],
  GLOSARIO: [],
  PILARES: [],
  MITOS: [],
  CASOS_EXITO: [],
  NUMEROS_CLAVE: [],
  SUBTEMAS: {},
  COMMUNITY_POSTS: [],
}));

import { buildUnifiedIndex } from '../core/search/unifiedIndex';

describe('Markdown recipe search integration', () => {
  it('adds recipe body and recipe type to the unified local-search index', () => {
    const recipe = buildUnifiedIndex().find(item => item.id === 'compost-te');

    expect(recipe).toMatchObject({
      type: 'recipe',
      title: 'Té de compost',
      fullText: 'Mezclar el compost maduro con agua y airear la preparación.',
      category: 'recetas',
    });
  });
});
