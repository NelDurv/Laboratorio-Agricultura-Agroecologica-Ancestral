import fs from 'fs';
import path from 'path';

/**
 * F3 — Deduplica la Comunidad Q&A sin perder respuestas.
 *
 * - Colapsa los grupos con el mismo título normalizado y la misma respuesta.
 * - En los grupos con respuestas distintas, conserva la primera fila como
 *   canónica y enlaza el resto en `variants: [{ id, answer, category, tags }]`.
 * - Migra `knowledge-nodes.json` en el mismo paso: retira los nodos duplicados,
 *   une etiquetas y relaciones en el nodo canónico, reasigna las relaciones que
 *   apuntaban a un nodo retirado y compone el texto indexable con las variantes.
 * - Genera el informe editorial de divergencias.
 *
 * El nodo canónico guarda en `content` el texto que indexa el RAG (respuesta
 * canónica + variantes), mientras que `comunidad-qa.json` conserva en `content`
 * solo la respuesta canónica y expone las demás en `variants`. Así la tarjeta
 * de la UI no muestra cuatro respuestas seguidas y Terra no pierde matices.
 *
 * Uso:
 *   npm run community:dedupe -- --dry-run   # informa sin escribir
 *   npm run community:dedupe                # aplica JSON, nodos e informe
 *   npm run community:dedupe -- --no-nodes  # solo comunidad-qa.json + informe
 */

const ROOT = path.resolve(import.meta.dirname, '..');
const QA_FILE = path.join(ROOT, 'library/metadata/comunidad-qa.json');
const NODES_FILE = path.join(ROOT, 'library/metadata/knowledge-nodes.json');
const REPORT_FILE = path.join(ROOT, 'docs/knowledge-architecture/comunidad-divergencias.md');

const args = process.argv.slice(2);
const DRY_RUN = args.includes('--dry-run');
const SKIP_NODES = args.includes('--no-nodes');

interface Variant {
  id: string;
  answer: string;
  category?: string;
  tags?: string[];
}

interface QaRow {
  id: string;
  title: string;
  category: string;
  tags?: string[];
  content: string;
  source?: string;
  created_at?: string;
  canonical_id?: string;
  variants?: Variant[];
  [key: string]: unknown;
}

interface Relation {
  id: string;
  type?: string;
  title?: string;
  strength?: number;
  [key: string]: unknown;
}

interface KnowledgeNode {
  id: string;
  type: string;
  title: string;
  content?: string;
  tags?: string[];
  variants?: Variant[];
  relations?: Relation[];
  [key: string]: unknown;
}

interface GroupPlan {
  canonical: QaRow;
  variants: Variant[];
  tags: string[];
  memberIds: string[];
}

interface Plan {
  rows: QaRow[];
  plans: GroupPlan[];
  idToCanonical: Map<string, string>;
  removedIds: Set<string>;
  removedRows: number;
  variantsEmbedded: number;
  groupsWithVariants: number;
  pureDuplicates: number;
}

function normalize(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanMarkdown(value: unknown): string {
  return String(value ?? '').replace(/\*\*/g, '').trim();
}

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(file, 'utf-8')) as T;
}

function writeJsonAtomic(file: string, value: unknown): void {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf-8');
  fs.renameSync(tmp, file);
}

