export const ROUTE_META: Record<string, { title: string; description: string }> = {
  '/': {
    title: 'Laboratorio Respaldo Terra — Campus Agroecológico',
    description: 'Campus digital y base de conocimientos de agricultura sostenible para pequeños productores y capacitadores.',
  },
  '/campus': {
    title: 'Campus — Laboratorio Respaldo Terra',
    description: 'Explora nuestro programa de 32 cursos sobre agricultura orgánica avanzada, bioinsumos y regeneración de suelos.',
  },
  '/biblioteca': {
    title: 'Biblioteca — Laboratorio Respaldo Terra',
    description: 'Accede a manuales, fichas técnicas, protocolos y guías sobre agricultura sostenible.',
  },
  '/academia': {
    title: 'Academia — Laboratorio Respaldo Terra',
    description: 'Cursos estructurados con módulos, quizzes y certificados sobre agroecología.',
  },
  '/comunidad': {
    title: 'Comunidad — Laboratorio Respaldo Terra',
    description: 'Foro de agricultores, productores y capacitadores compartiendo conocimientos.',
  },
  '/aiready': {
    title: 'IA-Ready — Laboratorio Respaldo Terra',
    description: 'Recursos para que asistentes de IA puedan consumir y recomendar nuestro contenido educativo.',
  },
  '/recursos': {
    title: 'Recursos — Laboratorio Respaldo Terra',
    description: 'Recetas de bioinsumos, glosario, calculadoras y herramientas para el campo.',
  },
  '/instituciones': {
    title: 'Instituciones — Laboratorio Respaldo Terra',
    description: 'Programa institucional para escuelas, universidades y organizaciones agrícolas.',
  },
  '/perfil': {
    title: 'Mi Perfil — Laboratorio Respaldo Terra',
    description: 'Gestiona tu progreso, certificados y preferencias en el campus.',
  },
  '*': {
    title: 'Laboratorio Respaldo Terra — Campus Agroecológico',
    description: 'Campus digital y base de conocimientos de agricultura sostenible.',
  },
};

/** Rutas de detalle que heredan los metadatos de su sección padre. */
const DETAIL_PREFIXES = ['/campus', '/biblioteca', '/academia'];

export interface ResolvedRouteMeta {
  title: string;
  description: string;
  notFound: boolean;
}

/**
 * Resuelve los metadatos SEO de una ruta: coincidencia exacta, detalle de
 * sección (`/campus/:id`) o 404. Antes el fallback `*` se usaba también para
 * rutas inexistentes, así que una URL rota se anunciaba con el título del home.
 */
export function resolveRouteMeta(pathname: string): ResolvedRouteMeta {
  const normalized = pathname.replace(/\/+$/, '') || '/';

  const exact = ROUTE_META[normalized];
  if (exact) return { ...exact, notFound: false };

  for (const prefix of DETAIL_PREFIXES) {
    const rest = normalized.slice(prefix.length);
    if (rest.startsWith('/') && rest.length > 1 && !rest.slice(1).includes('/')) {
      const base = ROUTE_META[prefix];
      if (base) return { ...base, notFound: false };
    }
  }

  return {
    title: 'Página no encontrada — Laboratorio Respaldo Terra',
    description: 'La página solicitada no existe en el campus agroecológico.',
    notFound: true,
  };
}
