import type { RagSearchResult } from './types';

export const MIN_GROUNDED_SCORE = 0.65;

const STOP_WORDS = new Set([
  'como', 'que', 'cual', 'quien', 'donde', 'cuando', 'porque', 'para', 'por',
  'con', 'sin', 'una', 'uno', 'unos', 'unas', 'los', 'las', 'del', 'al', 'el',
  'la', 'y', 'o', 'es', 'son', 'de', 'en', 'a', 'se', 'me', 'mi', 'tu', 'su',
  'un', 'mas', 'menos', 'debo', 'puedo', 'quiero', 'necesito', 'explica',
  'explicame', 'dime', 'ayuda', 'mejor', 'ano', 'capital', 'pelicula', 'usar',
  'aplico', 'aplicar', 'aplicarse', 'cuanto', 'cuanta',
  'how', 'what', 'which', 'who', 'where', 'when', 'why', 'for', 'with', 'without',
  'the', 'and', 'or', 'is', 'are', 'do', 'does', 'can', 'should', 'to', 'of',
]);

function normalizeToken(token: string): string {
  const normalized = token
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (normalized.length > 5 && normalized.endsWith('es')) return normalized.slice(0, -2);
  if (normalized.length > 4 && normalized.endsWith('s')) return normalized.slice(0, -1);
  return normalized;
}

function evidenceTokens(text: string): Set<string> {
  const tokens = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? [];

  return new Set(tokens.map(normalizeToken).filter(token => token.length > 3 && !STOP_WORDS.has(token)));
}

export function hasLexicalEvidence(query: string, evidence: string): boolean {
  const queryTokens = evidenceTokens(query);
  if (queryTokens.size === 0) return false;

  const sourceTokens = evidenceTokens(evidence);
  return [...queryTokens].some(token => sourceTokens.has(token));
}

function hasGroundedAnchor(query: string, result: RagSearchResult): boolean {
  const queryTokens = evidenceTokens(query);
  const titleTokens = evidenceTokens(result.title);
  const bodyTokens = evidenceTokens(`${result.text} ${result.tags.join(' ')}`);
  const titleMatches = [...queryTokens].filter(token => titleTokens.has(token));
  const bodyMatches = [...queryTokens].filter(token => bodyTokens.has(token));

  return titleMatches.length > 0 || bodyMatches.length >= 2;
}

export function getGroundedResults(query: string, results: RagSearchResult[]): RagSearchResult[] {
  return results.filter(result =>
    result.score >= MIN_GROUNDED_SCORE && hasGroundedAnchor(query, result),
  );
}

function needsDoseContext(query: string): boolean {
  const asksForQuantity = /\b(dosis|dosificar|cantidad|cu[aá]nt[oa]s?|proporci[oó]n|dosage|amount|rate)\b/i.test(query);
  if (!asksForQuantity) return false;

  const quantityTerms = new Set([
    'dosis', 'dosificar', 'cantidad', 'cuanto', 'cuanta', 'proporcion', 'dosage', 'amount', 'rate',
  ]);
  const contextTerms = [...evidenceTokens(query)].filter(token => !quantityTerms.has(token));
  return contextTerms.length < 2;
}

export type AnswerDecision = 'answered'
  | 'abstained-no-results'
  | 'abstained-low-confidence'
  | 'needs-clarification';

export function decideAnswer(query: string, results: RagSearchResult[]): AnswerDecision {
  if (needsDoseContext(query)) return 'needs-clarification';
  if (results.length === 0) return 'abstained-no-results';

  return getGroundedResults(query, results).length > 0 ? 'answered' : 'abstained-low-confidence';
}