function buildPlan(rows: QaRow[]): Plan {
  const groups = new Map<string, QaRow[]>();
  const seenIds = new Set<string>();

  for (const row of rows) {
    if (!row || typeof row.id !== 'string' || !row.id.trim()) {
      throw new Error('Hay una fila sin id en comunidad-qa.json');
    }
    if (seenIds.has(row.id)) throw new Error(`id repetido en comunidad-qa.json: ${row.id}`);
    seenIds.add(row.id);
    if (!String(row.title ?? '').trim()) throw new Error(`La fila ${row.id} no tiene título`);

    const key = normalize(row.title);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }

  const plans: GroupPlan[] = [];
  const idToCanonical = new Map<string, string>();
  const removedIds = new Set<string>();
  let variantsEmbedded = 0;
  let groupsWithVariants = 0;

  for (const group of groups.values()) {
    const canonical = group[0];
    const canonicalAnswer = normalize(canonical.content);

    // Un representante por respuesta distinta, en el orden del archivo.
    const answerRepresentative = new Map<string, QaRow>();
    for (const row of group) {
      const answer = normalize(row.content);
      if (!answerRepresentative.has(answer)) answerRepresentative.set(answer, row);
    }

    const tags = new Set<string>();
    for (const row of group) {
      for (const tag of row.tags ?? []) {
        if (String(tag).trim()) tags.add(tag);
      }
    }

    const variants: Variant[] = [];
    for (const [answerKey, representative] of answerRepresentative) {
      if (answerKey === canonicalAnswer) continue;
      variants.push({
        id: representative.id,
        answer: representative.content,
        category: representative.category,
        tags: representative.tags ?? [],
      });
    }

    for (const row of group) {
      idToCanonical.set(row.id, canonical.id);
      if (row !== canonical) removedIds.add(row.id);
    }

    if (variants.length > 0) {
      canonical.canonical_id = canonical.id;
      canonical.variants = variants;
      variantsEmbedded += variants.length;
      groupsWithVariants++;
    } else {
      delete canonical.canonical_id;
      delete canonical.variants;
    }

    canonical.tags = [...tags];

    plans.push({
      canonical,
      variants,
      tags: [...tags],
      memberIds: group.map(row => row.id),
    });
  }

  return {
    rows,
    plans,
    idToCanonical,
    removedIds,
    removedRows: removedIds.size,
    variantsEmbedded,
    groupsWithVariants,
    pureDuplicates: removedIds.size - variantsEmbedded,
  };
}

function migrateNodes(nodes: KnowledgeNode[], plan: Plan) {
  const nodeById = new Map(nodes.map(node => [node.id, node]));
  const missingCanonical = plan.plans.filter(p => !nodeById.has(p.canonical.id)).length;
  if (missingCanonical > 0) {
    throw new Error(`${missingCanonical} filas canónicas no tienen nodo en knowledge-nodes.json`);
  }

  const planByCanonical = new Map(plan.plans.map(p => [p.canonical.id, p]));

  let remappedRelations = 0;
  let mergedFromRemoved = 0;
  let droppedSelfRelations = 0;
  let collapsedDuplicates = 0;

  const resolveTarget = (targetId: string): string | null => {
    if (!nodeById.has(targetId)) return null;
    const canonicalId = plan.idToCanonical.get(targetId);
    return canonicalId ?? targetId;
  };

  for (const node of nodes) {
    if (plan.removedIds.has(node.id)) continue;

    const groupPlan = planByCanonical.get(node.id);
    const memberNodes = groupPlan
      ? groupPlan.memberIds.map(id => nodeById.get(id)).filter((n): n is KnowledgeNode => Boolean(n))
      : [node];

    // Une etiquetas: el nodo puede tener etiquetas enriquecidas que la fila
    // de comunidad-qa.json no conserva.
    if (memberNodes.length > 1) {
      const mergedTags = new Set<string>();
      for (const member of memberNodes) {
        for (const tag of member.tags ?? []) {
          if (String(tag).trim()) mergedTags.add(tag);
        }
      }
      node.tags = [...mergedTags];
    }

    // Las variantes quedan también en el nodo para que el chunker pueda
    // indexarlas y el artefacto sea autoexplicativo.
    if (groupPlan && groupPlan.variants.length > 0) {
      node.variants = groupPlan.variants;
      const answers = groupPlan.variants.map(variant => cleanMarkdown(variant.answer));
      const current = cleanMarkdown(node.content);
      const parts = [current, ...answers].filter((part, index, all) => {
        if (!part) return false;
        return all.findIndex(other => normalize(other) === normalize(part)) === index;
      });
      node.content = parts.join('\n\n');
    } else {
      delete node.variants;
    }

    if (!Array.isArray(node.relations) && memberNodes.every(member => !member.relations)) continue;

    const byKey = new Map<string, Relation>();
    for (const member of memberNodes) {
      if (member !== node) mergedFromRemoved += member.relations?.length ?? 0;
      for (const rel of member.relations ?? []) {
        if (!rel || typeof rel.id !== 'string' || rel.id.trim() === '') continue;

        const targetId = resolveTarget(rel.id);
        if (!targetId) continue;

        if (targetId === node.id) {
          // Incluye las relaciones de un nodo retirado que apuntaban al
          // canónico: tras absorberlas serían una auto-relación.
          droppedSelfRelations++;
          continue;
        }

        if (targetId !== rel.id) remappedRelations++;

        const key = `${targetId}|${rel.type ?? ''}`;
        const next: Relation = {
          ...rel,
          id: targetId,
          title: nodeById.get(targetId)?.title ?? rel.title,
        };
        const previous = byKey.get(key);
        if (!previous) {
          byKey.set(key, next);
          continue;
        }
        collapsedDuplicates++;
        const nextStrength = typeof next.strength === 'number' ? next.strength : -1;
        const previousStrength = typeof previous.strength === 'number' ? previous.strength : -1;
        if (nextStrength > previousStrength) byKey.set(key, next);
      }
    }

    node.relations = [...byKey.values()];
  }

  const kept = nodes.filter(node => !plan.removedIds.has(node.id));
  return {
    kept,
    remappedRelations,
    mergedFromRemoved,
    droppedSelfRelations,
    collapsedDuplicates,
    missingCanonical,
  };
}

