import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(import.meta.dirname, '..');

function loadJSON(relPath: string) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf-8'));
}

const glosario = loadJSON('library/metadata/glosario-enriquecido-completo.json');
const comunidad = loadJSON('library/metadata/comunidad-qa.json');

function extractTags(g: any): string[] {
  const tags: string[] = [];
  if (g.key_concepts && Array.isArray(g.key_concepts)) {
    for (const kc of g.key_concepts) {
      tags.push(kc.term.toLowerCase().replace(/[^a-z0-9áéíóúñü\s]/g, '').trim());
      if (kc.id) tags.push(kc.id.toLowerCase());
    }
  }
  if (g.difficulty) tags.push(g.difficulty);
  if (g.route?.name) tags.push(g.route.name.toLowerCase().replace(/[^a-z0-9áéíóúñü\s]/g, '').trim());
  return [...new Set(tags.filter(Boolean))];
}

function extractSummary(g: any): string {
  if (g.simple_definition) return g.simple_definition;
  const td = g.technical_definition || g.definition || '';
  const sentences = td.match(/[^.!?\n]+[.!?]/g);
  if (sentences && sentences.length > 0) {
    const sum = sentences.slice(0, 2).join(' ');
    return sum.length > 300 ? sum.slice(0, 300) + '...' : sum;
  }
  return td.slice(0, 200);
}

function qaSummary(q: any): string {
  const clean = q.content.replace(/\*\*/g, '').trim();
  const sentences = clean.match(/[^.!?\n]+[.!?]/g);
  if (sentences && sentences.length > 0) {
    const sum = sentences.slice(0, 2).join(' ');
    return sum.length > 300 ? sum.slice(0, 300) + '...' : sum;
  }
  return clean.slice(0, 200);
}

const glosarioNodes = glosario.map((g: any) => ({
  id: g.id || `glosario:${g.title?.toLowerCase().replace(/\s+/g, '-')}`,
  type: 'glosario' as const,
  title: g.title || '',
  summary: extractSummary(g),
  content: g.technical_definition || g.definition || '',
  tags: extractTags(g),
  difficulty: g.difficulty || 'intermedio',
  route: g.route ? { number: g.route.number, name: g.route.name, module: g.route.module, moduleName: g.route.moduleName } : undefined,
  key_concepts: g.key_concepts || [],
  sourceType: 'glosario' as const,
}));

const comunidadNodes = comunidad.map((q: any) => ({
  id: q.id || `comunidad:${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  type: 'comunidad' as const,
  title: q.title?.replace(/\*\*/g, '').trim() || '',
  summary: qaSummary(q),
  content: q.content?.replace(/\*\*/g, '').trim() || '',
  tags: Array.isArray(q.tags) ? q.tags.map((t: string) => t.toLowerCase().replace(/[^a-z0-9áéíóúñü\s-]/g, '').trim()).filter(Boolean) : [],
  category: q.category || 'General',
  difficulty: 'práctico',
  sourceType: 'comunidad' as const,
}));

const unifiedNodes = [...glosarioNodes, ...comunidadNodes];

const outPath = path.join(ROOT, 'library/metadata/knowledge-nodes.json');
fs.writeFileSync(outPath, JSON.stringify(unifiedNodes, null, 2), 'utf-8');
console.log(`✅ ${unifiedNodes.length} nodos unificados guardados en library/metadata/knowledge-nodes.json`);
console.log(`   Glosario: ${glosarioNodes.length}`);
console.log(`   Comunidad: ${comunidadNodes.length}`);
