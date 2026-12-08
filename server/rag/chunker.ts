import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { RagChunk } from './types';
import { chunkText, DEFAULT_CHUNK_SIZE, slugifyId } from './text';
import { extractMarkdownSections, type MarkdownSection } from './sections';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function isRagLibraryItem(item: {
  type?: unknown;
  role?: unknown;
  fullText?: unknown;
}): boolean {
  if (item.type === 'document') return true;
  const hasBody = typeof item.fullText === 'string' && item.fullText.trim().length > 0;
  if (item.type === 'manual') return hasBody;
  return (item.type === 'audio' || item.type === 'video') &&
    item.role !== 'home-view' &&
    hasBody;
}

function readLibraryData() {
  const indexPath = path.join(__dirname, '../../library/metadata/index.json');
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf-8'));
  const items: any[] = index.items || [];

  const inicio = items.find((i: any) => i.id === 'inicio');
  const homeRecetas = items.find((i: any) => i.id === 'home-recetas');

  // F1: mitos y pilares se leen de su archivo canonico, no de `index.json`.
  const readMetadata = (relativePath: string) =>
    JSON.parse(fs.readFileSync(path.join(__dirname, relativePath), 'utf-8'));

  return {
    COURSES: items.filter((i: any) => i.type === 'course'),
    COURSES32: items.filter((i: any) => i.type === 'course-advanced'),
    // Los medios indexables son sus transcripciones revisadas, no archivos binarios.
    BIBLIOTECA: items.filter(isRagLibraryItem),
    RECIPE_DOCUMENTS: items.filter(
      (i: any) =>
        i.type === 'recipe' &&
        i.role !== 'home-view' &&
        typeof i.fullText === 'string' &&
        i.fullText.trim().length > 0,
    ),
    RECETAS: homeRecetas?.recetas ? (typeof homeRecetas.recetas === 'string' ? JSON.parse(homeRecetas.recetas) : homeRecetas.recetas) : [],
    RECETAS_META: homeRecetas || {},
    MITOS: readMetadata('../../library/metadata/mitos.json'),
    PILARES: readMetadata('../../library/metadata/pilares.json'),
    HERO: { titulo: inicio?.title || 'Laboratorio Respaldo Terra', subtitulo: '', descripcion: '' },
    INICIO: inicio || {},
  };
}

type LibraryData = ReturnType<typeof readLibraryData>;

/**
 * F6.5: metadatos con fuente real. `updated_at` y `author` salen del catálogo
 * (`library/metadata/index.json`), donde los 73 ítems traen `updated_at` y 10
 * traen `author`. `license` y `mediaType` no se añaden: ninguna fuente los
 * trae todavía (ver `docs/knowledge-architecture/01-current-state-audit.md`).
 * Un campo sin fuente es una mentira que después no se puede corregir.
 */
function catalogMeta(item: any): Record<string, string> {
  const meta: Record<string, string> = {};
  if (item?.updated_at) meta.updated_at = String(item.updated_at);
  if (item?.author) meta.author = String(item.author);
  return meta;
}

/** Los Q&A aprendidos traen `timestamp` (epoch ms): se publica como fecha. */
function autoLearnedMeta(timestamp: number): Record<string, string> {
  if (!Number.isFinite(timestamp)) return {};
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? {} : { updated_at: date.toISOString().slice(0, 10) };
}

let libraryData: LibraryData | null = null;

/**
 * Carga perezosa y memoizada (N-39). Antes `chunkAllContent` se resolvía al
 * importar el módulo: cualquier test o script que tocara `chunker.ts` leía y
 * parseaba `library/metadata/index.json` aunque solo importara `chunkText`.
 * Después de un reindex hay que invalidar con `clearLibraryCache()`.
 */
export function getLibraryData(): LibraryData {
  if (!libraryData) libraryData = readLibraryData();
  return libraryData;
}

/** Invalida la caché para que el próximo `chunkAllContent()` relea el índice. */
export function clearLibraryCache(): void {
  libraryData = null;
}

