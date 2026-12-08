import indexData from '../../library/metadata/index.json' with { type: 'json' };
import mitosData from '../../library/metadata/mitos.json' with { type: 'json' };
import pilaresData from '../../library/metadata/pilares.json' with { type: 'json' };
import numerosClaveData from '../../library/metadata/numeros-clave.json' with { type: 'json' };
import glosarioData from '../../library/metadata/glosario-completo.json' with { type: 'json' };
import clientIndexData from '../../library/metadata/client-index.json' with { type: 'json' };

const items: any[] = (indexData as any).items || [];

const inicio = items.find((i: any) => i.id === 'inicio');
const homeRecetas = items.find((i: any) => i.id === 'home-recetas');
const homeBiblioteca = items.find((i: any) => i.id === 'home-biblioteca');
const homeGlosario = items.find((i: any) => i.id === 'home-glosario');
const casosExito = items.find((i: any) => i.id === 'casos-exito');
const subtemasItem = items.find((i: any) => i.id === 'subtemas-biblioteca');

export function isLocalSearchLibraryItem(item: {
  type?: unknown;
  role?: unknown;
  fullText?: unknown;
}): boolean {
  if (item.type === 'document') return true;
  return (item.type === 'manual' || item.type === 'recipe' || item.type === 'audio' || item.type === 'video') &&
    item.role !== 'home-view' &&
    typeof item.fullText === 'string' &&
    item.fullText.trim().length > 0;
}

function parseJSONField(val: any): any {
  if (typeof val === 'string') { try { return JSON.parse(val); } catch { return val; } }
  return val || [];
}

export const COURSES = items.filter((i: any) => i.type === 'course');
export const COURSES32 = items.filter((i: any) => i.type === 'course-advanced');
// Documentos, manuales, recetas y transcripciones con cuerpo real. Las
// portadas (`inicio`) se quedan fuera porque su .md es solo un título.
export const BIBLIOTECA = items.filter(isLocalSearchLibraryItem);
// F1/F2: los datasets de portada se leen de un archivo, no de copias inline.
// El dueno editorial es `glosario-enriquecido-completo.json`; el cliente consume
// el export ligero `{ termino, definicion }` para no cargar las definiciones
// simple/tecnica en el bundle. `glossary-identity.data.test.ts` exige que ambos
// archivos sean identicos, y `npm run glossary:export` regenera el export.
export const GLOSARIO = (glosarioData as any[]).length
  ? glosarioData
  : (homeGlosario?.glosario || []);
export const RECETAS = parseJSONField(homeRecetas?.recetas);
export const MITOS = mitosData as any[];
export const PILARES = pilaresData as any[];
export const HERO = { titulo: inicio?.title || 'Laboratorio Respaldo Terra', subtitulo: '', descripcion: '' };
export const NUMEROS_CLAVE = numerosClaveData as any[];
export const CASOS_EXITO = parseJSONField(casosExito?.casos_exito);
export const SUBTEMAS: Record<string, any> = {};
/**
 * F7 — Preguntas y respuestas de la comunidad en el índice del cliente.
 *
 * Antes venían de `index.json[community-posts]`, que está vacío: el buscador
 * local no encontraba ninguno de los 2 468 hilos canónicos. Ahora salen del
 * índice slim `client-index.json` (generado por `npm run client:index` desde
 * `comunidad-qa.json`), que recorta `content` para no superar el gate de
 * bundle. `normalizeComunidad` deriva `description`, `fullText` y `keywords`
 * en tiempo de ejecución.
 */
export const COMMUNITY_POSTS = (clientIndexData as any).rows || [];
