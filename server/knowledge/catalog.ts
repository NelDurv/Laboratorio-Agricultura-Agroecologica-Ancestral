/**
 * Catálogo docente de la Academia.
 *
 * `agricultura-antigua-export.json` es la fuente de contenido completa del
 * curso: `academia` trae los 9 cursos base (con sus módulos ya preparados) y
 * `campus` los 32 cursos avanzados (con `studyContent` en vez de módulos).
 * `library/metadata/index.json` solo guarda metadatos, así que usarlo para el
 * detalle deja `course.modules` en `undefined` y la vista revienta al leer
 * `modules[0]`. Este módulo normaliza ambas fuentes a una sola forma.
 */

export interface CatalogModule {
  id: string;
  title: string;
  subtitle?: string;
  duration?: string;
  type: string;
  content: string;
  quiz?: unknown;
}

export interface CatalogCourse {
  id: string;
  title: string;
  description: string;
  level: string;
  category: string;
  duration: string;
  lessonsCount: number;
  image: string;
  rating: number;
  isPremium: boolean;
  author: string;
  modules: CatalogModule[];
}

interface ExportLike {
  academia?: any[];
  campus?: any[];
}

function normalizeModules(course: any): CatalogModule[] {
  if (Array.isArray(course?.modules) && course.modules.length > 0) {
    return course.modules.filter((m: any) => m && m.id);
  }

  const content: any[] = Array.isArray(course?.studyContent) ? course.studyContent : [];
  const modules: CatalogModule[] = content.map((section, index) => ({
    id: `${course.id}-m${index + 1}`,
    title: section?.topic || `Lección ${index + 1}`,
    subtitle: section?.subtitle || '',
    duration: '',
    type: 'lecture',
    content: [section?.body, section?.farmerNote ? `Nota del agricultor: ${section.farmerNote}` : '']
      .filter(Boolean)
      .join('\n\n'),
  }));

  /*
   * Los cursos avanzados c4–c32 no traen `studyContent`: su contenido vive en
   * `questions` (preguntas y respuestas) y `practicalTests`. Sin este mapeo el
   * curso aparecía en el catálogo con 0 módulos y el aula quedaba inaccesible.
   */
  if (modules.length === 0 && Array.isArray(course?.questions)) {
    course.questions.forEach((item: any, index: number) => {
      if (!item?.q || !item?.a) return;
      modules.push({
        id: `${course.id}-q${index + 1}`,
        title: item.q,
        duration: '',
        type: 'lecture',
        content: String(item.a),
      });
    });
  }

  const practices: string[] = Array.isArray(course?.practicalTests)
    ? course.practicalTests.filter((t: any) => typeof t === 'string' && t.trim())
    : [];
  if (practices.length > 0 && !modules.some(m => m.id === `${course.id}-practicas`)) {
    modules.push({
      id: `${course.id}-practicas`,
      title: 'Prácticas de campo',
      duration: '',
      type: 'practical',
      content: practices.map((t, i) => `${i + 1}. ${t}`).join('\n'),
    });
  }

  return modules;
}

function fromAcademia(course: any): CatalogCourse {
  const modules = normalizeModules(course);
  return {
    id: course.id,
    title: course.title || course.id,
    description: course.extendedDescription || course.description || '',
    level: course.level || 'Principiante',
    category: course.category || 'Curso',
    duration: course.duration || '',
    lessonsCount: Number(course.lessonsCount) || modules.length,
    image: course.image || '',
    rating: Number(course.rating) || 5,
    isPremium: Boolean(course.isPremium),
    author: course.author || 'Equipo TERRA',
    modules,
  };
}

function fromCampus(course: any): CatalogCourse {
  const modules = normalizeModules(course);
  return {
    id: course.id,
    title: course.title || course.id,
    description: course.objective || '',
    level: course.level || 'Avanzado',
    category: course.category || 'Campus Avanzado',
    duration: course.duration || '',
    lessonsCount: modules.length,
    image: course.image || '',
    rating: Number(course.rating) || 5,
    isPremium: false,
    author: course.author || 'Equipo TERRA',
    modules,
  };
}

/**
 * Une los cursos base y avanzados en un catálogo único, sin ids duplicados.
 * Un curso sin contenido docente (`modules` vacío) se conserva pero marcado
 * por `lessonsCount: 0`; la UI decide si puede abrir el aula.
 */
export function buildCoursesCatalog(data: ExportLike | null | undefined): CatalogCourse[] {
  if (!data) return [];

  const seen = new Set<string>();
  const catalog: CatalogCourse[] = [];

  for (const course of data.academia || []) {
    if (!course?.id || seen.has(course.id)) continue;
    seen.add(course.id);
    catalog.push(fromAcademia(course));
  }

  for (const course of data.campus || []) {
    if (!course?.id || seen.has(course.id)) continue;
    seen.add(course.id);
    catalog.push(fromCampus(course));
  }

  return catalog;
}

/** Curso del catálogo por id, o `null` si no existe. */
export function findCatalogCourse(
  data: ExportLike | null | undefined,
  id: string,
): CatalogCourse | null {
  return buildCoursesCatalog(data).find(course => course.id === id) ?? null;
}