function buildChunks(items: RagChunk[]): RagChunk[] {
  const result: RagChunk[] = [];
  for (const item of items) {
    const parts = chunkText(item.text);
    if (parts.length === 0) continue;
    if (parts.length === 1) {
      result.push(item);
    } else {
      for (let i = 0; i < parts.length; i++) {
        result.push({
          ...item,
          id: `${item.id}__p${i}`,
          text: parts[i],
          // Si el chunk trae `embeddingText` (glosario/comunidad), cada parte
          // necesita su propio texto de embedding. Reutilizarlo sin la parte
          // producía N vectores idénticos por entrada larga: el término
          // acaparaba el top-K y el resto del contenido no era recuperable.
          embeddingText: item.embeddingText
            ? `${item.embeddingText} ${parts[i]}`
            : item.embeddingText,
          metadata: {
            ...item.metadata,
            chunk_index: String(i),
            total_chunks: String(parts.length),
          },
        });
      }
    }
  }
  return result;
}

interface RecipeDocument {
  id: string;
  type: string;
  role?: string;
  title: string;
  description?: string;
  fullText?: string;
  category?: string | string[];
  tags?: string[];
  path?: string;
  updated_at?: string;
  author?: string;
}

interface RecipeDatasetItem {
  id: string;
}

interface IndexedMarkdownDocument extends RecipeDocument {
  category?: string | string[];
  difficulty?: string;
}

interface SectionPart {
  section: MarkdownSection;
  sectionIndex: number;
  sectionCount: number;
  partIndex: number;
  partCount: number;
  text: string;
}

export function buildSectionedDocumentChunks(
  item: IndexedMarkdownDocument,
  markdown: string,
  sourceType: 'biblioteca' | 'receta',
): RagChunk[] {
  const sections = extractMarkdownSections(markdown);
  const contentSections = sections.length > 0
    ? sections
    : item.fullText
      ? [{ title: '', text: item.fullText }]
      : [];
  const parts: SectionPart[] = [];

  contentSections.forEach((section, sectionIndex) => {
    const prefix = [
      item.title,
      item.description || '',
      section.title ? `Sección: ${section.title}` : '',
    ].filter(Boolean).join('. ');
    const sectionParts = chunkText(`${prefix}. ${section.text}`, DEFAULT_CHUNK_SIZE);
    sectionParts.forEach((text, partIndex) => {
      parts.push({
        section,
        sectionIndex,
        sectionCount: contentSections.length,
        partIndex,
        partCount: sectionParts.length,
        text,
      });
    });
  });

  return parts.map((part, chunkIndex): RagChunk => ({
    id: `${sourceType === 'receta' ? 'rec' : 'bib'}__${item.id}` +
      (parts.length > 1 ? `__p${chunkIndex}` : ''),
    text: part.text,
    source: item.id,
    sourceType,
    title: item.title,
    tags: item.tags || [],
    metadata: {
      ...(item.path ? { source_path: item.path } : {}),
      ...(part.section.title ? { section: part.section.title } : {}),
      section_index: String(part.sectionIndex + 1),
      section_count: String(part.sectionCount),
      section_chunk_index: String(part.partIndex),
      section_total_chunks: String(part.partCount),
      chunk_index: String(chunkIndex),
      total_chunks: String(parts.length),
      ...(part.section.page ? { page_number: part.section.page } : {}),
      ...(Array.isArray(item.category)
        ? { categoria: item.category.join(', ') }
        : item.category
          ? { categoria: item.category }
          : {}),
      ...(item.difficulty ? { dificultad: item.difficulty } : {}),
      ...catalogMeta(item),
    },
  }));
}

function readMarkdownSource(item: IndexedMarkdownDocument): string {
  if (!item.path) {
    throw new Error(`El documento ${item.id} no tiene ruta de origen en el catálogo.`);
  }
  const absolutePath = path.resolve(__dirname, '../../', item.path);
  return fs.readFileSync(absolutePath, 'utf-8');
}

export function buildRecipeDocumentChunks(
  documents: RecipeDocument[],
  datasetRecipes: RecipeDatasetItem[] = [],
): RagChunk[] {
  const searchable = documents.filter(
    (item) =>
      item.type === 'recipe' &&
      item.role !== 'home-view' &&
      typeof item.fullText === 'string' &&
      item.fullText.trim().length > 0,
  );
  const datasetIds = new Set(datasetRecipes.map((item) => item.id));
  const duplicateIds = searchable
    .filter((item) => datasetIds.has(item.id))
    .map((item) => item.id);

  if (duplicateIds.length > 0) {
    throw new Error(
      `Las recetas Markdown duplican IDs del dataset home-recetas: ${duplicateIds.join(', ')}. ` +
      'Actualiza la fuente canónica existente o asigna IDs únicos.',
    );
  }

  return searchable.flatMap((item) =>
    item.path
      ? buildSectionedDocumentChunks(item, readMarkdownSource(item), 'receta')
      : buildChunks([{
          id: `rec__${item.id}`,
          text: `${item.title}. ${item.description || ''} ${item.fullText}`,
          source: item.id,
          sourceType: 'receta',
          title: item.title,
          tags: item.tags || [],
          metadata: {
            categoria: Array.isArray(item.category) ? item.category.join(', ') : item.category || '',
            ...catalogMeta(item),
          },
        }]),
  );
}

