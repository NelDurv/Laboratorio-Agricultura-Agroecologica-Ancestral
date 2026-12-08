import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { indexChunks } from './chroma';
import { chunkText } from './text';
import type { RagChunk } from './types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const METADATA_PATH = path.join(ROOT, 'library/metadata/index.json');

export async function indexLibrary(): Promise<{ chunks: number; indexed: number }> {
  console.log('\n🚀 Iniciando indexación de Library...\n');

  // F6.1: este indexador recorre TODOS los .md, que ya están cubiertos por
  // `chunkAllContent()` (documentos/manuales vía fullText, glosarios y
  // comunidad vía nodos). Usarlo sobre la misma colección duplica contenido y
  // compite con `rag:reindex`, que es la vía canónica.
  if (process.env.ALLOW_LIBRARY_INDEXER !== '1') {
    throw new Error(
      'rag:library está desactivado: chunkAllContent() ya indexa documentos, ' +
        'manuales, glosarios y comunidad, así que este indexador duplica la ' +
        'colección. Usa `npm run rag:reindex` o `npm run rag:reconcile`. ' +
        'Para una ejecución aislada de diagnóstico, define ALLOW_LIBRARY_INDEXER=1.',
    );
  }

  if (!fs.existsSync(METADATA_PATH)) {
    throw new Error('No se encontró library/metadata/index.json. Ejecuta la migración primero.');
  }

  const indexData = JSON.parse(fs.readFileSync(METADATA_PATH, 'utf-8'));
  const items = indexData.items || [];

  const contentItems = items.filter((item: any) => item.path && item.path.endsWith('.md'));

  console.log(`📚 Encontrados ${contentItems.length} archivos Markdown para indexar.\n`);

  const ragChunks: RagChunk[] = [];

  for (const item of contentItems) {
    const filePath = path.join(ROOT, item.path);

    if (!fs.existsSync(filePath)) {
      console.warn(`⚠️ Archivo no encontrado: ${item.path}`);
      continue;
    }

    const content = fs.readFileSync(filePath, 'utf-8');

    const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const body = frontmatterMatch ? frontmatterMatch[2] : content;

    const chunks = chunkText(body);

    for (let i = 0; i < chunks.length; i++) {
      const tags: string[] = [];
      if (item.type) tags.push(item.type);
      if (item.category) {
        if (Array.isArray(item.category)) tags.push(...item.category);
        else tags.push(item.category);
      }
      if (item.tags) {
        if (Array.isArray(item.tags)) tags.push(...item.tags);
        else tags.push(item.tags);
      }

      const metadata: Record<string, string> = {
        title: item.title || '',
        type: item.type || '',
        category: Array.isArray(item.category) ? item.category.join(',') : (item.category || ''),
        tags: Array.isArray(item.tags) ? item.tags.join(',') : (item.tags || ''),
        author: item.author || '',
        difficulty: item.difficulty || '',
        source: item.path || '',
        chunk_index: String(i),
        total_chunks: String(chunks.length),
      };

      if (i === 0 && item.pilares_json) {
        metadata.pilares_summary = item.pilares_json;
      }

      ragChunks.push({
        id: `${item.id || path.basename(item.path, '.md')}__chunk${i}`,
        text: chunks[i],
        source: item.path || '',
        sourceType: 'document',
        title: item.title || path.basename(item.path, '.md'),
        tags,
        metadata,
      });
    }

    console.log(`✅ Indexado: ${item.title || item.id} (${chunks.length} chunks)`);
  }

  console.log(`\n📊 Enviando ${ragChunks.length} chunks a indexChunks...\n`);
  const indexed = await indexChunks(ragChunks);

  console.log(`🎉 Indexación de Library completada!`);
  console.log(`📊 Total de chunks indexados: ${indexed}`);

  return { chunks: ragChunks.length, indexed };
}

const isMain = process.argv[1]?.endsWith('library-indexer.ts');
if (isMain) {
  indexLibrary().catch(console.error);
}
