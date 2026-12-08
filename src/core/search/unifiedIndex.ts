import type { KnowledgeType, KnowledgeNode } from '../knowledge/types';
import { COURSES, BIBLIOTECA, RECETAS, GLOSARIO, PILARES, MITOS, CASOS_EXITO, NUMEROS_CLAVE, SUBTEMAS, COMMUNITY_POSTS, COURSES32 } from '../../services/index-data';
import type { Pilar, Mito, SubtemaDetalle } from '../../types';

// ───────────────────────────────────────
// Normalized entry — used by both graph + search
// ───────────────────────────────────────

export interface NormalizedEntry {
  id: string;
  type: KnowledgeType;
  title: string;
  description: string;
  fullText: string;
  tags: string[];
  keywords: string[];
  relatedTo: string[];
  taxons: string[];
  category: string;
  subcategory?: string;
  difficulty?: string;
}

const typeMap: Record<string, KnowledgeType> = {
  'Artículos': 'article',
  'Manuales': 'manual',
  'Fichas Técnicas': 'guide',
  'Protocolos': 'protocol',
  'Guías': 'guide',
  'Infografías': 'infographic',
  // Los manuales de instrumentos usan categorías propias, no "Manuales".
  'instrumento': 'manual',
  'medición': 'manual',
};

function relatedIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    .map(id => id.trim());
}

export function getCatalogRelatedResourceIds(item: Record<string, unknown>): string[] {
  return [...new Set([
    ...relatedIds(item.related_resources),
    ...relatedIds(item.related_courses),
    ...relatedIds(item.relatedCourses),
  ])];
}

const STOP_WORDS = new Set([
  'que', 'del', 'las', 'los', 'con', 'para', 'como', 'una', 'más',
  'este', 'esta', 'entre', 'sobre', 'tiene', 'hasta', 'todo', 'pero',
  'muy', 'cómo', 'qué', 'por', 'puede', 'debe', 'hace', 'hacer',
  'cuál', 'eres', 'sabes', 'dime', 'quiero', 'necesito', 'ayuda',
  'hola', 'gracias', 'bueno', 'buena', 'son', 'sus', 'han', 'era',
]);

const TECH_TERMS = [
  'agua', 'azufre', 'cal', 'melaza', 'microorganismos', 'estiércol', 'compost',
  'caldo', 'sulfocálcico', 'biodinámica', 'silicio', 'ORP', 'IASS', 'MPASi',
  'biosilicificación', 'quelatación', 'glomalina', 'rH', 'CICE', 'humus',
  'lombriz', 'bokashi', 'micorrizas', 'trichoderma', 'bacillus', 'fosforita',
  'roca', 'mineral', 'suelo', 'abono', 'fermentado', 'bioinsumos', 'ceniza',
  'fotosíntesis', 'clorofila', 'nitrógeno', 'fósforo', 'potasio', 'calcio',
  'magnesio', 'azufre', 'hierro', 'zinc', 'manganeso', 'boro', 'molibdeno',
  'estomas', 'cutícula', 'radicular', 'rizosfera', 'micelio', 'esporas',
  'inóculo', 'aeróbico', 'anaeróbico', 'pH', 'conductividad', 'humedad',
];

function tokenize(text: string): string[] {
  const raw = text.toLowerCase().replace(/[^a-záéíóúñü0-9\s]/g, ' ').split(/\s+/);
  return [...new Set(raw.filter(w => w.length > 2 && !STOP_WORDS.has(w)))];
}

/** Extract meaningful keywords from text, prioritizing technical terms */
function extractKeywords(...texts: string[]): string[] {
  const all = texts.join(' ').toLowerCase();
  const tokens = tokenize(all);
  // Technical terms first, then other tokens
  const tech = tokens.filter(t => TECH_TERMS.some(term => term.includes(t) || t.includes(term)));
  const other = tokens.filter(t => !tech.includes(t));
  return [...new Set([...tech, ...other])].slice(0, 15);
}

// ───────────────────────────────────────
// Normalizers
// ───────────────────────────────────────

function normalizeCourses(entries: NormalizedEntry[]) {
  for (const c of COURSES) {
    const cat = typeof c.category === 'string' ? c.category : (Array.isArray(c.category) ? c.category[0] : '');
    const fullText = c.description || '';
    entries.push({
      id: c.id,
      type: 'course',
      title: c.title,
      description: c.description || '',
      fullText,
      tags: [cat, c.level, ...c.title.toLowerCase().split(' ').slice(0, 5)].filter(Boolean),
      keywords: extractKeywords(c.title, c.description || ''),
      relatedTo: [],
      taxons: ['cursos', cat],
      category: 'cursos',
      subcategory: cat,
      difficulty: c.level,
    });
  }

  for (const c32 of COURSES32) {
    const qTexts = Array.isArray(c32.questions) ? c32.questions.map(q => q.q).join(' ') : '';
    const fullText = [c32.objective || '', qTexts].join('\n');
    entries.push({
      id: c32.id,
      type: 'course',
      title: c32.title,
      description: c32.objective || '',
      fullText,
      tags: tokenize(c32.title).slice(0, 5),
      keywords: extractKeywords(c32.title, c32.objective || '', qTexts),
      relatedTo: [],
      taxons: ['cursos', 'cursos32'],
      category: 'cursos',
      subcategory: 'curso',
    });
  }
}