function renderReport(plan: Plan): string {
  const withVariants = plan.plans.filter(p => p.variants.length > 0);
  const exactGroups = plan.plans.filter(p => p.variants.length === 0 && p.memberIds.length > 1);

  const byCategory = new Map<string, GroupPlan[]>();
  for (const groupPlan of withVariants) {
    const category = groupPlan.canonical.category || 'General';
    if (!byCategory.has(category)) byCategory.set(category, []);
    byCategory.get(category)!.push(groupPlan);
  }

  const lines: string[] = [];
  lines.push('# Comunidad Q&A — divergencias editoriales');
  lines.push('');
  lines.push('> Generado por `npm run community:dedupe`. No editar a mano: se regenera.');
  lines.push('');
  lines.push(`- Títulos canónicos: **${plan.plans.length}**`);
  lines.push(`- Grupos con más de una respuesta: **${plan.groupsWithVariants}**`);
  lines.push(`- Variantes enlazadas: **${plan.variantsEmbedded}**`);
  lines.push(`- Duplicados exactos retirados: **${plan.pureDuplicates}**`);
  lines.push('');
  lines.push('Cada grupo conserva la primera respuesta del archivo como canónica. Las');
  lines.push('demás respuestas distintas quedan en `variants` con su id y metadatos.');
  lines.push('La decisión de promover otra variante es editorial: cambiar el orden en');
  lines.push('`comunidad-qa.json` y volver a ejecutar el comando.');
  lines.push('');

  lines.push('## Distribución por categoría');
  lines.push('');
  lines.push('| Categoría | Grupos | Variantes |');
  lines.push('|---|---:|---:|');
  for (const [category, groups] of [...byCategory.entries()].sort((a, b) => a[0].localeCompare(b[0], 'es'))) {
    const variants = groups.reduce((acc, group) => acc + group.variants.length, 0);
    lines.push(`| ${category} | ${groups.length} | ${variants} |`);
  }
  lines.push('');

  for (const [category, groups] of [...byCategory.entries()].sort((a, b) => a[0].localeCompare(b[0], 'es'))) {
    lines.push(`## ${category}`);
    lines.push('');
    for (const group of groups.sort((a, b) => a.canonical.title.localeCompare(b.canonical.title, 'es'))) {
      const canonical = group.canonical;
      lines.push(`### ${cleanMarkdown(canonical.title)}`);
      lines.push('');
      lines.push(
        `**Canónica:** \`${canonical.id}\` · ${canonical.category} · ${cleanMarkdown(canonical.content).length} caracteres`,
      );
      lines.push('');
      lines.push(`> ${cleanMarkdown(canonical.content)}`);
      lines.push('');
      lines.push('**Variantes:**');
      lines.push('');
      group.variants.forEach((variant, index) => {
        const answer = cleanMarkdown(variant.answer);
        lines.push(
          `${index + 1}. \`${variant.id}\` · ${variant.category ?? canonical.category} · ${answer.length} caracteres`,
        );
        lines.push('');
        lines.push(`   > ${answer}`);
        lines.push('');
      });
    }
  }

  lines.push('## Duplicados exactos colapsados');
  lines.push('');
  lines.push('Mismo título normalizado y misma respuesta: solo cambia el id.');
  lines.push('');
  lines.push('| Canónico | Retirados |');
  lines.push('|---|---|');
  for (const group of exactGroups.sort((a, b) => a.canonical.title.localeCompare(b.canonical.title, 'es'))) {
    const removed = group.memberIds.filter(id => id !== group.canonical.id).map(id => `\`${id}\``).join(', ');
    lines.push(`| \`${group.canonical.id}\` | ${removed} |`);
  }
  lines.push('');

  return lines.join('\n');
}

