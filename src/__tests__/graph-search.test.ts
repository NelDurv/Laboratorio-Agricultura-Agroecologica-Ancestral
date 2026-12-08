import { describe, it, expect } from 'vitest';
import { searchNodes, buildKnowledgeGraph } from '../core/knowledge/graph';

describe('searchNodes — relevancia y tolerancia a erratas', () => {
  it('encuentra el protocolo de Bokashi aunque se escriba "bocashi" y con muletillas', () => {
    const titles = searchNodes('¿Cómo preparo bocashi paso a paso?')
      .slice(0, 5)
      .map(n => n.title.toLowerCase());

    expect(titles.some(t => t.includes('bokashi'))).toBe(true);
  });

  it('no devuelve glosarios que solo coinciden con "paso"', () => {
    const results = searchNodes('¿Cómo preparo bocashi paso a paso?').slice(0, 3);

    expect(results.some(n => n.title.toLowerCase().includes('condensación'))).toBe(false);
  });

  it('mantiene la búsqueda por término exacto', () => {
    const first = searchNodes('humedad')[0];

    expect(first.title.toLowerCase()).toContain('humedad');
  });

  it('tolera plurales y palabras incompletas', () => {
    const titles = searchNodes('micorriza').slice(0, 3).map(n => n.title.toLowerCase());

    expect(titles.some(t => t.includes('micorriza'))).toBe(true);
  });

  it('no inventa resultados sin coincidencias', () => {
    expect(searchNodes('xilofonozz')).toHaveLength(0);
  });
});

/**
 * F7 — los 2 468 hilos de la comunidad entran en el índice del cliente.
 *
 * Antes `COMMUNITY_POSTS` venía vacío de `index.json` y ninguna pregunta del
 * foro era localizable. Se busca por el título real de un hilo para no fijar
 * una palabra concreta en el test.
 */
describe('searchNodes — cobertura de la comunidad (F7)', () => {
  it('devuelve el hilo cuando se busca por su título', () => {
    const community = buildKnowledgeGraph().nodes.filter(n => n.id.startsWith('comunidad:'));

    expect(community.length).toBeGreaterThan(2000);

    const sample = community.find(n => n.title.length > 40);
    expect(sample).toBeDefined();

    const ids = searchNodes(sample!.title).map(n => n.id);
    expect(ids).toContain(sample!.id);
  });
});