function normalizeBiblioteca(entries: NormalizedEntry[]) {
  const datasetRecipeIds = new Set(RECETAS.map((recipe: any) => recipe.id));
  const duplicateRecipeIds = BIBLIOTECA
    .filter((item: any) => item.type === 'recipe' && datasetRecipeIds.has(item.id))
    .map((item: any) => item.id);

  if (duplicateRecipeIds.length > 0) {
    throw new Error(
      `Las recetas Markdown duplican IDs del dataset home-recetas: ${duplicateRecipeIds.join(', ')}. ` +
      'Actualiza la fuente canónica existente o asigna IDs únicos.',
    );
  }

  for (const d of BIBLIOTECA) {
    if (!d.id || !d.title) continue;
    const cat = typeof d.category === 'string' ? d.category : (Array.isArray(d.category) ? d.category[0] : '');
    const mediaType = d.type === 'audio' || d.type === 'video' ? d.type : '';
    entries.push({
      id: d.id,
      type: d.type === 'recipe' ? 'recipe' : mediaType || typeMap[cat] || 'article',
      title: d.title,
      description: d.description || '',
      fullText: d.fullText || d.description || '',
      tags: Array.isArray(d.tags) ? d.tags : [],
      keywords: extractKeywords(d.title, d.description || '', mediaType),
      relatedTo: getCatalogRelatedResourceIds(d),
      taxons: d.type === 'recipe'
        ? ['recursos', 'recetas', cat]
        : ['biblioteca', mediaType || cat].filter(Boolean),
      category: d.type === 'recipe' ? 'recetas' : cat || mediaType,
      subcategory: typeof d.subcategory === 'string' ? d.subcategory : '',
      difficulty: d.difficulty || '',
    });
  }
}

function normalizeRecetas(entries: NormalizedEntry[]) {
  for (const r of RECETAS) {
    const ingredientText = r.ingredientes.join(' ');
    const pasoText = r.pasos.join(' ');
    const fullText = [r.descripcion, ingredientText, pasoText].join('\n');
    entries.push({
      id: r.id,
      type: 'recipe',
      title: r.titulo,
      description: r.descripcion,
      fullText,
      tags: [r.categoria, r.tiempo, ...ingredientText.split(' ').slice(0, 8)],
      keywords: extractKeywords(r.titulo, r.descripcion, ingredientText),
      relatedTo: [],
      taxons: ['recursos', 'recetas', r.categoria],
      category: 'recetas',
      subcategory: r.categoria,
      difficulty: r.tiempo.includes('hora') ? 'Bajo' : r.tiempo.includes('día') ? 'Medio' : undefined,
    });
  }
}

function normalizeGlosario(entries: NormalizedEntry[]) {
  for (const g of GLOSARIO) {
    entries.push({
      id: `glosario-${g.termino}`,
      type: 'glossary',
      title: g.termino,
      description: g.definicion,
      fullText: g.definicion,
      tags: [g.termino, ...tokenize(g.definicion).slice(0, 6)],
      keywords: extractKeywords(g.termino, g.definicion),
      relatedTo: [],
      taxons: ['recursos', 'glosario'],
      category: 'glosario',
    });
  }
}

function normalizePilares(entries: NormalizedEntry[]) {
  for (const p of PILARES) {
    entries.push({
      id: `pilar-${p.id}`,
      type: 'research',
      title: p.titulo,
      description: p.descripcion,
      fullText: `${p.titulo}: ${p.descripcion}`,
      tags: p.temas.slice(0, 8),
      keywords: extractKeywords(p.titulo, p.descripcion, ...(p.temas || [])),
      relatedTo: [],
      taxons: ['inicio', 'pilares', p.id],
      category: 'pilares',
    });
  }
}

function normalizeMitos(entries: NormalizedEntry[]) {
  for (const m of MITOS) {
    const fullText = `${m.mito}\nRealidad: ${m.realidad}\nEvidencia: ${m.evidencia}\nAcción: ${m.accion}`;
    entries.push({
      id: m.id,
      type: 'research',
      title: m.titulo,
      description: m.realidad,
      fullText,
      tags: tokenize(m.titulo).slice(0, 4).concat(tokenize(m.realidad).slice(0, 4)),
      keywords: extractKeywords(m.titulo, m.realidad, m.evidencia, m.accion),
      relatedTo: [],
      taxons: ['inicio', 'mitos', m.id],
      category: 'mitos',
    });
  }
}

