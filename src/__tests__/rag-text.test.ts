import { describe, it, expect } from 'vitest';
import { slugify, slugifyId, chunkText } from '../../server/rag/text';

describe('slugify (N-40)', () => {
  it('quita acentos, mayúsculas y puntuación', () => {
    expect(slugify('Agricultura Agroecológica')).toBe('agricultura-agroecologica');
    expect(slugify('¿Ñandú? ¡Sí!')).toBe('nandu-si');
  });

  it('recorta a maxLength sin dejar guiones colgando', () => {
    const slug = slugify('compostaje termofílico de residuos agrícolas', 20);
    expect(slug.length).toBeLessThanOrEqual(20);
    expect(slug.endsWith('-')).toBe(false);
  });

  it('devuelve "item" si no queda nada utilizable', () => {
    expect(slugify('¿¡!?')).toBe('item');
    expect(slugify('')).toBe('item');
  });
});

describe('slugifyId (N-41)', () => {
  it('es estable entre llamadas (reindexar no cambia ids)', () => {
    const text = 'Elaboración de compost tipo Berkeley';
    expect(slugifyId(text)).toBe(slugifyId(text));
    expect(slugifyId(text)).toMatch(/-[0-9a-f]{8}$/);
  });

  it('separa temas que comparten el mismo prefijo legible', () => {
    const a = 'Manejo integrado de plagas en el cultivo de papa';
    const b = 'Manejo integrado de plagas en el cultivo de maíz';

    expect(slugify(a, 40)).toBe(slugify(b, 40));
    expect(slugifyId(a)).not.toBe(slugifyId(b));
  });
});

describe('chunkText (N-42)', () => {
  it('devuelve lista vacía para texto vacío o solo espacios', () => {
    expect(chunkText('')).toEqual([]);
    expect(chunkText('   \n\t ')).toEqual([]);
  });

  it('no parte un texto corto', () => {
    const text = 'Una frase breve.';
    expect(chunkText(text)).toEqual([text]);
  });

  it('mantiene juntos pasajes de hasta 750 caracteres por defecto', () => {
    const text = Array.from({ length: 10 }, (_, i) =>
      `Sección ${i} describe prácticas de conservación de suelo y agua.`,
    ).join(' ');

    expect(text.length).toBeGreaterThan(600);
    expect(text.length).toBeLessThanOrEqual(750);
    expect(chunkText(text)).toEqual([text]);
  });

  it('respeta el límite de caracteres con texto normal', () => {
    const text = Array.from({ length: 60 }, (_, i) => `Frase número ${i} sobre compostaje.`).join(' ');
    const chunks = chunkText(text, 200);

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(200);
      expect(chunk.trim()).toBe(chunk);
    }
  });

  it('parte frases gigantes sin puntuación y palabras más largas que el límite', () => {
    const sinPuntos = 'palabra '.repeat(100).trim();
    const palabraGigante = 'x'.repeat(500);
    const chunks = chunkText(`${sinPuntos} ${palabraGigante}`, 120);

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(120);
    }
    // El último trozo no puede superar el límite aunque la "palabra" sea enorme.
    expect(chunks.join('')).toContain('x'.repeat(120));
  });

  it('conserva el contenido completo de las frases al unir los trozos', () => {
    const text =
      'Las micorrizas mejoran la absorción de fósforo. ' +
      'El compost maduro huele a tierra de bosque. ' +
      'Los abonos verdes fijan nitrógeno atmosférico.';
    const chunks = chunkText(text, 70);

    expect(chunks.join(' ')).toBe(text);
  });
});