function main() {
  const rows = readJson<QaRow[]>(QA_FILE);
  console.log(`[community:dedupe] filas: ${rows.length}`);

  const plan = buildPlan(rows);
  console.log(`[community:dedupe] títulos canónicos: ${plan.plans.length}`);
  console.log(`[community:dedupe] grupos con variantes: ${plan.groupsWithVariants}`);
  console.log(`[community:dedupe] variantes enlazadas: ${plan.variantsEmbedded}`);
  console.log(`[community:dedupe] duplicados exactos: ${plan.pureDuplicates}`);
  console.log(`[community:dedupe] filas a retirar: ${plan.removedRows}`);

  if (plan.removedRows === 0) {
    console.log('[community:dedupe] ya está deduplicado; nada que cambiar');
    return;
  }

  const nodes = readJson<KnowledgeNode[]>(NODES_FILE);
  const relationsBefore = nodes.reduce((acc, node) => acc + (node.relations?.length ?? 0), 0);
  const migration = SKIP_NODES
    ? {
        kept: nodes,
        remappedRelations: 0,
        mergedFromRemoved: 0,
        droppedSelfRelations: 0,
        collapsedDuplicates: 0,
        missingCanonical: 0,
      }
    : migrateNodes(nodes, plan);

  const relationsAfter = migration.kept.reduce((acc, node) => acc + (node.relations?.length ?? 0), 0);
  console.log(`[community:dedupe] nodos: ${nodes.length} -> ${migration.kept.length} (${nodes.length - migration.kept.length} retirados)`);
  console.log(`[community:dedupe] relaciones: ${relationsBefore} -> ${relationsAfter}`);
  console.log(`[community:dedupe] relaciones absorbidas de nodos retirados: ${migration.mergedFromRemoved}`);
  console.log(`[community:dedupe] relaciones reasignadas a canónicos: ${migration.remappedRelations}`);
  console.log(`[community:dedupe] duplicadas colapsadas al absorber: ${migration.collapsedDuplicates}`);
  console.log(`[community:dedupe] auto-relaciones evitadas: ${migration.droppedSelfRelations}`);

  if (DRY_RUN) {
    console.log('[community:dedupe] --dry-run: no se escribió nada');
    return;
  }

  writeJsonAtomic(QA_FILE, plan.plans.map(p => p.canonical));
  if (!SKIP_NODES) {
    writeJsonAtomic(NODES_FILE, migration.kept);
  }
  fs.writeFileSync(REPORT_FILE, renderReport(plan), 'utf-8');

  console.log(`[community:dedupe] guardado: ${path.relative(ROOT, QA_FILE)}`);
  if (!SKIP_NODES) console.log(`[community:dedupe] guardado: ${path.relative(ROOT, NODES_FILE)}`);
  console.log(`[community:dedupe] informe: ${path.relative(ROOT, REPORT_FILE)}`);
}

try {
  main();
} catch (error) {
  console.error('[community:dedupe] Error:', error instanceof Error ? error.message : error);
  process.exit(1);
}
