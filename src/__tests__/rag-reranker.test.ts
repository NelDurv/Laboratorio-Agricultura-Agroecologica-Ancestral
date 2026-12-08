import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  RERANKER_TIMEOUT_MS,
  rerankResults,
  setRerankerForTests,
} from '../../server/rag/reranker';

const documents = [
  { id: 'a', text: 'compost y materia orgánica', score: 0.2 },
  { id: 'b', text: 'rotación de cultivos', score: 0.9 },
];

afterEach(() => {
  vi.useRealTimers();
  setRerankerForTests(null);
});

describe('reranker — import perezoso, validación y timeout (N-43/N-44)', () => {
  it('ordena por el score del modelo y aplica topK', async () => {
    const pipe = vi.fn(async () => [{ score: 0.1 }, { score: 0.8 }]);
    setRerankerForTests(pipe);

    const out = await rerankResults({ query: 'compost', documents, topK: 1 });

    expect(pipe).toHaveBeenCalledWith(
      ['compost [SEP] compost y materia orgánica', 'compost [SEP] rotación de cultivos'],
      { topK: 2 },
    );
    expect(out).toHaveLength(1);
    expect(out[0].id).toBe('b');
    expect(out[0].rerankScore).toBe(0.8);
  });

  it('conserva el score de recuperación si el modelo devuelve basura', async () => {
    setRerankerForTests(async () => [null, { score: 'no-es-un-numero' }]);

    const out = await rerankResults({ query: 'q', documents });

    expect(out.find((doc) => doc.id === 'a')?.rerankScore).toBe(0.2);
    expect(out.find((doc) => doc.id === 'b')?.rerankScore).toBe(0.9);
  });

  it('acepta scores anidados y números sueltos', async () => {
    setRerankerForTests(async () => [[{ score: 0.42 }], 0.75]);

    const out = await rerankResults({ query: 'q', documents });

    expect(out.map((doc) => [doc.id, doc.rerankScore])).toEqual([
      ['b', 0.75],
      ['a', 0.42],
    ]);
  });

  it('no llama al modelo si no hay documentos', async () => {
    const pipe = vi.fn(async () => {
      throw new Error('no debería ejecutarse');
    });
    setRerankerForTests(pipe);

    await expect(rerankResults({ query: 'q', documents: [] })).resolves.toEqual([]);
    expect(pipe).not.toHaveBeenCalled();
  });

  it('conserva el ranking de recuperación cuando el modelo no discrimina', async () => {
    // La pipeline `text-classification` con el cross-encoder en inglés devuelve
    // `score: 1` para todos los pares: sin este guard el orden se volvía ruido.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setRerankerForTests(async () => [{ score: 1 }, { score: 1 }]);

    const out = await rerankResults({ query: 'bocashi', documents });

    // Se conserva el orden de entrada, que en `searchChunks` ya viene ordenado
    // por score de recuperación.
    expect(out.map(doc => doc.id)).toEqual(['a', 'b']);
    expect(out.map(doc => doc.rerankScore)).toEqual([0.2, 0.9]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('aborta la inferencia al superar RERANKER_TIMEOUT_MS', async () => {
    vi.useFakeTimers();
    setRerankerForTests(() => new Promise(() => {}));

    const promise = rerankResults({ query: 'q', documents });
    const rejection = expect(promise).rejects.toMatchObject({ name: 'TimeoutError' });

    await vi.advanceTimersByTimeAsync(RERANKER_TIMEOUT_MS + 1);
    await rejection;
  });
});
