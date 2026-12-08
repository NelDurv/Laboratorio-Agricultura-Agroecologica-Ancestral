import { describe, it, expect } from 'vitest';
import { INTERNAL_GRAPH_FIELDS, stripInternalFields } from '../../scripts/graph-serialize';

describe('serialización del grafo (N-49)', () => {
  it('elimina los campos internos y conserva el resto', () => {
    const original = {
      id: 'n1',
      title: 'Compost',
      tags: ['suelo'],
      _normTags: new Set(['suelo']),
      _categories: ['suelo'],
      _derivedTags: ['compost'],
    };

    const [clean] = stripInternalFields([original]);

    expect(clean).toEqual({ id: 'n1', title: 'Compost', tags: ['suelo'] });
    expect(Object.keys(clean)).toHaveLength(3);
  });

  it('no muta los nodos originales', () => {
    const original: Record<string, unknown> = { id: 'n1', _normTags: new Set(['x']) };

    stripInternalFields([original]);

    expect(original._normTags).toBeInstanceOf(Set);
    expect(INTERNAL_GRAPH_FIELDS).toContain('_normTags');
  });

  it('el JSON resultante no contiene Sets convertidos en {}', () => {
    const json = JSON.stringify(stripInternalFields([{ id: 'a', _normTags: new Set(['x']) }]));

    expect(json).not.toContain('_normTags');
    expect(json).not.toContain('{}');
    expect(json).toBe('[{"id":"a"}]');
  });
});
