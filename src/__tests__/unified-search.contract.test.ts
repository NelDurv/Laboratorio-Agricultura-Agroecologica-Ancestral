import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  sourceTypeFor,
  normalizeScore,
  toHeaderResult,
  toHeaderResults,
  selectHeaderResults,
  hasUsableConfidence,
  MIN_HEADER_SCORE,
  MIN_RAG_CONFIDENCE,
} from '../../server/knowledge/unified-mapper';
import { API_ENDPOINTS } from '../../server/routes/status';
import { openapiSpec } from '../../server/swagger';

/**
 * El buscador del header llamaba a `/api/search/unified`, que no estaba
 * montado (404): la UI solo mostraba "No se encontraron resultados".
 * Estos tests fijan el contrato del endpoint y su mapeo al shape de la UI.
 */
describe('Contrato de /api/search/unified', () => {
  it('el endpoint esta montado y documentado', () => {
    const paths = API_ENDPOINTS.map(e => e.path);
    expect(paths).toContain('/api/search/unified');
    expect(openapiSpec.paths['/api/search/unified']?.get).toBeDefined();
  });

  it('la UI consume exactamente ese endpoint', () => {
    const component = fs.readFileSync(
      path.join(process.cwd(), 'src/components/UnifiedSearch.tsx'),
      'utf-8'
    );
    expect(component).toContain('/api/search/unified');
    // No debe quedar ninguna llamada a rutas de la API antigua.
    expect(component).not.toMatch(/fetch\(`\/api\/search\?/);
  });

  it('el buscador esta montado en el header', () => {
    // Existia el componente pero no se renderizaba: el header solo tenia un
    // enlace a Biblioteca y los resultados nunca se veian.
    const navbar = fs.readFileSync(
      path.join(process.cwd(), 'src/components/Navbar.tsx'),
      'utf-8'
    );
    expect(navbar).toMatch(/<UnifiedSearch\b/);
  });

  it('no reaparece el endpoint fantasma /api/search', () => {
    expect(openapiSpec.paths['/api/search']).toBeUndefined();
  });
});

describe('Mapeo de resultados al shape del header', () => {
  it('traduce tipos del engine a los tipos de navegacion de la UI', () => {
    expect(sourceTypeFor('course')).toBe('course');
    expect(sourceTypeFor('course-advanced')).toBe('course32');
    expect(sourceTypeFor('recipe')).toBe('receta');
    expect(sourceTypeFor('document')).toBe('biblioteca');
    expect(sourceTypeFor('manual')).toBe('biblioteca');
    expect(sourceTypeFor('video')).toBe('biblioteca');
    expect(sourceTypeFor('audio')).toBe('biblioteca');
    expect(sourceTypeFor('glossary')).toBe('glossary');
  });

  it('normaliza el score contra el mejor resultado y lo acota a [0,1]', () => {
    expect(normalizeScore(10, 10)).toBe(1);
    expect(normalizeScore(5, 10)).toBe(0.5);
    expect(normalizeScore(0, 10)).toBe(0);
    expect(normalizeScore(undefined, 10)).toBe(0);
    expect(normalizeScore(2, 0)).toBe(0);
  });

  it('produce el shape que consume UnifiedSearch', () => {
    const result = toHeaderResult(
      {
        id: 'protocolo-bocashi',
        type: 'document',
        title: 'Protocolo de Bokashi',
        summary: '  Protocolo   detallado ',
        metadata: { tags: ['bokashi', '', 3] },
        score: 8,
      },
      10
    );

    expect(result).toEqual({
      chunkId: 'protocolo-bocashi',
      text: 'Protocolo detallado',
      source: 'protocolo-bocashi',
      sourceType: 'biblioteca',
      title: 'Protocolo de Bokashi',
      tags: ['bokashi'],
      score: 0.8,
    });
  });

  it('respeta metadata.sourceType del RAG (curso -> campus)', () => {
    const asCourse = toHeaderResult(
      {
        id: 'rag-abc',
        type: 'document',
        title: 'Abonos Fermentados tipo Bokashi',
        metadata: { sourceType: 'course32', tags: 'curso' },
        score: 0.9,
      },
      1
    );
    expect(asCourse.sourceType).toBe('course32');

    const asRecipe = toHeaderResult(
      { id: 'rag-def', type: 'document', title: 'Biol', metadata: { sourceType: 'receta' } },
      1
    );
    expect(asRecipe.sourceType).toBe('receta');

    const asGlossary = toHeaderResult(
      { id: 'rag-ghi', type: 'document', title: 'Humus', metadata: { sourceType: 'glosario' } },
      1
    );
    expect(asGlossary.sourceType).toBe('glossary');
  });

  it('ignora sourceType desconocido y usa el type del item', () => {
    const result = toHeaderResult(
      { id: 'x', type: 'course', title: 'X', metadata: { sourceType: 'inventado' } },
      1
    );
    expect(result.sourceType).toBe('course');
  });

  it('usa content si falta summary y tolera metadata ausente', () => {
    const result = toHeaderResult(
      { id: 'x', type: 'glossary', title: 'X', content: 'Definicion', score: 1 },
      1
    );
    expect(result.text).toBe('Definicion');
    expect(result.tags).toEqual([]);
    expect(result.sourceType).toBe('glossary');
  });

  it('normaliza una lista completa con un solo maximo', () => {
    const results = toHeaderResults([
      { id: 'a', type: 'course', title: 'A', score: 4 },
      { id: 'b', type: 'document', title: 'B', score: 2 },
      { id: 'c', type: 'recipe', title: 'C' },
    ]);
    expect(results.map(r => r.score)).toEqual([1, 0.5, 0]);
    expect(results.map(r => r.sourceType)).toEqual(['course', 'biblioteca', 'receta']);
  });

  it('deduplica el mismo documento servido por markdown y por el RAG', () => {
    const results = toHeaderResults([
      { id: 'protocolo-bocashi', type: 'document', title: 'Protocolo de Bokashi', score: 10 },
      { id: 'bokashi-avanzado', type: 'course', title: 'Bokashi Avanzado', score: 9 },
      { id: 'rag-abc', type: 'document', title: 'Protocolo de Bokashí', score: 0.8 },
      { id: 'rag-def', type: 'document', title: '  protocolo   de bokashi ', score: 0.7 },
    ]);
    expect(results.map(r => r.chunkId)).toEqual(['protocolo-bocashi', 'bokashi-avanzado']);
  });

  it('descarta el ruido del RAG cuando hay un match markdown fuerte', () => {
    const results = toHeaderResults([
      { id: 'protocolo-bocashi', type: 'document', title: 'Protocolo de Bokashi', score: 10.7 },
      { id: 'rag-abc', type: 'document', title: 'Protocolo de Bokashi', score: 0.82 },
      { id: 'rag-def', type: 'comunidad', title: 'Compactacion del suelo', score: 0.23 },
    ]);
    const selected = selectHeaderResults(results, 10);
    expect(selected.map(r => r.chunkId)).toEqual(['protocolo-bocashi']);
    expect(MIN_HEADER_SCORE).toBeGreaterThan(0);
  });

  it('respeta el topK despues de filtrar y mantiene el orden', () => {
    const results = toHeaderResults([
      { id: 'a', type: 'course', title: 'A', score: 10 },
      { id: 'b', type: 'document', title: 'B', score: 5 },
      { id: 'c', type: 'document', title: 'C', score: 0.1 },
      { id: 'd', type: 'document', title: 'D', score: 1 },
    ]);
    expect(selectHeaderResults(results, 2).map(r => r.chunkId)).toEqual(['a', 'b']);
  });

  it('ignora scores NaN al calcular el maximo (no anula el resto)', () => {
    // El engine devuelve `score: NaN` en algunos items (JSON lo serializa como
    // null). Antes, un solo NaN contagiaba Math.max y dejaba todos los
    // porcentajes a 0, vaciando el dropdown (p. ej. q=ORP).
    const results = toHeaderResults([
      { id: 'orp-medidor', type: 'manual', title: 'Como usar el medidor ORP', score: 10.7 },
      { id: 'rag-abc', type: 'glosario', title: 'ORP', score: 0.82 },
      { id: 'roto', type: 'document', title: 'Roto', score: NaN },
      { id: 'sin-score', type: 'document', title: 'Sin score' },
    ]);
    const scores = results.map(r => r.score);
    expect(scores[0]).toBe(1);
    expect(scores[1]).toBeCloseTo(0.0766, 4);
    expect(scores.slice(2)).toEqual([0, 0]);
    expect(selectHeaderResults(results, 10).map(r => r.chunkId)).toEqual(['orp-medidor']);
  });

  it('descarta los chunks del RAG con confianza de ruido', () => {
    // En modo fallback el RAG siempre devuelve 10 vecinos, incluso para basura.
    expect(hasUsableConfidence({ id: 'rag-abc', metadata: { confidence: 0.32 } })).toBe(false);
    expect(hasUsableConfidence({ id: 'rag-abc', metadata: { confidence: MIN_RAG_CONFIDENCE - 0.01 } })).toBe(false);
    expect(hasUsableConfidence({ id: 'rag-abc', metadata: { confidence: 0.85 } })).toBe(true);
    // Sin confianza no se puede juzgar: se conserva.
    expect(hasUsableConfidence({ id: 'rag-abc' })).toBe(true);
    expect(hasUsableConfidence({ id: 'rag-abc', metadata: { confidence: 'alta' } })).toBe(true);
    // Los resultados de markdown nunca se descartan por este criterio.
    expect(hasUsableConfidence({ id: 'protocolo-bocashi', metadata: { confidence: 0 } })).toBe(true);
  });
});
