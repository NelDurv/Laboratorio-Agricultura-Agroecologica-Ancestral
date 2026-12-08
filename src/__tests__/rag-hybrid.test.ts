import { describe, it, expect, vi, beforeEach } from 'vitest';

const getAllChunks = vi.fn();
const searchDocuments = vi.fn();

vi.mock('../../server/rag/embeddings', () => ({
  generateEmbedding: vi.fn(async () => [1, 0, 0]),
}));

vi.mock('../../server/rag/chroma-client', () => ({
  getAllChunks: (...args: unknown[]) => getAllChunks(...args),
  searchDocuments: (...args: unknown[]) => searchDocuments(...args),
  addDocuments: vi.fn(),
  getCollectionStats: vi.fn(async () => ({ count: 0, name: 'test' })),
  resetCollection: vi.fn(),
  invalidateCorpusCache: vi.fn(),
}));

import { Bm25Index, fuseRrf, isLikelyEnglish, normalizeForSearch, tokenizeEs, withinOneEdit } from '../../server/rag/lexical';
import { searchChunks } from '../../server/rag/chroma';

beforeEach(() => {
  getAllChunks.mockReset();
  searchDocuments.mockReset();
});

describe('tokenización y BM25 en español', () => {
  it('quita acentos, conserva la ñ y descarta palabras vacías', () => {
    expect(normalizeForSearch('¿Cómo preparo el Bocashi?')).toBe('¿como preparo el bocashi?');
    expect(tokenizeEs('Año de la papa')).toEqual(['año', 'papa']);
    expect(tokenizeEs('paso a paso')).toEqual([]);
  });

  it('ordena primero el documento con el término exacto', () => {
    const index = new Bm25Index([
      { id: 'compost', text: 'compostaje termófilo con materia orgánica' },
      { id: 'bocashi', text: 'el bocashi se prepara con salvado y melaza' },
      { id: 'riego', text: 'diseño de riego por goteo' },
    ]);

    const hits = index.search('cómo preparo bocashi', 3);
    expect(hits[0].id).toBe('bocashi');
    expect(hits.map(h => h.id)).not.toContain('riego');
  });

  it('tolera acentos y mayúsculas en la consulta', () => {
    const index = new Bm25Index([{ id: 'foto', text: 'La Fotosíntesis convierte luz en energía' }]);
    expect(index.search('FOTOSINTESIS')[0]?.id).toBe('foto');
  });

  it('tolera una errata o transliteración (bocashi ≈ bokashi)', () => {
    expect(withinOneEdit('bocashi', 'bokashi')).toBe(true);
    expect(withinOneEdit('bocashi', 'compost')).toBe(false);

    const index = new Bm25Index([
      { id: 'bokashi', text: 'Abonos Fermentados tipo Bokashi' },
      { id: 'humedad', text: 'manejo de la humedad en el almacenamiento' },
    ]);
    expect(index.search('cómo preparo bocashi')[0]?.id).toBe('bokashi');
  });

  it('detecta consultas en inglés para bajar el peso del BM25 español', () => {
    expect(isLikelyEnglish('how do I prepare bokashi step by step?')).toBe(true);
    expect(isLikelyEnglish('What is photosynthesis?')).toBe(true);
    expect(isLikelyEnglish('compost temperature')).toBe(false);
    expect(isLikelyEnglish('control de plagas con extractos vegetales')).toBe(false);
    expect(isLikelyEnglish('¿Qué es la fotosíntesis?')).toBe(false);
  });

  it('fusiona rankings con RRF sin depender de la escala', () => {
    const fused = fuseRrf([
      ['a', 'b', 'c'],
      ['c', 'd'],
    ]);
    // `c` aparece en ambos rankings y adelanta a `a`, que solo está en uno.
    expect(fused[0]).toBe('c');
    expect(fused.slice(0, 2)).toEqual(['c', 'a']);
    expect(fused).toHaveLength(4);
  });
});

