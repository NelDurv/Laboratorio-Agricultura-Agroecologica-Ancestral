import fs from 'fs';
import { chunkAllContent } from '../server/rag/chunker';
import { buildStoredMetadata } from '../server/rag/stored-metadata';

/**
 * Compara los fragmentos que genera el chunker con los vectores persistidos.
 * Detecta entradas obsoletas, fragmentos ausentes, textos cambiados y metadatos
 * desfasados sin reindexar. Es la comprobación que faltaba: `/api/rag/status`
 * puede responder con un contador sano aunque el índice esté desfasado.
 */

const FILE = process.env.RAG_VECTORS_FILE || 'rag_data/vectors.json';

function main() {
  if (!fs.existsSync(FILE)) {
    console.error(`[rag:verify] no existe ${FILE}`);
    process.exit(1);
  }

  const chunks = chunkAllContent();
  const vectors = JSON.parse(fs.readFileSync(FILE, 'utf-8')) as Array<{
    id: string;
    text: string;
    metadata?: Record<string, string>;
  }>;

  const chunkById = new Map(chunks.map((c) => [c.id, c]));
  const vectorById = new Map(vectors.map((v) => [v.id, v]));

  const missing = chunks.filter((c) => !vectorById.has(c.id));
  const extra = vectors.filter((v) => !chunkById.has(v.id));
  const changed = chunks.filter((c) => {
    const v = vectorById.get(c.id);
    return v !== undefined && v.text !== c.text;
  });
  // F6.5: el índice también tiene que llevar los metadatos que hoy genera el
  // chunker (p. ej. `updated_at`), no solo el texto.
  const staleMeta = chunks.filter((c) => {
    const v = vectorById.get(c.id);
    return v !== undefined && JSON.stringify(v.metadata) !== JSON.stringify(buildStoredMetadata(c));
  });

  const ok =
    chunks.length === vectors.length &&
    missing.length === 0 &&
    extra.length === 0 &&
    changed.length === 0 &&
    staleMeta.length === 0;

  console.log(`[rag:verify] chunks canonicos: ${chunks.length}`);
  console.log(`[rag:verify] vectores en ${FILE}: ${vectors.length}`);
  console.log(`[rag:verify] faltantes: ${missing.length}`);
  console.log(`[rag:verify] obsoletos: ${extra.length}`);
  console.log(`[rag:verify] textos cambiados: ${changed.length}`);
  console.log(`[rag:verify] metadatos desfasados: ${staleMeta.length}`);

  if (!ok) {
    for (const c of missing.slice(0, 5)) console.log(`  falta: ${c.id}`);
    for (const v of extra.slice(0, 5)) console.log(`  sobra: ${v.id}`);
    for (const c of changed.slice(0, 5)) console.log(`  cambio: ${c.id}`);
    for (const c of staleMeta.slice(0, 5)) console.log(`  metadatos: ${c.id}`);
    console.error('[rag:verify] indice desfasado: reindexa o reconcilia');
    process.exit(1);
  }

  console.log('[rag:verify] indice consistente');
}

main();
