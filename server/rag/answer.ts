import { GoogleGenAI } from '@google/genai';
import type { AnswerCitation, AnswerProfile, AnswerStatus, KnowledgeAnswer } from '../../shared/assistant';
import { searchChunks } from './chroma';
import { compress, getLegend } from './sfc';
import { GEMINI_TIMEOUT_MS, isTimeoutError, withTimeout } from './timeout';
import { decideAnswer, getGroundedResults } from './answer-policy';
import type { RagSearchResult } from './types';

export type RagAnswerResult = KnowledgeAnswer;

const OPENABLE_SOURCE_TYPES = new Set([
  'biblioteca',
  'course',
  'course32',
  'glosario',
  'comunidad',
  'receta',
  'mito',
  'pilar',
]);

function buildCitations(results: RagSearchResult[]): AnswerCitation[] {
  const seen = new Set<string>();
  const citations: AnswerCitation[] = [];

  for (const result of results) {
    const resourceId = OPENABLE_SOURCE_TYPES.has(result.sourceType) ? result.source : undefined;
    const key = resourceId || result.chunkId;
    if (seen.has(key)) continue;
    seen.add(key);
    citations.push({
      id: result.chunkId,
      title: result.title || 'Fuente de conocimiento',
      sourceType: result.sourceType,
      ...(resourceId ? { resourceId } : {}),
      ...(result.metadata.source_path ? { sourcePath: result.metadata.source_path } : {}),
      ...(result.metadata.section ? { section: result.metadata.section } : {}),
      ...(result.metadata.page_number ? { pageNumber: result.metadata.page_number } : {}),
    });
    if (citations.length === 3) break;
  }

  return citations;
}

function abstention(
  status: Extract<AnswerStatus, 'abstained-no-results' | 'abstained-low-confidence' | 'needs-clarification'>,
  profile: AnswerProfile,
): RagAnswerResult {
  const answer = status === 'abstained-no-results'
    ? 'No encontré información relevante para responder con la base de conocimiento disponible.'
    : status === 'needs-clarification'
      ? 'Para orientar una dosis o cantidad necesito más contexto: indica el producto, el cultivo y la situación de aplicación.'
      : 'No tengo suficiente evidencia relacionada para responder con seguridad. Prueba precisar el cultivo, el tema o el recurso que necesitas.';
  return { answer, status, profile, sources: [], chunksUsed: 0 };
}

function localFallback(results: RagSearchResult[], profile: AnswerProfile): string {
  const lead = profile === 'beginner'
    ? 'Encontré estos fragmentos relacionados; los presento sin añadir datos que no estén en las fuentes:'
    : profile === 'technical'
      ? 'Evidencia recuperada de la base documental (fragmentos originales):'
      : 'Estos recursos de Terra pueden servir como punto de partida:';
  const excerpts = results.slice(0, 3).map(result =>
    `**${result.title}**\n\n${result.text.slice(0, 400).trim()}`,
  );
  return `*Respuesta local basada en las fuentes recuperadas:*\n\n${lead}\n\n${excerpts.join('\n\n---\n\n')}\n\n_Puedes abrir las fuentes relacionadas para revisar el contexto completo._`;
}

function profileInstructions(profile: AnswerProfile): string {
  switch (profile) {
    case 'beginner':
      return 'Usa lenguaje sencillo, explica brevemente los términos técnicos y organiza la respuesta en pasos cuando el contexto lo permita.';
    case 'technical':
      return 'Usa terminología técnica y explica mecanismos, unidades o condiciones solo cuando estén expresamente respaldados por el contexto.';
    case 'community':
      return 'Usa un tono práctico, respetuoso y cercano a la experiencia campesina, diferenciando evidencia documental de experiencia comunitaria.';
  }
}

export async function generateAnswerFromResults(
  query: string,
  results: RagSearchResult[],
  profile: AnswerProfile = 'community',
): Promise<RagAnswerResult> {
  const decision = decideAnswer(query, results);
  if (decision !== 'answered') return abstention(decision, profile);

  const groundedResults = getGroundedResults(query, results);
  const sources = buildCitations(groundedResults);
  const apiKey = process.env.GEMINI_API_KEY;
  const noApiKey = !apiKey || apiKey === 'MY_GEMINI_API_KEY';

  if (noApiKey) {
    console.warn('[RAG] GEMINI_API_KEY no configurada; se responde con extractos locales.');
    return {
      answer: localFallback(groundedResults, profile),
      status: 'fallback-local',
      profile,
      sources,
      chunksUsed: groundedResults.length,
    };
  }

  const compressedContext = groundedResults.map(result => compress(result.text)).join('\n\n---\n\n');
  const legend = getLegend();

  const prompt = `Eres TERRA, Guardián del Conocimiento Ancestral.

## Contexto comprimido (formato SFC)
${compressedContext}

## Leyenda SFC
${legend}

## Pregunta
${query}

## Instrucciones
- Responde en el perfil ${profile}. ${profileInstructions(profile)}
- Usa ÚNICAMENTE la información del contexto para responder.
- Si la pregunta es conceptual ("¿Qué es...?", "Define...", "Explica..."), prioriza fuentes del Glosario.
- Si la pregunta es práctica ("¿Cómo hago...?", "¿Qué pasa si...?", "Tengo un problema con..."), prioriza fuentes de la Comunidad.
- Si usas un nodo de la Comunidad, preséntalo como: "Según experiencia de agricultores..."
- Si usas un nodo del Glosario, preséntalo como: "Según la base conceptual..."
- Si el contexto no contiene suficiente información, di: "No tengo información suficiente sobre eso en mi base de conocimiento."
- No inventes datos, cifras ni recomendaciones.
- Máximo 3 párrafos.
Las fuentes verificables se muestran por separado en la interfaz; no inventes títulos ni citas.`;

  let answer: string;
  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await withTimeout(
      'gemini.generateContent',
      (signal) =>
        ai.models.generateContent({
          model: 'gemini-2.0-flash',
          contents: prompt,
          config: { abortSignal: signal },
        }),
      GEMINI_TIMEOUT_MS,
    );
    answer = (response as any).text || 'Lo siento, no pude generar una respuesta en este momento.';
  } catch (err) {
    const reason = isTimeoutError(err) ? 'timeout' : 'error';
    console.warn(`[RAG] Gemini falló (${reason}); se usan extractos locales:`, (err as Error)?.message);
    return {
      answer: localFallback(groundedResults, profile),
      status: 'fallback-local',
      profile,
      sources,
      chunksUsed: groundedResults.length,
    };
  }

  return { answer, status: 'answered', profile, sources, chunksUsed: groundedResults.length };
}

export async function generateAnswer(
  query: string,
  topK = 5,
  profile: AnswerProfile = 'community',
): Promise<RagAnswerResult> {
  const results = await searchChunks(query, topK);
  return generateAnswerFromResults(query, results, profile);
}
