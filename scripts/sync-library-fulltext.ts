import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { FRONTMATTER, toPlainText } from './lib/markdown-text';

/**
 * Sincroniza `fullText` del catálogo con el cuerpo de los `.md`.
 *
 * `index.json` es el catálogo, pero el dueño del texto es el Markdown. Este
 * comando regenera la copia derivada en texto plano (sin frontmatter ni
 * Markdown) para que el RAG y la búsqueda unificada puedan usar el cuerpo.
 *
 * Motivo: 10 documentos y 5 manuales tenían `fullText` vacío, así que Terra
 * solo veía su título y descripción aunque el archivo existiera en disco.
 * Ejecutar después de editar cualquier documento y antes de reindexar.
 *
 * Uso:
 *   npm run library:fulltext           # escribe cambios
 *   npm run library:fulltext -- --dry-run
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const INDEX_PATH = path.join(ROOT, 'library/metadata/index.json');

const SYNCED_TYPES = new Set(['document', 'manual']);
/** Por debajo de esto es una portada o un marcador, no conocimiento. */
const MIN_BODY_CHARS = 80;

function main() {
  const dryRun = process.argv.includes('--dry-run');
  const index = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf-8'));
  const items: any[] = index.items || [];

  let updated = 0;
  let unchanged = 0;
  const skipped: string[] = [];

  for (const item of items) {
    if (!item.path || !SYNCED_TYPES.has(item.type)) continue;
    if (!/\.md$/i.test(item.path)) continue;

    const filePath = path.join(ROOT, item.path);
    if (!fs.existsSync(filePath)) {
      skipped.push(`${item.id}: archivo no encontrado (${item.path})`);
      continue;
    }

    const raw = fs.readFileSync(filePath, 'utf-8');
    const body = raw.replace(FRONTMATTER, '');
    if (body.trim().length < MIN_BODY_CHARS) {
      skipped.push(`${item.id}: cuerpo de ${body.trim().length} caracteres (portada o marcador)`);
      continue;
    }

    const plain = toPlainText(body);
    if (!plain || plain.length < MIN_BODY_CHARS) {
      skipped.push(`${item.id}: el texto plano quedo vacio`);
      continue;
    }

    if (item.fullText === plain) {
      unchanged += 1;
      continue;
    }

    item.fullText = plain;
    updated += 1;
    console.log(`[library:fulltext] ${dryRun ? 'actualizaria' : 'actualizado'}: ${item.id} (${plain.length} caracteres)`);
  }

  if (updated > 0 && !dryRun) {
    index.generated_at = new Date().toISOString();
    fs.writeFileSync(INDEX_PATH, `${JSON.stringify(index, null, 2)}\n`, 'utf-8');
  }

  console.log(`\n[library:fulltext] ${updated} actualizados, ${unchanged} sin cambios, ${skipped.length} omitidos`);
  for (const reason of skipped) console.log(`  omitido: ${reason}`);
  if (dryRun && updated > 0) {
    console.log('[library:fulltext] dry-run: no se escribio nada');
  }
}

main();