export function chunkAllContent(): RagChunk[] {
  const {
    COURSES,
    COURSES32,
    BIBLIOTECA,
    RECIPE_DOCUMENTS,
    RECETAS,
    RECETAS_META,
    MITOS,
    PILARES,
    HERO,
    INICIO,
  } = getLibraryData();
  const chunks: RagChunk[] = [];

  for (const c of COURSES) {
    const tagCat = Array.isArray(c.category) ? c.category[0] : (c.category || '');
    chunks.push({
      id: `course__${c.id}`,
      text: `${c.title}. ${c.description || ''}`,
      source: c.id,
      sourceType: 'course',
      title: c.title,
      tags: [tagCat, c.level].filter(Boolean),
      metadata: { duracion: c.duration || c.modules_count || '', autor: c.author || '', ...catalogMeta(c) },
    });
    if (c.modules) {
      for (const m of c.modules) {
        chunks.push({
          id: `course__${c.id}__${m.id}`,
          text: `${m.title}. ${m.content}`,
          source: c.id,
          sourceType: 'course',
          title: `${c.title} — ${m.title}`,
          tags: [tagCat, c.level, m.type].filter(Boolean),
          metadata: { duracion: m.duration, tipo: m.type, ...catalogMeta(c) },
        });
      }
    }
  }

  for (const c of COURSES32) {
    const qTexts = c.questions ? c.questions.map((q: any) => `P: ${q.q} R: ${q.a}`).join(' ') : '';
    chunks.push({
      id: `course32__${c.id}`,
      text: `${c.title}. ${c.objective || ''} ${qTexts}`,
      source: c.id,
      sourceType: 'course32',
      title: c.title,
      tags: ['modelo-utopia'],
      metadata: { numero: String(c.number || ''), ...catalogMeta(c) },
    });
    if (c.studyContent) {
      for (const sc of c.studyContent) {
        chunks.push({
          id: `course32__${c.id}__${slugifyId(sc.topic)}`,
          text: `${sc.topic}: ${sc.subtitle}. ${sc.body}${sc.farmerNote ? ' Nota: ' + sc.farmerNote : ''}`,
          source: c.id,
          sourceType: 'course32',
          title: `${c.title} — ${sc.topic}`,
          tags: ['modelo-utopia'],
          metadata: { topic: sc.topic, ...catalogMeta(c) },
        });
      }
    }
  }

  for (const d of BIBLIOTECA) {
    if (!d.id || !d.title) continue;
    if (typeof d.fullText === 'string' && d.fullText.trim() && d.path) {
      chunks.push(...buildSectionedDocumentChunks(d, readMarkdownSource(d), 'biblioteca'));
    } else {
      chunks.push({
        id: `bib__${d.id}`,
        text: `${d.title}. ${d.description || ''} ${d.fullText || ''}`,
        source: d.id,
        sourceType: 'biblioteca',
        title: d.title,
        tags: d.tags || [],
        metadata: {
          ...(d.path ? { source_path: String(d.path) } : {}),
          categoria: d.category || '',
          dificultad: d.difficulty || '',
          autor: d.author || '',
          ...catalogMeta(d),
        },
      });
    }
  }

  for (const r of RECETAS) {
    chunks.push({
      id: `rec__${r.id}`,
      text: `${r.titulo}. ${r.descripcion}. Ingredientes: ${r.ingredientes.join(', ')}. Pasos: ${r.pasos.join(' ')}. Tiempo: ${r.tiempo}.`,
      source: r.id,
      sourceType: 'receta',
      title: r.titulo,
      tags: [r.categoria],
      metadata: { tiempo: r.tiempo, ...catalogMeta(RECETAS_META) },
    });
  }

  chunks.push(...buildRecipeDocumentChunks(RECIPE_DOCUMENTS, RECETAS));

  for (const m of MITOS) {
    chunks.push({
      id: `mito__${m.id}`,
      text: `${m.titulo}. Mito: ${m.mito}. Realidad: ${m.realidad}. Evidencia: ${m.evidencia}. Accion: ${m.accion}.`,
      source: m.id,
      sourceType: 'mito',
      title: m.titulo,
      tags: ['mito'],
      metadata: {},
    });
  }

  for (const p of PILARES) {
    chunks.push({
      id: `pilar__${p.id}`,
      text: `${p.titulo}: ${p.subtitulo}. ${p.descripcion}. Temas: ${p.temas.join(', ')}.`,
      source: p.id,
      sourceType: 'pilar',
      title: p.titulo,
      tags: ['pilar'],
      metadata: {},
    });
  }

  // load unified knowledge-nodes (glosario + comunidad QA)
  const knPath = path.resolve(__dirname, '../../library/metadata/knowledge-nodes.json');
  if (fs.existsSync(knPath)) {
    try {
      const knowledgeNodes = JSON.parse(fs.readFileSync(knPath, 'utf-8')) as any[];
      for (const node of knowledgeNodes) {
        const nodeTags = [...(node.tags || [])];
        nodeTags.push(node.type);
        const nodeRelations = (node.relations || []).map((r: any) => ({
          id: r.id,
          type: r.type,
          title: r.title,
        }));
        chunks.push({
          id: `kn__${(node.id || '').replace(/[^a-z0-9áéíóúñü:_-]/gi, '_')}`,
          text: node.content || '',
          embeddingText: node.type === 'glosario'
            ? `¿Qué es ${node.title}? ${node.title}: ${(node.summary || '').slice(0, 200)} ${nodeTags.join(' ')}`
            : `${node.title} ${node.summary || ''} ${nodeTags.join(' ')}`,
          source: node.id || '',
          sourceType: node.type === 'glosario' ? 'glosario' : 'comunidad',
          title: node.title || '',
          tags: [...new Set(nodeTags.map((t: string) => t.toLowerCase().replace(/[^a-z0-9áéíóúñü\s-]/g, '').trim()).filter(Boolean))],
          metadata: {
            type: node.type,
            category: node.category || node.route?.name || '',
            difficulty: node.difficulty || '',
            ...(nodeRelations.length > 0 ? { relations: JSON.stringify(nodeRelations) } : {}),
          },
        });
      }
      console.log(`[RAG] Loaded ${knowledgeNodes.length} knowledge nodes (${knowledgeNodes.filter((n: any) => n.type === 'glosario').length} glosario, ${knowledgeNodes.filter((n: any) => n.type === 'comunidad').length} comunidad).`);
    } catch (err) {
      console.warn('[RAG] Error loading knowledge-nodes.json:', err);
    }
  }

  // load auto-learned QA from rag_data/auto-learned.json
  const autoLearnedPath = path.resolve(__dirname, '../../rag_data/auto-learned.json');
  if (fs.existsSync(autoLearnedPath)) {
    try {
      const raw = fs.readFileSync(autoLearnedPath, 'utf-8');
      const learnedEntries = JSON.parse(raw) as { id: string; question: string; answer: string; intent?: string; timestamp: number }[];
      for (const entry of learnedEntries) {
        chunks.push({
          id: `auto__${entry.id}`,
          text: `${entry.question}. ${entry.answer}`,
          source: entry.id,
          sourceType: 'aprendido',
          title: entry.question,
          tags: ['aprendido', entry.intent || 'qa'],
          metadata: { intent: entry.intent || 'qa', ...autoLearnedMeta(entry.timestamp) },
        });
      }
      console.log(`[RAG] Loaded ${learnedEntries.length} auto-learned Q&A entries.`);
    } catch (err) {
      console.warn('[RAG] Error loading auto-learned Q&A:', err);
    }
  }

  chunks.push({
    id: 'hero',
    text: `${HERO.titulo}. ${HERO.subtitulo}. ${HERO.descripcion}`,
    source: 'hero',
    sourceType: 'home',
    title: HERO.titulo,
    tags: ['inicio'],
    metadata: catalogMeta(INICIO),
  });

  return buildChunks(chunks);
}
