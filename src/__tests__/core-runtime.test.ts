import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MessageQueue } from '../core/messaging/messageQueue';
import { MemoryManager } from '../core/memory/memoryManager';
import { storage, STORAGE_KEYS } from '../core/persistence/storage';
import { getOpenResourceBridge, registerOpenResourceBridge } from '../core/appBridge';

describe('MessageQueue (N-29)', () => {
  let queue: MessageQueue;

  beforeEach(() => {
    queue = new MessageQueue();
  });

  it('ejecuta las tareas en serie y resuelve en orden', async () => {
    const order: string[] = [];
    const first = queue.enqueue(async () => {
      order.push('first:start');
      await Promise.resolve();
      order.push('first:end');
      return 1;
    });
    const second = queue.enqueue(() => {
      order.push('second');
      return 2;
    });

    await expect(first).resolves.toBe(1);
    await expect(second).resolves.toBe(2);
    expect(order).toEqual(['first:start', 'first:end', 'second']);
  });

  it('propaga errores y sigue con la cola', async () => {
    const failed = queue.enqueue(() => {
      throw new Error('boom');
    });
    const next = queue.enqueue(() => 'ok');

    await expect(failed).rejects.toThrow('boom');
    await expect(next).resolves.toBe('ok');
  });

  it('cancelPending aborta la tarea en curso y rechaza las pendientes', async () => {
    const p1 = queue.enqueue((signal) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason));
    }));
    const p2 = queue.enqueue(() => 'nunca');

    queue.cancelPending();

    await expect(p1).rejects.toMatchObject({ name: 'AbortError' });
    await expect(p2).rejects.toMatchObject({ name: 'AbortError' });
    expect(queue.isProcessing).toBe(false);
  });

  it('acepta trabajo nuevo después de cancelar', async () => {
    const pending = queue.enqueue(() => 'viejo');
    queue.cancelPending();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });

    await expect(queue.enqueue(() => 'nuevo')).resolves.toBe('nuevo');
  });

  it('marca isProcessing mientras hay una tarea en curso', async () => {
    let release!: () => void;
    const blocked = queue.enqueue(() => new Promise<string>(resolve => {
      release = () => resolve('done');
    }));
    expect(queue.isProcessing).toBe(true);
    release();
    await expect(blocked).resolves.toBe('done');
    expect(queue.isProcessing).toBe(false);
  });
});

