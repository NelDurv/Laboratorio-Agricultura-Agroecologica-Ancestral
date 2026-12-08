import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildCatalog, ALLOWED_TYPES, type CatalogType } from './lib/catalog';
import { createKnowledgeDraft, slugifyKnowledgeId, validateKnowledgeDraft } from './lib/knowledge-preparer';
import { subtitleTranscriptToMarkdown } from './lib/media-transcript';

const MAX_SOURCE_BYTES = 1_000_000;

function parseOptions(argv: string[]): Map<string, string> {
  const options = new Map<string, string>();
  for (const arg of argv) {
    if (arg === '--help') {
      options.set('help', '');
      continue;
    }
    const match = /^--([a-z-]+)=(.*)$/.exec(arg);
    if (!match) throw new Error(`Opción inválida: ${arg}. Usa --nombre=valor.`);
    options.set(match[1], match[2]);
  }
  return options;
}

function isCatalogType(value: string): value is CatalogType {
  return (ALLOWED_TYPES as readonly string[]).includes(value);
}

function titleFromFilename(inputPath: string): string {
  return path.basename(inputPath, path.extname(inputPath)).replace(/[-_]+/g, ' ').trim();
}

function isWithinDirectory(directory: string, candidate: string): boolean {
  const relative = path.relative(directory, candidate);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

function printUsage(): void {
  console.log([
    'Preparador local de borradores Markdown y transcripciones para Terra',
    '',
    'Uso:',
    '  npm run knowledge:prepare -- --input=archivo.txt [--title="Título"] [--type=document]',
    '  npm run knowledge:prepare -- --input=transcripcion.vtt --type=video',
    '    [--source="URL o referencia"] [--author="Autor"] [--id=slug] [--output=ruta.md]',
    '',
    `Tipos permitidos: ${ALLOWED_TYPES.join(', ')}`,
    'Los borradores se escriben fuera de library/ y nunca se publican ni indexan automáticamente.',
  ].join('\n'));
}

function main(): void {
  const options = parseOptions(process.argv.slice(2));
  if (options.has('help')) {
    printUsage();
    return;
  }

  const inputOption = options.get('input');
  if (!inputOption) throw new Error('Debes indicar --input=archivo.md, .txt, .vtt o .srt.');

  const inputPath = path.resolve(inputOption);
  const extension = path.extname(inputPath).toLowerCase();
  if (!['.md', '.txt', '.vtt', '.srt'].includes(extension)) {
    throw new Error('Solo se aceptan Markdown (.md), texto (.txt) o transcripciones (.vtt, .srt); no archivos multimedia.');
  }
  const inputStat = fs.statSync(inputPath);
  if (!inputStat.isFile()) throw new Error('La entrada debe ser un archivo regular.');
  if (inputStat.size > MAX_SOURCE_BYTES) throw new Error('El archivo supera el límite local de 1 MB.');

  const rawSource = fs.readFileSync(inputPath, 'utf8');
  const sourceText = extension === '.vtt' || extension === '.srt'
    ? subtitleTranscriptToMarkdown(rawSource)
    : rawSource;
  const title = options.get('title')?.trim() || titleFromFilename(inputPath);
  const rawType = options.get('type') || 'document';
  if (!isCatalogType(rawType)) {
    throw new Error(`Tipo no permitido. Usa uno de: ${ALLOWED_TYPES.join(', ')}.`);
  }
  if ((extension === '.vtt' || extension === '.srt') && rawType !== 'audio' && rawType !== 'video') {
    throw new Error('Para una transcripción .vtt o .srt indica --type=audio o --type=video.');
  }
  const type = rawType;

  const id = options.get('id')?.trim() || slugifyKnowledgeId(title);
  const outputPath = path.resolve(options.get('output') || path.join('knowledge-drafts', `${id}.md`));
  const libraryPath = path.resolve('library');
  if (isWithinDirectory(libraryPath, outputPath)) {
    throw new Error('El preparador no puede escribir dentro de library/.');
  }
  if (path.extname(outputPath).toLowerCase() !== '.md') {
    throw new Error('El archivo de salida debe tener extensión .md.');
  }

  const markdown = createKnowledgeDraft({
    id,
    type,
    title,
    source: options.get('source')?.trim() || path.basename(inputPath),
    author: options.get('author')?.trim(),
    date: new Date().toISOString().slice(0, 10),
  }, sourceText);
  const existingIds = buildCatalog().items.map(item => item.id);
  const issues = validateKnowledgeDraft(markdown, existingIds);
  if (issues.length > 0) {
    throw new Error(`Borrador no válido:\n- ${issues.join('\n- ')}`);
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, markdown, { encoding: 'utf8', flag: 'wx' });
  console.log(`Borrador creado para revisión: ${outputPath}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  try {
    main();
  } catch (error) {
    console.error(`[knowledge:prepare] ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
