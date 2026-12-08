import { GoogleGenAI } from '@google/genai';
import { searchChunks } from './chroma';
import { compress, getLegend } from './sfc';
import { GEMINI_TIMEOUT_MS, isTimeoutError, withTimeout } from './timeout';

export interface RagAnswerResult {
  answer: string;
  sources: { title: string; source: string; sourceType: string; score: number }[];
  chunksUsed: number;
}

export async function generateAnswer(query: string, topK = 5): Promise<RagAnswerResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  const noApiKey = !apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey === '';

  const results = await searchChunks(query, topK);
  if (results.length === 0) {
    return { answer: 'No encontré información relevante para tu consulta en la base de conocimiento.', sources: [], chunksUsed: 0 };
  }

  if (noApiKey) {
    console.warn('[RAG] GEMINI_API_KEY no configurada, usando fallback local');
    const isDev = process.env.NODE_ENV === 'development';
    const footer = isDev
      ? '\n\n_Para respuestas con IA, configura GEMINI_API_KEY en el archivo .env._'
      : '\n\n_Puedes seguir explorando los recursos completos en las secciones del sitio._';
    const answer = `*Modo sin conexión — usando base de conocimiento local:*\n\n${results.map(r => `**${r.title}** — ${r.text.slice(0, 400)}`).join('\n\n')}${footer}`;
    const sources = results.map(r => ({ title: r.title, source: r.source, sourceType: r.sourceType, score: Math.round(r.score * 1000) / 1000 }));
    return { answer, sources, chunksUsed: results.length };
  }

  const compressedContext = results.map(r => compress(r.text)).join('\n\n---\n\n');
  const legend = getLegend();

  const prompt = `Eres TERRA, Guardián del Conocimiento Ancestral.

Tienes acceso a dos fuentes de conocimiento:
- Glosario: definiciones técnicas y científicas (1,383 términos)
- Comunidad: casos prácticos reales de agricultores (2,934 preguntas y respuestas)

## Contexto comprimido (formato SFC)
${compressedContext}

## Leyenda SFC
${legend}

## Pregunta
${query}

## Instrucciones
- Responde en español, claro, práctico y cálido como un agricultor experto.
- Usa ÚNICAMENTE la información del contexto para responder.
- Si la pregunta es conceptual ("¿Qué es...?", "Define...", "Explica..."), prioriza fuentes del Glosario.
- Si la pregunta es práctica ("¿Cómo hago...?", "¿Qué pasa si...?", "Tengo un problema con..."), prioriza fuentes de la Comunidad.
- Si usas un nodo de la Comunidad, preséntalo como: "Según experiencia de agricultores..."
- Si usas un nodo del Glosario, preséntalo como: "Según la base conceptual..."
- Cita las fuentes al final usando el formato: [Glosario] o [Comunidad] según el tipo de nodo.
- Si el contexto no contiene suficiente información, di: "No tengo información suficiente sobre eso en mi base de conocimiento."
- No inventes datos, cifras ni recomendaciones.
- Máximo 3 párrafos.
- Al final, sugiere 1-2 nodos relacionados para seguir explorando, si encuentras relaciones en el contexto.

## Ejemplos de respuestas correctas
Ejemplo 1 (práctica):
Pregunta: ¿Cómo mejoro el pH de mi suelo?
Respuesta: Según experiencia de agricultores, puedes aplicar cal agrícola (carbonato de calcio) si tu suelo es ácido, o azufre elemental si es alcalino. La dosis exacta depende del tipo de suelo y del pH actual, que debe medirse con un análisis previo. [Comunidad]

Ejemplo 2 (conceptual):
Pregunta: ¿Qué es el Trichoderma?
Respuesta: Según la base conceptual, Trichoderma es un hongo benéfico del suelo que controla patógenos como Fusarium y Rhizoctonia mediante micoparasitismo: se enreda en las hifas del hongo dañino, secreta enzimas que disuelven su pared celular y lo destruye. También estimula el crecimiento radicular. [Glosario]

También puedes explorar: Control biológico de hongos fitopatógenos, Biofungicidas caseros.`;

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
    console.warn(`[RAG] Gemini falló (${reason}), usando fallback local:`, (err as Error)?.message);
    const isDev = process.env.NODE_ENV === 'development';
    const footer = isDev
      ? '\n\n_Para respuestas con IA, configura GEMINI_API_KEY en el archivo .env._'
      : '\n\n_Puedes explorar los recursos completos en las secciones del sitio._';
    answer = `*El asistente IA no está disponible en este momento, pero encontré información relevante en mi base de conocimiento:*\n\n${results.map(r => `**${r.title}** — ${r.text.slice(0, 400)}`).join('\n\n')}${footer}`;
  }

  const sources = results.map(r => ({
    title: r.title,
    source: r.source,
    sourceType: r.sourceType,
    score: Math.round(r.score * 1000) / 1000,
  }));

  return { answer, sources, chunksUsed: results.length };
}