describe('MemoryManager (Q-12)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('guarda en sesión y persiste fuera de temporal', () => {
    const memory = new MemoryManager();
    memory.set('messages', [{ id: 1 }]);
    expect(memory.get('messages')).toEqual([{ id: 1 }]);
    expect(localStorage.getItem('aa_memory_messages')).toContain('"id":1');

    memory.set('current_query', 'suelos');
    expect(memory.get('current_query')).toBe('suelos');
    expect(localStorage.getItem('aa_memory_current_query')).toBeNull();
  });

  it('respeta el TTL y prune elimina expirados', () => {
    vi.useFakeTimers();
    try {
      const memory = new MemoryManager();
      memory.set('draft_a', 'a', { layer: 'temporal', ttl: 1000 });
      memory.set('draft_b', 'b', { layer: 'temporal', ttl: 5000 });
      vi.advanceTimersByTime(1500);

      expect(memory.get('draft_a')).toBeUndefined();
      expect(memory.get('draft_b')).toBe('b');
      expect(memory.prune('temporal')).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('search filtra por capa, patrón y límite', () => {
    const memory = new MemoryManager();
    memory.set('prefs:theme', 'dark', { layer: 'project' });
    memory.set('prefs:font', '16', { layer: 'project' });
    memory.set('messages', [], { layer: 'session' });

    expect(memory.search({ layer: 'project' })).toHaveLength(2);
    expect(memory.search({ pattern: '^prefs:theme$' })).toHaveLength(1);
    expect(memory.search({ limit: 1 })).toHaveLength(1);
  });

  it('clear(layer) borra solo esa capa y getStats la refleja', () => {
    const memory = new MemoryManager();
    memory.set('messages', []);
    memory.set('prefs:theme', 'dark', { layer: 'project' });

    memory.clear('session');

    expect(memory.get('messages')).toBeUndefined();
    expect(memory.get('prefs:theme')).toBe('dark');
    expect(memory.getStats().totalEntries).toBe(1);
    expect(memory.getStats().layers.project.count).toBe(1);
  });

  it('enforceMaxEntries conserva las entradas más recientes', () => {
    vi.useFakeTimers();
    try {
      const memory = new MemoryManager();
      for (let i = 0; i < 105; i++) {
        vi.advanceTimersByTime(1);
        memory.set(`draft_${i}`, i, { layer: 'temporal' });
      }
      expect(memory.getStats().layers.temporal.count).toBe(100);
      expect(memory.get('draft_0')).toBeUndefined();
      expect(memory.get('draft_104')).toBe(104);
    } finally {
      vi.useRealTimers();
    }
  });

  it('ignora entradas corruptas al restaurar', () => {
    localStorage.setItem('aa_memory_roto', '{no es json');
    localStorage.setItem('aa_memory_ok', JSON.stringify({
      key: 'ok', value: 'v', layer: 'session', timestamp: Date.now(),
    }));

    const memory = new MemoryManager();
    expect(memory.get('ok')).toBe('v');
    expect(memory.get('roto')).toBeUndefined();
  });

  it('delete borra memoria y almacenamiento', () => {
    const memory = new MemoryManager();
    memory.set('messages', []);
    expect(memory.delete('messages')).toBe(true);
    expect(memory.delete('messages')).toBe(false);
    expect(localStorage.getItem('aa_memory_messages')).toBeNull();
  });
});

describe('storage.setDebounced (Q-14)', () => {
  beforeEach(() => {
    storage.clearAll();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('guarda el valor tras el retardo', () => {
    storage.setDebounced(STORAGE_KEYS.WORKSPACE, null, 300);
    expect(storage.get(STORAGE_KEYS.WORKSPACE)).toBeNull();

    vi.advanceTimersByTime(300);
    expect(storage.get(STORAGE_KEYS.WORKSPACE)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.WORKSPACE)).toBe('null');
  });

  it('coalesce varias llamadas y conserva el último valor', () => {
    storage.setDebounced(STORAGE_KEYS.SESSION_ID, 'uno', 200);
    vi.advanceTimersByTime(100);
    storage.setDebounced(STORAGE_KEYS.SESSION_ID, 'dos', 200);
    vi.advanceTimersByTime(100);
    storage.setDebounced(STORAGE_KEYS.SESSION_ID, 'tres', 200);

    vi.advanceTimersByTime(199);
    expect(localStorage.getItem(STORAGE_KEYS.SESSION_ID)).toBeNull();

    vi.advanceTimersByTime(1);
    expect(storage.get(STORAGE_KEYS.SESSION_ID)).toBe('tres');
  });

  it('cada clave tiene su propio temporizador', () => {
    storage.setDebounced(STORAGE_KEYS.SESSION_ID, 'sesion', 100);
    storage.setDebounced(STORAGE_KEYS.INTENT_HISTORY, ['learn'], 200);
    vi.advanceTimersByTime(100);

    expect(storage.get(STORAGE_KEYS.SESSION_ID)).toBe('sesion');
    expect(storage.get(STORAGE_KEYS.INTENT_HISTORY)).toBeNull();

    vi.advanceTimersByTime(100);
    expect(storage.get(STORAGE_KEYS.INTENT_HISTORY)).toEqual(['learn']);
  });
});

describe('storage base (Q-14)', () => {
  beforeEach(() => {
    storage.clearAll();
  });

  it('devuelve null ante JSON corrupto', () => {
    localStorage.setItem(STORAGE_KEYS.LAST_PLAN, '{roto');
    expect(storage.get(STORAGE_KEYS.LAST_PLAN)).toBeNull();
  });

  it('remove y clearAll eliminan claves', () => {
    storage.set(STORAGE_KEYS.SESSION_ID, 'abc');
    storage.set(STORAGE_KEYS.LAST_PLAN, null);
    storage.remove(STORAGE_KEYS.SESSION_ID);
    expect(storage.get(STORAGE_KEYS.SESSION_ID)).toBeNull();

    storage.clearAll();
    expect(localStorage.getItem(STORAGE_KEYS.LAST_PLAN)).toBeNull();
  });
});

describe('appBridge en SSR (N-28)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('registra, recupera y limpia el abridor', () => {
    const opener = vi.fn();
    const cleanup = registerOpenResourceBridge(opener);
    expect(getOpenResourceBridge()).toBe(opener);
    cleanup();
    expect(getOpenResourceBridge()).toBeNull();
  });

  it('no falla cuando no existe window', () => {
    vi.stubGlobal('window', undefined);
    expect(getOpenResourceBridge()).toBeNull();
    expect(() => registerOpenResourceBridge(() => {})()).not.toThrow();
  });
});
