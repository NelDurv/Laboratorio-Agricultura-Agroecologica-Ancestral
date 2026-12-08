/**
 * Texto plano derivado de un Markdown.
 *
 * Vive en `lib/` porque lo usan tanto el catálogo (`sync-catalog.ts`) como el
 * sincronizador histórico de `fullText` (`sync-library-fulltext.ts`). Antes
 * estaba duplicado en el segundo y cualquier cambio de limpieza podía dejar
 * los dos derivados desalineados.
 */

export const FRONTMATTER = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/;

const JSON_LABELS: Record<string, string> = {
  descripcion: '',
  rangoIdeal: 'Rango ideal:',
  rango_ideal: 'Rango ideal:',
  pasos: 'Pasos:',
  consejos: 'Consejos:',
  advertencia: 'Advertencia:',
  advertencias: 'Advertencias:',
  notas: 'Notas:',
};

const JSON_IGNORED = new Set(['id', 'titulo', 'title', 'icono', 'icon', 'color', 'bgColor', 'bg_color']);

export function stripMarkdown(input: string): string {
  let text = input.replace(FRONTMATTER, '');

  // Los bloques de código conservan su contenido; solo se quitan las vallas.
  text = text.replace(/^\s*```[^\n]*$/gm, '');
  // Imágenes y enlaces: conserva el texto visible, descarta la URL.
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  // Encabezados y citas.
  text = text.replace(/^\s{0,3}#{1,6}\s+/gm, '');
  text = text.replace(/^\s{0,3}>\s?/gm, '');
  // Viñetas y numeración: el texto se queda, el marcador no.
  text = text.replace(/^\s{0,3}(?:[-*+]|\d+\.)\s+/gm, '');
  // Énfasis, código inline y reglas horizontales.
  text = text.replace(/\*\*([^*]+)\*\*/g, '$1');
  text = text.replace(/__([^_]+)__/g, '$1');
  text = text.replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1$2');
  text = text.replace(/`([^`]+)`/g, '$1');
  text = text.replace(/^\s*([-*_])\1{2,}\s*$/gm, '');
  text = text.replace(/^\s*=+\s*$/gm, '');

  return text
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Los manuales de instrumentos se migraron como un volcado JSON dentro del
 * `.md`. Indexar las llaves (`"pasos": [`) ensucia los embeddings, así que se
 * convierte el objeto en prosa legible.
 */
export function flattenJsonBody(body: string): string | null {
  // El .md migrado conserva un `# Título` antes del volcado JSON.
  const candidate = body.replace(/^\s*#{1,6}\s+[^\n]*\r?\n/, '').trim();
  if (!candidate.startsWith('{')) return null;

  let data: Record<string, unknown>;
  try {
    data = JSON.parse(candidate);
  } catch {
    return null;
  }

  const parts: string[] = [];
  for (const [key, value] of Object.entries(data)) {
    if (JSON_IGNORED.has(key)) continue;

    const label = JSON_LABELS[key];
    let rendered = '';
    if (typeof value === 'string') rendered = value;
    else if (Array.isArray(value)) {
      rendered = value
        .map((item) => (typeof item === 'string' ? item : JSON.stringify(item)))
        .join(' ');
    } else if (value && typeof value === 'object') {
      rendered = JSON.stringify(value);
    } else if (value !== null && value !== undefined) {
      rendered = String(value);
    }

    rendered = rendered.trim();
    if (!rendered) continue;

    if (label === undefined) parts.push(`${key}: ${rendered}`);
    else parts.push(label ? `${label} ${rendered}` : rendered);
  }

  return parts.join('\n\n');
}

export function toPlainText(body: string): string {
  const fromJson = flattenJsonBody(body);
  return stripMarkdown(fromJson ?? body);
}
