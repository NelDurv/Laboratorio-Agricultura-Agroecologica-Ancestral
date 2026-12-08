/**
 * Utilidades de texto compartidas por los indexadores RAG (N-40/N-41/N-42).
 *
 * Antes había dos `slugify` (chunker y library-indexer) con reglas distintas
 * y sin protección contra colisiones: dos temas de curso con el mismo prefijo
 * generaban el mismo id de chunk y el segundo pisaba al primero en Chroma.
 */

import { createHash } from 'crypto';

const ACCENTS = /[\u0300-\u036f]/g;
export const DEFAULT_CHUNK_SIZE = 750;

/** Slug legible: minúsculas, sin acentos, solo `[a-z0-9-]`. */
export function slugify(text: string, maxLength = 60): string {
  const base = text
    .toLowerCase()
    .normalize('NFD')
    .replace(ACCENTS, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const cut = base.slice(0, maxLength).replace(/-+$/g, '');
  return cut || 'item';
}

/**
 * Slug estable y único: prefijo legible + hash del texto original.
 * El hash depende solo del texto, así que reindexar produce los mismos ids.
 */
export function slugifyId(text: string, maxLength = 40): string {
  const hash = createHash('sha1').update(text, 'utf8').digest('hex').slice(0, 8);
  return `${slugify(text, maxLength)}-${hash}`;
}

/**
 * Divide en trozos de como máximo `maxLen` respetando frases.
 * Si una frase (o un bloque sin puntuación) supera el límite, se parte por
 * palabras y, como último recurso, por caracteres: nunca devuelve un chunk
 * más grande que `maxLen`.
 */
export function chunkText(text: string, maxLength = DEFAULT_CHUNK_SIZE): string[] {
  const clean = (text || '').trim();
  if (!clean) return [];
  if (clean.length <= maxLength) return [clean];

  const chunks: string[] = [];
  const sentences = clean.split(/(?<=[.!?])\s+/);
  let current = '';

  const pushCurrent = () => {
    if (current.trim()) chunks.push(current.trim());
    current = '';
  };

  for (const sentence of sentences) {
    if ((current ? current.length + 1 : 0) + sentence.length <= maxLength) {
      current += (current ? ' ' : '') + sentence;
      continue;
    }

    pushCurrent();

    if (sentence.length <= maxLength) {
      current = sentence;
      continue;
    }

    // Frase gigante: partir por palabras y luego por caracteres.
    for (const piece of splitLongText(sentence, maxLength)) {
      chunks.push(piece);
    }
  }

  pushCurrent();
  return chunks;
}

function splitLongText(text: string, maxLength: number): string[] {
  const out: string[] = [];
  let current = '';

  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (word.length > maxLength) {
      if (current) {
        out.push(current);
        current = '';
      }
      for (let i = 0; i < word.length; i += maxLength) {
        out.push(word.slice(i, i + maxLength));
      }
      continue;
    }

    if (current && current.length + 1 + word.length > maxLength) {
      out.push(current);
      current = word;
    } else {
      current += (current ? ' ' : '') + word;
    }
  }

  if (current) out.push(current);
  return out;
}
