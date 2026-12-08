import type { ClarificationQuestion, Intent } from './types';

export const MAX_CLARIFICATION_QUESTIONS = 3;

export interface ClarificationSuggestion {
  label: string;
  action: 'clarify';
  icon: string;
  payload: { field: string; value: string };
}

export interface ClarificationProgress {
  answers: Record<string, string>;
  remaining: ClarificationQuestion[];
  complete: boolean;
  answeredCount: number;
  total: number;
  nextQuestion?: ClarificationQuestion;
}

/** Preguntas efectivas de una intención vaga (siempre acotadas). */
export function getClarificationQuestions(
  intent: Pick<Intent, 'vague' | 'clarificationQuestions'>,
): ClarificationQuestion[] {
  if (!intent.vague || !intent.clarificationQuestions?.length) return [];
  return intent.clarificationQuestions.slice(0, MAX_CLARIFICATION_QUESTIONS);
}

export function needsClarification(
  intent: Pick<Intent, 'vague' | 'clarificationQuestions'>,
): boolean {
  return getClarificationQuestions(intent).length > 0;
}

export const CLARIFICATION_PREFIX = 'Para darte una respuesta precisa, necesito más información:';
export const CLARIFICATION_COUNTER = '(Pregunta {index} de {total})';

export function fillCounter(index: number, total: number): string {
  return CLARIFICATION_COUNTER.replace('{index}', String(index)).replace('{total}', String(total));
}

/** Mensaje de una pregunta con su contador (misma forma en chat y en composer). */
export function formatClarificationQuestion(
  question: string,
  index: number,
  total: number,
): string {
  return `_${question}_\n\n*${fillCounter(index, total)}*`;
}

/** Texto completo del primer turno de clarificación. */
export function formatClarificationPrompt(question: string, total: number): string {
  return `${CLARIFICATION_PREFIX}\n\n${formatClarificationQuestion(question, 1, total)}`;
}

export function buildClarificationSuggestions(
  question: ClarificationQuestion,
): ClarificationSuggestion[] {
  return (question.options ?? []).map(option => ({
    label: option,
    action: 'clarify',
    icon: '💬',
    payload: { field: question.field, value: option },
  }));
}

/** Aplica una respuesta y calcula el estado siguiente. No muta las entradas. */
export function answerClarification(
  questions: ClarificationQuestion[],
  answers: Record<string, string>,
  field: string,
  value: string,
): ClarificationProgress {
  const nextAnswers = { ...answers, [field]: value };
  const remaining = questions.filter(q => !nextAnswers[q.field]);

  return {
    answers: nextAnswers,
    remaining,
    complete: remaining.length === 0,
    answeredCount: questions.length - remaining.length,
    total: questions.length,
    nextQuestion: remaining[0],
  };
}

/** Query enriquecida que consume el motor tras completar las aclaraciones. */
export function buildEnrichedQuery(answers: Record<string, string>): string {
  const context = Object.entries(answers)
    .map(([field, value]) => `${field}:${value}`)
    .join(', ');
  return `diagnóstico: ${context}`;
}
