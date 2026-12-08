import { describe, it, expect } from 'vitest';
import { openapiSpec } from '../../server/swagger';
import { API_ENDPOINTS } from '../../server/routes/status';

const toOpenApiPath = (p: string) => p.replace(/:([^/]+)/g, '{$1}');

describe('Swagger derivado del manifiesto (N-21)', () => {
  it('documenta exactamente los endpoints montados', () => {
    const documented = new Set<string>();
    for (const [path, item] of Object.entries(openapiSpec.paths as Record<string, any>)) {
      for (const method of Object.keys(item)) {
        documented.add(`${method.toUpperCase()} ${path}`);
      }
    }

    const real = new Set(API_ENDPOINTS.map(e => `${e.methods[0]} ${toOpenApiPath(e.path)}`));

    // Comparación en ambos sentidos: ni rutas fantasma ni endpoints sin documentar.
    expect([...documented].sort()).toEqual([...real].sort());
  });

  it('no documenta las rutas eliminadas de la API antigua', () => {
    const paths = Object.keys(openapiSpec.paths);
    for (const phantom of ['/api/courses', '/api/documents', '/api/recipes', '/api/campus', '/api/glossary', '/api/search', '/api/sitemap', '/api/ai-manifest', '/api/recommend']) {
      expect(paths).not.toContain(phantom);
    }
  });

  it('incluye el manifiesto de estado y agrovoc', () => {
    expect(openapiSpec.paths['/api/status'].get).toBeDefined();
    expect(openapiSpec.paths['/api/agrovoc'].get).toBeDefined();
    expect(openapiSpec.paths['/api/agrovoc/{id}'].get).toBeDefined();
  });
});
