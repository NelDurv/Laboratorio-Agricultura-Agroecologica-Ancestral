import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import {
  MITOS,
  PILARES,
  NUMEROS_CLAVE,
  GLOSARIO,
  RECETAS,
  CASOS_EXITO,
  COMMUNITY_POSTS,
} from '../services/index-data';

/**
 * Contrato de los datasets que consume la UI.
 *
 * Se prueba la capa que usan los componentes (`index-data.ts`), no el lugar
 * fisico del dato: en F1 los arrays inline de `index.json` se sustituyen por
 * los archivos independientes y este test debe seguir pasando sin cambios.
 */
describe('Datasets contract (consumo de UI)', () => {
  it('mitos tiene las filas esperadas', () => {
    expect(Array.isArray(MITOS)).toBe(true);
    expect(MITOS.length).toBe(9);
  });

  it('pilares tiene las filas esperadas', () => {
    expect(Array.isArray(PILARES)).toBe(true);
    expect(PILARES.length).toBe(5);
  });

  it('numeros clave tiene las filas esperadas', () => {
    expect(Array.isArray(NUMEROS_CLAVE)).toBe(true);
    expect(NUMEROS_CLAVE.length).toBe(8);
  });

  it('glosario tiene 1383 terminos unicos y cada entrada tiene termino y definicion', () => {
    expect(Array.isArray(GLOSARIO)).toBe(true);
    expect(GLOSARIO.length).toBe(1383);
    const incomplete = GLOSARIO.filter(
      (g: any) => !g || !g.termino || !g.definicion
    );
    expect(incomplete).toEqual([]);
    const unique = new Set(
      GLOSARIO.map((g: any) => String(g.termino).trim().toLowerCase())
    );
    expect(unique.size).toBe(GLOSARIO.length);
  });

  it('las vistas de portada mantienen su tamano curado', () => {
    expect(RECETAS.length).toBe(3);
    expect(CASOS_EXITO.length).toBe(3);
  });
});

/**
 * F1: las copias inline de `index.json` se retiraron. El dato canonico vive en
 * `library/metadata/*.json` y se hidrata en `/api/knowledge/list`.
 */
describe('Datasets sin copias inline en index.json', () => {
  const index = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'library/metadata/index.json'), 'utf-8')
  );
  const inicio = index.items.find((i: any) => i.id === 'inicio');
  const glosarioItem = index.items.find((i: any) => i.id === 'glosario-completo');

  it('el item inicio no repite mitos, pilares ni numeros clave', () => {
    for (const key of [
      'mitos',
      'mitos_json',
      'pilares',
      'pilares_json',
      'numeros_clave',
      'numeros_clave_json',
    ]) {
      expect(inicio).not.toHaveProperty(key);
    }
  });

  it('el item glosario-completo no embebe las entradas del glosario', () => {
    expect(glosarioItem).not.toHaveProperty('glosario');
    expect(glosarioItem).toHaveProperty('terms_count');
    expect(glosarioItem.terms_count).toBe(1383);
  });

  it('los archivos canonicos de los datasets existen', () => {
    for (const file of [
      'mitos.json',
      'pilares.json',
      'numeros-clave.json',
      'glosario-completo.json',
    ]) {
      expect(fs.existsSync(path.join(process.cwd(), 'library/metadata', file))).toBe(true);
    }
  });
});

/**
 * F7 — índice slim del cliente.
 *
 * El buscador local debe cubrir los mismos nodos canónicos que el servidor.
 * `comunidad-qa.json` es la fuente; `client-index.json` es la copia que entra
 * en el bundle, recortada para respetar el gate F7.4 (+200 KB gzip sobre el
 * baseline de 205,25 kB). Se regenera con `npm run client:index`.
 */
describe('Índice slim del cliente (F7)', () => {
  const metadataDir = path.join(process.cwd(), 'library/metadata');
  const source = JSON.parse(fs.readFileSync(path.join(metadataDir, 'comunidad-qa.json'), 'utf-8'));
  const slim = JSON.parse(fs.readFileSync(path.join(metadataDir, 'client-index.json'), 'utf-8'));

  it('cubre todas las filas de la fuente canónica', () => {
    expect(Array.isArray(source)).toBe(true);
    expect(COMMUNITY_POSTS.length).toBe(source.length);
    expect(COMMUNITY_POSTS.length).toBeGreaterThan(0);
    expect(slim.count).toBe(source.length);
    expect(slim.source).toBe('library/metadata/comunidad-qa.json');
  });

  it('las filas conservan los campos que consume normalizeComunidad', () => {
    const incomplete = COMMUNITY_POSTS.filter(
      (p: any) => !p?.id || !p?.title || typeof p?.content !== 'string' || !p?.category
    );
    expect(incomplete).toEqual([]);

    const ids = new Set(COMMUNITY_POSTS.map((p: any) => p.id));
    expect(ids.size).toBe(COMMUNITY_POSTS.length);
  });

  it('recorta content dentro del limite declarado', () => {
    expect(typeof slim.content_limit).toBe('number');
    expect(slim.content_limit).toBeGreaterThan(0);

    const over = COMMUNITY_POSTS.filter(
      (p: any) => typeof p.content === 'string' && p.content.length > slim.content_limit
    );
    expect(over).toEqual([]);
  });

  it('el indice cabe en el presupuesto de gzip del gate F7.4', () => {
    // El índice es prácticamente todo el crecimiento del bundle: si supera los
    // 200 KB de presupuesto, el gate de `vite build` va a fallar. La medida
    // autoritativa sigue siendo el build; este corte evita subir
    // `content_limit` a ciegas.
    const raw = fs.readFileSync(path.join(metadataDir, 'client-index.json'));
    const gzip = zlib.gzipSync(raw, { level: 9 }).length;

    expect(gzip).toBeLessThan(200 * 1024);
  });
});
