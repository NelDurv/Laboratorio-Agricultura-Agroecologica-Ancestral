import { describe, it, expect } from 'vitest';
import { resolveRouteMeta } from '../constants/routeMeta';

describe('resolveRouteMeta — SEO por ruta', () => {
  it('resuelve una ruta conocida', () => {
    const meta = resolveRouteMeta('/campus');

    expect(meta.title).toBe('Campus — Laboratorio Respaldo Terra');
    expect(meta.notFound).toBe(false);
  });

  it('hereda los metadatos de la sección en rutas de detalle', () => {
    const meta = resolveRouteMeta('/biblioteca/protocolo-bocashi');

    expect(meta.title).toBe('Biblioteca — Laboratorio Respaldo Terra');
    expect(meta.notFound).toBe(false);
  });

  it('marca como 404 una ruta desconocida', () => {
    const meta = resolveRouteMeta('/ruta-inexistente');

    expect(meta.notFound).toBe(true);
    expect(meta.title).toContain('no encontrada');
  });

  it('ignora la barra final', () => {
    expect(resolveRouteMeta('/campus/').notFound).toBe(false);
    expect(resolveRouteMeta('/').notFound).toBe(false);
  });
});
