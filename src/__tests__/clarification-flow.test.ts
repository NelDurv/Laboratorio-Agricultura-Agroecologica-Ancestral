import { describe, it, expect } from 'vitest';
import {
  MAX_CLARIFICATION_QUESTIONS,
  answerClarification,
  buildClarificationSuggestions,
  buildEnrichedQuery,
  formatClarificationPrompt,
  formatClarificationQuestion,
  getClarificationQuestions,
  needsClarification,
} from '../core/engine/clarificationFlow';
import type { ClarificationQuestion, Intent } from '../core/engine/types';

const questions: ClarificationQuestion[] = [
  { id: 'q1', question: '¿Qué planta?', field: 'plantType', options: ['Tomate', 'Maíz'] },
  { id: 'q2', question: '¿Riego?', field: 'watering', options: ['Mucho', 'Poco'] },
  { id: 'q3', question: '¿Abono?', field: 'fertilization', options: ['Sí', 'No'] },
  { id: 'q4', question: '¿Plagas?', field: 'pests', options: ['Sí', 'No'] },
];

function vagueIntent(overrides: Partial<Intent> = {}): Intent {
  return { type: 'unknown', confidence: 0, topics: [], query: 'hojas amarillas', vague: true, clarificationQuestions: questions, ...overrides };
}

describe('clarificationFlow — flujo único de aclaraciones (Q-15)', () => {
  it('acota las preguntas al máximo y devuelve [] si no hay vaguedad', () => {
    expect(getClarificationQuestions(vagueIntent())).toHaveLength(MAX_CLARIFICATION_QUESTIONS);
    expect(needsClarification(vagueIntent())).toBe(true);
    expect(getClarificationQuestions(vagueIntent({ vague: false }))).toEqual([]);
    expect(needsClarification({ vague: true, clarificationQuestions: [] })).toBe(false);
  });

  it('aplica respuestas sin mutar el estado anterior', () => {
    const answers = { plantType: 'Tomate' };
    const progress = answerClarification(questions.slice(0, 3), answers, 'watering', 'Poco');

    expect(progress.answers).toEqual({ plantType: 'Tomate', watering: 'Poco' });
    expect(answers).toEqual({ plantType: 'Tomate' });
    expect(progress.answeredCount).toBe(2);
    expect(progress.total).toBe(3);
    expect(progress.complete).toBe(false);
    expect(progress.nextQuestion?.field).toBe('fertilization');
  });

  it('marca el flujo como completo al responder todo', () => {
    const progress = answerClarification(
      questions.slice(0, 2),
      { plantType: 'Maíz' },
      'watering',
      'Mucho',
    );

    expect(progress.complete).toBe(true);
    expect(progress.remaining).toEqual([]);
    expect(progress.nextQuestion).toBeUndefined();
    expect(progress.answeredCount).toBe(2);
  });

  it('formatea el primer turno con prefijo y contador', () => {
    const prompt = formatClarificationPrompt('¿Qué planta?', 3);

    expect(prompt).toContain('necesito más información');
    expect(prompt).toContain('_¿Qué planta?_');
    expect(prompt).toContain('(Pregunta 1 de 3)');
    expect(formatClarificationQuestion('¿Riego?', 2, 3)).toBe('_¿Riego?_\n\n*(Pregunta 2 de 3)*');
  });

  it('genera sugerencias y la query enriquecida en el mismo formato que el chat', () => {
    const suggestions = buildClarificationSuggestions(questions[0]);
    expect(suggestions).toHaveLength(2);
    expect(suggestions[0]).toMatchObject({
      label: 'Tomate',
      action: 'clarify',
      payload: { field: 'plantType', value: 'Tomate' },
    });

    expect(buildEnrichedQuery({ plantType: 'Tomate', watering: 'Poco' }))
      .toBe('diagnóstico: plantType:Tomate, watering:Poco');
  });
});
