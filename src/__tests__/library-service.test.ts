import { describe, it, expect, afterEach, vi } from 'vitest';
import { LibraryService } from '../services/library.service';

function jsonResponse(data: unknown, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 500,
    json: async () => data,
  } as unknown as Response;
}

describe('LibraryService — caché de red (N-26)', () => {
  const service = new LibraryService();

  afterEach(() => {
    service.clearCache();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('reutiliza la respuesta cacheada para el mismo endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ items: [{ id: 'c1' }] }));
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const first = await service.getCourses32();
    const second = await service.getCourses32();

    expect(first).toEqual([{ id: 'c1' }]);
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('deduplica peticiones simultáneas en vuelo', async () => {
    let resolveFetch: (value: Response) => void = () => {};
    const fetchMock = vi.fn(
      () => new Promise<Response>(resolve => { resolveFetch = resolve; }),
    );
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const pending = Promise.all([service.getCourses32(), service.getCourses32()]);
    resolveFetch(jsonResponse({ items: [{ id: 'c1' }] }));
    const [a, b] = await pending;

    expect(a).toEqual(b);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('cachea el fallo y no reintenta dentro de la ventana negativa', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}, false));
    vi.stubGlobal('fetch', fetchMock);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(await service.getCourses32()).toEqual([]);
    expect(await service.getCourses32()).toEqual([]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalled();
  });

  it('clearCache fuerza una nueva petición', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ items: [] }));
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await service.getCourses32();
    service.clearCache();
    await service.getCourses32();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