describe('búsqueda híbrida (denso + BM25)', () => {
  it('combina ambas señales y recupera documentos solo léxicos', async () => {
    searchDocuments.mockResolvedValue([
      { id: 'denso', document: 'documento denso', metadata: { title: 'Denso', tags: 'glosario' }, distance: 0.1 },
      { id: 'ambos', document: 'bocashi con melaza', metadata: { title: 'Bocashi', tags: 'receta' }, distance: 0.5 },
    ]);
    getAllChunks.mockResolvedValue([
      { id: 'ambos', document: 'bocashi con melaza', metadata: { title: 'Bocashi', tags: 'receta' } },
      { id: 'lexico', document: 'bocashi paso a paso', metadata: { title: 'Preparación de Bocashi', tags: 'receta' } },
    ]);

    const results = await searchChunks('bocashi', 5, undefined, undefined, false);
    const ids = results.map(r => r.chunkId);

    expect(ids).toContain('ambos');
    expect(ids).toContain('lexico'); // no estaba en los candidatos densos
    expect(results.every(r => r.score <= 1)).toBe(true);
  });

  it('puntúa por fusión y no multiplica el score por coincidir una etiqueta', async () => {
    searchDocuments.mockResolvedValue([
      {
        id: 'avanzado',
        document: 'contenido sin el término',
        metadata: { title: 'Curso', tags: 'glosario,avanzado' },
        distance: 0.2,
      },
    ]);
    getAllChunks.mockResolvedValue([
      { id: 'avanzado', document: 'contenido sin el término', metadata: { title: 'Curso', tags: 'glosario,avanzado' } },
    ]);

    const [result] = await searchChunks('curso avanzado', 5, undefined, undefined, false);

    // 0.5 × 0.8 (denso) + 0.5 × 1.0 (la etiqueta «avanzado» es evidencia
    // léxica real) = 0.9. El boosting anterior lo dejaba en 1.04 (> 1).
    expect(result.score).toBeCloseTo(0.9, 5);
    expect(result.score).toBeLessThanOrEqual(1);
  });

  it('colapsa títulos repetidos para no llenar el top-K con el mismo resultado', async () => {
    searchDocuments.mockResolvedValue([
      { id: 'q1', document: 'humedad alta favorece hongos', metadata: { title: '¿Cómo manejo la humedad?', tags: 'comunidad' }, distance: 0.2 },
      { id: 'q2', document: 'una humedad alta favorece hongos', metadata: { title: '¿Cómo manejo la humedad?', tags: 'comunidad' }, distance: 0.25 },
      { id: 'q3', document: 'riego por goteo', metadata: { title: 'Riego localizado', tags: 'glosario' }, distance: 0.4 },
    ]);
    getAllChunks.mockResolvedValue([
      { id: 'q1', document: 'humedad alta favorece hongos', metadata: { title: '¿Cómo manejo la humedad?', tags: 'comunidad' } },
      { id: 'q2', document: 'una humedad alta favorece hongos', metadata: { title: '¿Cómo manejo la humedad?', tags: 'comunidad' } },
      { id: 'q3', document: 'riego por goteo', metadata: { title: 'Riego localizado', tags: 'glosario' } },
    ]);

    const results = await searchChunks('humedad', 5, undefined, undefined, false);

    expect(results.filter(r => r.title === '¿Cómo manejo la humedad?')).toHaveLength(1);
    expect(results.map(r => r.chunkId)).toContain('q3');
  });

  it('respeta los filtros de tipo y etiqueta en la señal léxica', async () => {
    searchDocuments.mockResolvedValue([]);
    getAllChunks.mockResolvedValue([
      { id: 'rec', document: 'caldo sulfocálcico', metadata: { title: 'Caldo', tags: 'receta', sourceType: 'receta' } },
      { id: 'doc', document: 'caldo sulfocálcico', metadata: { title: 'Guía', tags: 'biblioteca', sourceType: 'document' } },
    ]);

    const results = await searchChunks('caldo sulfocálcico', 5, 'receta', undefined, false);

    expect(results.map(r => r.chunkId)).toEqual(['rec']);
  });
});
