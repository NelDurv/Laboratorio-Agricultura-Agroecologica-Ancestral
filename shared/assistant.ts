export type AnswerProfile = 'beginner' | 'technical' | 'community';

export type AnswerStatus =
  | 'answered'
  | 'abstained-no-results'
  | 'abstained-low-confidence'
  | 'needs-clarification'
  | 'fallback-local';

export interface AnswerCitation {
  id: string;
  title: string;
  sourceType: string;
  resourceId?: string;
  sourcePath?: string;
  section?: string;
  pageNumber?: string;
}

export interface KnowledgeAnswer {
  answer: string;
  status: AnswerStatus;
  profile: AnswerProfile;
  sources: AnswerCitation[];
  chunksUsed: number;
}

export function isAnswerProfile(value: unknown): value is AnswerProfile {
  return value === 'beginner' || value === 'technical' || value === 'community';
}

export function isAnswerStatus(value: unknown): value is AnswerStatus {
  return value === 'answered'
    || value === 'abstained-no-results'
    || value === 'abstained-low-confidence'
    || value === 'needs-clarification'
    || value === 'fallback-local';
}

export function isKnowledgeAnswer(value: unknown): value is KnowledgeAnswer {
  if (!value || typeof value !== 'object') return false;
  const answer = value as Record<string, unknown>;
  return typeof answer.answer === 'string'
    && isAnswerStatus(answer.status)
    && isAnswerProfile(answer.profile)
    && typeof answer.chunksUsed === 'number'
    && Array.isArray(answer.sources)
    && answer.sources.every((source: unknown) => {
      if (!source || typeof source !== 'object') return false;
      const citation = source as Record<string, unknown>;
      return typeof citation.id === 'string'
        && typeof citation.title === 'string'
        && typeof citation.sourceType === 'string'
        && (citation.resourceId === undefined || typeof citation.resourceId === 'string')
        && (citation.sourcePath === undefined || typeof citation.sourcePath === 'string')
        && (citation.section === undefined || typeof citation.section === 'string')
        && (citation.pageNumber === undefined || typeof citation.pageNumber === 'string');
    });
}