function normalizeCasosExito(entries: NormalizedEntry[]) {
  for (const ce of CASOS_EXITO) {
    const resultText = Array.isArray(ce.resultados) ? ce.resultados.join(' ') : '';
    entries.push({
      id: `caso-${ce.id}`,
      type: 'research',
      title: ce.titulo,
      description: ce.descripcion,
      fullText: `${ce.descripcion}\nResultados: ${resultText}`,
      tags: [ce.cultivo, ce.ubicacion, ...tokenize(ce.descripcion).slice(0, 4)],
      keywords: extractKeywords(ce.titulo, ce.descripcion, resultText, ce.cultivo),
      relatedTo: [],
      taxons: ['inicio', 'casos_exito', ce.cultivo.toLowerCase()],
      category: 'casos_exito',
    });
  }
}

function normalizeNumerosClave(entries: NormalizedEntry[]) {
  for (const nc of NUMEROS_CLAVE) {
    entries.push({
      id: `numero-${nc.label.slice(0, 30)}`,
      type: 'statistic',
      title: nc.valor,
      description: nc.label,
      fullText: nc.label,
      tags: tokenize(nc.label),
      keywords: extractKeywords(nc.label, nc.valor),
      relatedTo: [],
      taxons: ['inicio', 'numeros_clave'],
      category: 'numeros_clave',
    });
  }
}

function normalizeSubtemas(entries: NormalizedEntry[]) {
  for (const [key, st] of Object.entries(SUBTEMAS)) {
    const subTagText = (st.subtemas || []).join(' ');
    entries.push({
      id: `subtema-${key.slice(0, 40)}`,
      type: 'article',
      title: key,
      description: st.descripcion,
      fullText: `${st.descripcion} ${subTagText}`,
      tags: (st.subtemas || []).slice(0, 6).concat(tokenize(key).slice(0, 3)),
      keywords: extractKeywords(key, st.descripcion, subTagText),
      relatedTo: [],
      taxons: ['inicio', 'subtemas'],
      category: 'subtemas',
    });
  }
}

function normalizeComunidad(entries: NormalizedEntry[]) {
  for (const post of COMMUNITY_POSTS) {
    entries.push({
      id: post.id,
      type: 'news',
      title: post.title,
      // `content` viene recortado a CONTENT_LIMIT por `client-index.json`.
      description: post.content.slice(0, 200),
      fullText: post.content,
      // Etiquetas curadas de la fuente; si una fila no trae (272 de 2 468)
      // se recurre a las palabras del título, igual que antes.
      tags: [
        post.category,
        ...(Array.isArray(post.tags) && post.tags.length > 0
          ? post.tags
          : tokenize(post.title).slice(0, 5)),
      ],
      keywords: extractKeywords(post.title, post.content),
      relatedTo: [],
      taxons: ['comunidad', post.category.toLowerCase()],
      category: 'comunidad',
    });
  }
}

// ───────────────────────────────────────
// Build unified index
// ───────────────────────────────────────

let _entries: NormalizedEntry[] | null = null;

export function invalidateIndex(): void {
  _entries = null;
}

function nodeToEntry(node: KnowledgeNode): NormalizedEntry {
  return {
    id: node.id,
    type: node.type,
    title: node.title,
    description: node.description,
    fullText: node.fullText || '',
    tags: node.tags,
    keywords: node.keywords,
    relatedTo: node.relatedTo,
    taxons: node.taxons,
    category: 'aprendido',
    subcategory: 'qa',
  };
}

export function buildUnifiedIndex(): NormalizedEntry[] {
  if (_entries) return _entries;
  const entries: NormalizedEntry[] = [];
  normalizeCourses(entries);
  normalizeBiblioteca(entries);
  normalizeRecetas(entries);
  normalizeGlosario(entries);
  normalizePilares(entries);
  normalizeMitos(entries);
  normalizeCasosExito(entries);
  normalizeNumerosClave(entries);
  normalizeSubtemas(entries);
  normalizeComunidad(entries);

  // merge dynamically learned QA from localStorage
  try {
    const raw = localStorage.getItem('aa_learned_qa');
    if (raw) {
      const learned = JSON.parse(raw) as KnowledgeNode[];
      for (const node of learned) {
        if (!entries.some(e => e.id === node.id)) {
          entries.push(nodeToEntry(node));
        }
      }
    }
  } catch {
    // localStorage not available or invalid data — skip
  }

  _entries = entries;
  return entries;
}

// ───────────────────────────────────────
// Build KnowledgeNodes from unified index
// ───────────────────────────────────────

/**
 * F4.1: el grafo no puede tener dos nodos con el mismo `id` (rompe las aristas
 * y el Louvain). Se conserva la primera entrada, que sigue el orden canónico
 * de `buildUnifiedIndex` (cursos → biblioteca → recetas → glosario → …).
 */
export function entriesToNodes(entries: NormalizedEntry[]): KnowledgeNode[] {
  const seen = new Set<string>();
  const nodes: KnowledgeNode[] = [];
  for (const e of entries) {
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    nodes.push({
      id: e.id,
      type: e.type,
      title: e.title,
      description: e.description,
      fullText: e.fullText,
      tags: e.tags,
      keywords: e.keywords,
      relatedTo: e.relatedTo,
      taxons: e.taxons,
      difficulty: e.difficulty as any,
    });
  }
  return nodes;
}
