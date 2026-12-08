import { ALLOWED_TYPES, type CatalogType } from './catalog';
import { parseFrontmatter } from './frontmatter';

export interface KnowledgeDraftMetadata {
  id: string;
  type: CatalogType;
  title: string;
  source: string;
  author?: string;
  date: string;
}

function yamlString(value: string): string {
  return JSON.stringify(value);
}

export function slugifyKnowledgeId(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function createKnowledgeDraft(
  metadata: KnowledgeDraftMetadata,
  sourceText: string,
): string {
  const parsedSource = parseFrontmatter(sourceText);
  const body = parsedSource.hasFrontmatter ? parsedSource.body.trim() : sourceText.trim();
  const authorField = metadata.author ? `author: ${yamlString(metadata.author)}\n` : '';

  return `---
id: ${yamlString(metadata.id)}
type: ${yamlString(metadata.type)}
title: ${yamlString(metadata.title)}
source: ${yamlString(metadata.source)}
${authorField}created_at: ${yamlString(metadata.date)}
updated_at: ${yamlString(metadata.date)}
version: 1
---
# ${metadata.title}

> Borrador preparado localmente. Revisar y aprobar antes de publicarlo en \`library/content\`.

## Contenido fuente

${body}

## Revisión editorial pendiente

- Identificar el tipo de fuente y registrar procedencia, contexto y atribución disponibles. Para saberes orales o tradicionales no se exige estudio científico ni autor individual; no inventar datos faltantes.
- Confirmar consentimiento, atribución preferida y restricciones antes de publicar contenido compartido en confianza o culturalmente restringido.
- Distinguir tradición o experiencia local de validación científica; revisar aparte seguridad, dosis y afirmaciones de eficacia.
- Revisar datos, unidades, contexto territorial y recomendaciones prácticas.
- Añadir una descripción breve y etiquetas canónicas antes de publicar.
`;
}

export function validateKnowledgeDraft(
  markdown: string,
  existingIds: readonly string[] = [],
): string[] {
  const { data, body, hasFrontmatter } = parseFrontmatter(markdown);
  const issues: string[] = [];

  if (!hasFrontmatter) issues.push('Falta el frontmatter.');

  const id = typeof data.id === 'string' ? data.id.trim() : '';
  const type = typeof data.type === 'string' ? data.type.trim() : '';
  const title = typeof data.title === 'string' ? data.title.trim() : '';
  const source = typeof data.source === 'string' ? data.source.trim() : '';
  const sourceHeading = body.indexOf('## Contenido fuente');
  const reviewHeading = body.indexOf('## Revisión editorial pendiente');
  const sourceBody = sourceHeading >= 0
    ? body.slice(sourceHeading + '## Contenido fuente'.length, reviewHeading >= 0 ? reviewHeading : undefined).trim()
    : body.trim();

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) issues.push('El id debe ser kebab-case ASCII.');
  else if (existingIds.includes(id)) issues.push(`El id "${id}" ya existe en el catálogo.`);

  if (!(ALLOWED_TYPES as readonly string[]).includes(type)) {
    issues.push(`El type debe ser uno de: ${ALLOWED_TYPES.join(', ')}.`);
  }
  if (!title) issues.push('Falta title en el frontmatter.');
  if (!source) issues.push('Falta source/procedencia en el frontmatter.');
  if (!sourceBody) issues.push('El documento no contiene texto fuente.');

  const createdAt = typeof data.created_at === 'string' ? data.created_at : '';
  const updatedAt = typeof data.updated_at === 'string' ? data.updated_at : '';
  if (!createdAt && !updatedAt) issues.push('Se requiere created_at o updated_at.');

  return issues;
}
