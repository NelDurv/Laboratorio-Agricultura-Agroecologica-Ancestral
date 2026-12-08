import { describe, it, expect, beforeEach } from 'vitest';
import { GoalProcessor } from '../core/engine/goalProcessor';
import { analyzeIntent } from '../core/engine/intentAnalyzer';
import { clearResponseCache } from '../core/messaging/responseCache';

describe('intentAnalyzer — topics sin duplicados (N-23)', () => {
  it('cada topic aparece una sola vez aunque varias palabras coincidan', () => {
    const intent = analyzeIntent('compostaje y compost de bokashi', { recentQueries: [], intentHistory: [] });
    const unique = new Set(intent.topics);

    expect(intent.topics.length).toBe(unique.size);
  });
});

describe('GoalProcessor — caché con intent (N-24)', () => {
  let processor: GoalProcessor;

  beforeEach(() => {
    clearResponseCache();
    processor = new GoalProcessor();
    processor.reset();
  });

  it('la segunda llamada usa caché pero conserva el intent real', () => {
    const query = 'Quiero aprender sobre compostaje';

    const first = processor.processGoal(query);
    const second = processor.processGoal(query);

    expect(first.duration).toBeGreaterThanOrEqual(0);
    expect(second.duration).toBe(0);
    expect(second.goal.intent.type).toBe(first.goal.intent.type);
    expect(second.goal.intent.type).not.toBe('unknown');
    expect(second.goal.intent.query).toBe(query);
  });

  it('un cache hit de consulta vaga sigue en pending_clarification', () => {
    const query = 'Hojas amarillas';

    const first = processor.processGoal(query);
    expect(first.goal.status).toBe('pending_clarification');

    const second = processor.processGoal(query);

    expect(second.duration).toBe(0);
    expect(second.goal.status).toBe('pending_clarification');
    expect(second.goal.intent.clarificationQuestions?.length).toBeGreaterThan(0);
    expect(second.goal.completedAt).toBeUndefined();
  });

  it('no comparte caché entre consultas distintas', () => {
    const a = processor.processGoal('Quiero aprender sobre compostaje');
    const b = processor.processGoal('Cómo preparar caldo sulfocálcico');

    expect(b.duration).toBeGreaterThanOrEqual(0);
    expect(b.goal.originalQuery).toBe('Cómo preparar caldo sulfocálcico');
    expect(a.goal.originalQuery).not.toBe(b.goal.originalQuery);
  });
});
