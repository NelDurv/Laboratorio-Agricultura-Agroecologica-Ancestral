import { describe, it, expect, afterEach } from 'vitest';
import { composeResponse } from '../core/engine/responseComposer';
import { eventBus } from '../core/events';
import type { Plan } from '../core/engine/types';

function planWithoutCapability(): Plan {
  return {
    intent: { type: 'unknown', topics: [], confidence: 0.1, query: '', vague: true },
    tasks: [],
    reasoning: 'prueba de reserva',
  };
}

describe('responseComposer — reserva observable (N-33)', () => {
  const unsubscribe: Array<() => void> = [];

  afterEach(() => {
    unsubscribe.splice(0).forEach(off => off());
  });

  it('marca la respuesta y emite engine:fallback cuando no hay capacidad', () => {
    const events: Array<{ reason: string; stage: string }> = [];
    unsubscribe.push(eventBus.on('engine:fallback', payload => events.push(payload)));

    const response = composeResponse(planWithoutCapability(), 'qwertyuiop sin coincidencia');

    expect(response.fallback).toEqual({ stage: 'capability', reason: 'no-capability' });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ stage: 'capability', reason: 'no-capability' });
  });
});
