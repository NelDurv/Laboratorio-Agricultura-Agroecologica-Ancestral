/**
 * F5.4 — Regenera `library/metadata/index.json` desde el frontmatter de los
 * `.md` y los datasets canónicos.
 *
 * Uso:
 *   npm run catalog:sync             # escribe si hay cambios
 *   npm run catalog:sync -- --check  # falla si el índice está desfasado
 *   npm run catalog:sync -- --dry-run
 *
 * El índice no se edita a mano. `fullText`, `contentHash`, `updated_at` y
 * `version` son metadatos del catálogo: los dos primeros se derivan; los dos
 * últimos se declaran en el frontmatter del `.md`.
 */
import fs from 'fs';
import path from 'path';
import { buildCatalog, indexPath, type CatalogItem } from './lib/catalog';

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const check = args.has('--check');

function itemLabel(item: CatalogItem): string {
  return item.id || item.path;
}

function compareItems(existing: CatalogItem[], next: CatalogItem[]) {
  const oldById = new Map(existing.map((item) => [itemLabel(item), item]));
  const newById = new Map(next.map((item) => [itemLabel(item), item]));

  const added = next.filter((item) => !oldById.has(itemLabel(item))).map(itemLabel);
  const removed = existing.filter((item) => !newById.has(itemLabel(item))).map(itemLabel);
  const changed: Array<{ id: string; fields: string[] }> = [];

  for (const item of next) {
    const old = oldById.get(itemLabel(item));
    if (!old) continue;
    const fields = new Set([...Object.keys(old), ...Object.keys(item)]);
    const diff = [...fields].filter(
      (field) => JSON.stringify((old as any)[field]) !== JSON.stringify((item as any)[field]),
    );
    if (diff.length > 0) changed.push({ id: itemLabel(item), fields: diff });
  }

  return { added, removed, changed };
}

function printDiff(diff: ReturnType<typeof compareItems>) {
  if (diff.added.length > 0) console.log(`  añadidos (${diff.added.length}): ${diff.added.slice(0, 15).join(', ')}`);
  if (diff.removed.length > 0) console.log(`  retirados (${diff.removed.length}): ${diff.removed.slice(0, 15).join(', ')}`);
  if (diff.changed.length > 0) {
    console.log(`  modificados (${diff.changed.length}):`);
    for (const change of diff.changed.slice(0, 15)) {
      console.log(`    - ${change.id}: ${change.fields.join(', ')}`);
    }
  }
}

function main() {
  const built = buildCatalog();
  const { stats, issues } = built;

  console.log('[catalog:sync] Construido desde frontmatter + datasets');
  console.log(
    `[catalog:sync] ${stats.total} ítems | ${Object.entries(stats.byType)
      .map(([type, count]) => `${type}=${count}`)
      .join(' ')}`,
  );

  if (issues.length > 0) {
    console.error(`[catalog:sync] ${issues.length} problemas de contrato:`);
    for (const issue of issues) console.error(`  - ${issue}`);
    process.exitCode = 1;
  }

  if (stats.duplicateHashes.length > 0) {
    console.log(`[catalog:sync] aviso: ${stats.duplicateHashes.length} hashes de contenido repetidos`);
    for (const duplicate of stats.duplicateHashes.slice(0, 10)) {
      console.log(`  - ${duplicate.hash.slice(0, 12)}…: ${duplicate.ids.join(', ')}`);
    }
  }

  const target = indexPath();
  const existing = fs.existsSync(target) ? JSON.parse(fs.readFileSync(target, 'utf8')) : null;
  const existingItems: CatalogItem[] = existing?.items ?? [];
  const sameMeta =
    existing?.version === built.version &&
    JSON.stringify(existing?.canonical ?? {}) === JSON.stringify(built.canonical);
  const sameItems = JSON.stringify(existingItems) === JSON.stringify(built.items);
  const inSync = Boolean(existing) && sameMeta && sameItems;

  if (inSync) {
    console.log('[catalog:sync] índice al día (sin cambios)');
    if (check) return;
    return;
  }

  console.log('[catalog:sync] cambios detectados:');
  printDiff(compareItems(existingItems, built.items));

  if (check) {
    console.error('[catalog:sync] el índice está desfasado; ejecuta `npm run catalog:sync`');
    process.exitCode = 1;
    return;
  }

  if (dryRun) {
    console.log('[catalog:sync] dry-run: no se escribió nada');
    return;
  }

  const output = {
    generated_at: new Date().toISOString(),
    version: built.version,
    canonical: built.canonical,
    items: built.items,
  };
  fs.writeFileSync(target, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  console.log(`[catalog:sync] escrito ${path.relative(process.cwd(), target)} (${built.items.length} ítems)`);
}

main();
