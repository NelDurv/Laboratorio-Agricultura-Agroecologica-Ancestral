import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(import.meta.dirname, '..');
const knPath = path.join(ROOT, 'library/metadata/knowledge-nodes.json');

const nodes: any[] = JSON.parse(fs.readFileSync(knPath, 'utf-8'));

const tagIndex = new Map<string, number[]>();

for (let i = 0; i < nodes.length; i++) {
  const tags = nodes[i].tags || [];
  for (const tag of tags) {
    const normalized = tag.toLowerCase().trim();
    if (!tagIndex.has(normalized)) tagIndex.set(normalized, []);
    tagIndex.get(normalized)!.push(i);
  }
}

let totalRelations = 0;

for (let i = 0; i < nodes.length; i++) {
  const node = nodes[i];
  const nodeTags = new Set<string>((node.tags || []).map((t: string) => t.toLowerCase().trim()));
  const seen = new Set<number>();
  const candidates: { idx: number; tagOverlap: number; conceptMatch: boolean }[] = [];

  for (const tag of nodeTags) {
    const indices = tagIndex.get(tag);
    if (!indices || indices.length === 0) continue;
    for (const j of indices) {
      if (i === j || seen.has(j)) continue;
      seen.add(j);
      const other = nodes[j];

      const otherTags = new Set((other.tags || []).map((t: string) => t.toLowerCase().trim()));
      let tagOverlap = 0;
      for (const t of nodeTags) {
        if (otherTags.has(t)) tagOverlap++;
      }

      let conceptMatch = false;
      if (node.key_concepts) {
        for (const kc of node.key_concepts) {
          if ((other.title || '').toLowerCase().includes((kc.term || '').toLowerCase())) {
            conceptMatch = true;
            break;
          }
        }
      }
      if (!conceptMatch && other.key_concepts) {
        for (const kc of other.key_concepts) {
          if ((node.title || '').toLowerCase().includes((kc.term || '').toLowerCase())) {
            conceptMatch = true;
            break;
          }
        }
      }

      if (tagOverlap >= 1 || conceptMatch) {
        candidates.push({ idx: j, tagOverlap, conceptMatch });
      }
    }
  }

  node.relations = candidates
    .map(c => ({
      id: nodes[c.idx].id,
      type: nodes[c.idx].type,
      title: nodes[c.idx].title,
      strength: c.tagOverlap + (c.conceptMatch ? 3 : 0),
    }))
    .sort((a: any, b: any) => b.strength - a.strength)
    .slice(0, 5);

  totalRelations += node.relations.length;

  if (i % 500 === 0) {
    console.log(`[${i}/${nodes.length}] Procesados — ${totalRelations} relaciones generadas hasta ahora`);
  }
}

fs.writeFileSync(knPath, JSON.stringify(nodes, null, 2), 'utf-8');
console.log(`\n✅ ${totalRelations} relaciones generadas para ${nodes.length} nodos`);
console.log(`   Guardado en library/metadata/knowledge-nodes.json`);
