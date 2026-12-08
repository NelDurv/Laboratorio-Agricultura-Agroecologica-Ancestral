import { describe, it, expect } from 'vitest';
import { MAX_STORED_MESSAGES, trimMessages } from '../core/persistence/messages';

type Msg = { id: string; role: 'user' | 'assistant' | 'system' };

const welcome: Msg = { id: 'system-welcome', role: 'system' };

function history(count: number): Msg[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `msg-${i + 1}`,
    role: i % 2 === 0 ? 'user' : 'assistant',
  }));
}

describe('trimMessages — historial acotado (Q-16)', () => {
  it('no toca el historial si ya cabe', () => {
    const messages = [welcome, ...history(3)];
    expect(trimMessages(messages)).toBe(messages);
  });

  it('recorta al límite conservando el mensaje de bienvenida', () => {
    const messages = [welcome, ...history(90)];
    const trimmed = trimMessages(messages);

    expect(trimmed).toHaveLength(MAX_STORED_MESSAGES);
    expect(trimmed[0]).toBe(welcome);
    expect(trimmed[trimmed.length - 1].id).toBe('msg-90');
    expect(trimmed[1].id).toBe('msg-32');
  });

  it('sin mensaje system recorta simplemente los últimos', () => {
    const trimmed = trimMessages(history(80), 10);

    expect(trimmed).toHaveLength(10);
    expect(trimmed[0].id).toBe('msg-71');
  });

  it('respeta límites degenerados', () => {
    expect(trimMessages(history(5), 0)).toEqual([]);
    expect(trimMessages([welcome, ...history(5)], 1)).toEqual([welcome]);
  });
});
