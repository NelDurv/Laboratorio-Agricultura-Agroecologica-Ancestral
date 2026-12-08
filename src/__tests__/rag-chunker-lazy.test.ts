import fs from 'fs';
import { describe, it, expect, vi, afterEach } from 'vitest';

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('chunker — carga perezosa de la biblioteca (N-39)', () => {
  it('no lee index.json solo por importar el módulo', async () => {
    vi.resetModules();
    const spy = vi.spyOn(fs, 'readFileSync');

    await import('../../server/rag/chunker');

    expect(spy).not.toHaveBeenCalled();
  });

  it('memoiza la carga y clearLibraryCache la invalida', async () => {
    vi.resetModules();
    const mod = await import('../../server/rag/chunker');

    const first = mod.getLibraryData();
    expect(mod.getLibraryData()).toBe(first);
    expect(first.COURSES.length).toBeGreaterThan(0);

    mod.clearLibraryCache();
    const second = mod.getLibraryData();
    expect(second).not.toBe(first);
    expect(second.COURSES).toEqual(first.COURSES);
  });

  it('chunkAllContent usa los datos cargados por getLibraryData', async () => {
    vi.resetModules();
    const mod = await import('../../server/rag/chunker');

    const chunks = mod.chunkAllContent();

    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks.some((chunk) => chunk.id === 'hero')).toBe(true);
    expect(chunks.some((chunk) => chunk.sourceType === 'course')).toBe(true);
  });

  it('las partes de un nodo largo no repiten el texto de embedding (F6)', async () => {
    vi.resetModules();
    const mod = await import('../../server/rag/chunker');
    const chunks = mod.chunkAllContent();

    // Agrupa por el id base (`kn__x` para `kn__x__p0`, `kn__x__p1`…).
    const partsByBase = new Map<string, ChunkLike[]>();
    for (const chunk of chunks) {
      const base = chunk.id.replace(/__p\d+$/, '');
      if (base === chunk.id) continue;
      partsByBase.set(base, [...(partsByBase.get(base) ?? []), chunk]);
    }

    const duplicated: string[] = [];
    for (const [base, parts] of partsByBase) {
      const inputs = parts.map((part) => part.embeddingText || part.text);
      if (new Set(inputs).size !== inputs.length) duplicated.push(base);
    }

    expect(partsByBase.size).toBeGreaterThan(0);
    expect(duplicated).toEqual([]);
  });
});

interface ChunkLike {
  id: string;
  text: string;
  embeddingText?: string;
}
