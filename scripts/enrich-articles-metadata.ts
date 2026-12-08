// scripts/enrich-articles-metadata.ts
// Enriquece los frontmatter de library/content/articles/*.md 
// con author y difficulty extraídos de src/data/biblioteca/index.ts

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

async function main() {
  console.log('📝 Enriqueciendo metadata de artículos...\n');

  // 1. Leer datos legacy de BIBLIOTECA
  const bibliotecaPath = path.resolve(ROOT, 'src/data/biblioteca/index.ts');
  const bibliotecaFileUrl = 'file:///' + bibliotecaPath.replace(/\\/g, '/');
  const bibliotecaModule = await import(bibliotecaFileUrl);
  const BIBLIOTECA = bibliotecaModule.BIBLIOTECA || bibliotecaModule.default || [];

  console.log(`📚 ${BIBLIOTECA.length} documentos legacy encontrados\n`);

  let updated = 0;
  let skipped = 0;

  // 2. Para cada documento legacy, encontrar su .md correspondiente
  for (const doc of BIBLIOTECA) {
    const slug = slugify(doc.title);
    const mdPath = path.join(ROOT, 'library/content/articles', `${slug}.md`);

    if (!fs.existsSync(mdPath)) {
      console.log(`⚠️  No encontrado: ${slug}.md`);
      skipped++;
      continue;
    }

    // 3. Leer el contenido actual del .md
    const content = fs.readFileSync(mdPath, 'utf-8');
    const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);

    if (!frontmatterMatch) {
      console.log(`⚠️  Sin frontmatter: ${slug}.md`);
      skipped++;
      continue;
    }

    const frontmatterText = frontmatterMatch[1];
    const body = frontmatterMatch[2];

    // 4. Extraer author y difficulty del documento legacy
    const author = doc.author || doc.source || 'Equipo Agricultura Antigua';
    const difficulty = doc.difficulty || doc.level || doc.category || 'intermedio';

    // 5. Verificar si ya tiene todos los campos
    const hasAuthor = frontmatterText.includes('author:');
    const hasDifficulty = frontmatterText.includes('difficulty:');
    const hasDescription = frontmatterText.includes('description:') || !doc.description;
    const hasDate = frontmatterText.includes('date:') || !doc.date;
    if (hasAuthor && hasDifficulty && hasDescription && hasDate) {
      console.log(`✓ Ya completo: ${slug}.md`);
      skipped++;
      continue;
    }

    // 6. Construir nuevo frontmatter
    let newFrontmatter = frontmatterText;
    
    if (!frontmatterText.includes('author:')) {
      newFrontmatter += `\nauthor: "${author}"`;
    }
    if (!frontmatterText.includes('difficulty:')) {
      newFrontmatter += `\ndifficulty: "${difficulty}"`;
    }
    if (!frontmatterText.includes('description:') && doc.description) {
      const desc = doc.description.replace(/"/g, "'");
      newFrontmatter += `\ndescription: "${desc}"`;
    }
    if (!frontmatterText.includes('date:') && doc.date) {
      newFrontmatter += `\ndate: "${doc.date}"`;
    }

    // 7. Escribir el archivo actualizado
    const newContent = `---\n${newFrontmatter}\n---\n${body}`;
    fs.writeFileSync(mdPath, newContent, 'utf-8');
    
    console.log(`✅ Enriquecido: ${slug}.md (author: ${author}, difficulty: ${difficulty})`);
    updated++;
  }

  console.log(`\n📊 Resumen:`);
  console.log(`   Actualizados: ${updated}`);
  console.log(`   Omitidos: ${skipped}`);
  console.log(`   Total: ${BIBLIOTECA.length}`);

  // 8. Actualizar el índice de metadatos
  console.log('\n🗂️  Actualizando library/metadata/index.json...');
  const indexPath = path.join(ROOT, 'library/metadata/index.json');
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf-8'));

  for (const item of index.items) {
    if (item.type === 'document' && item.path?.startsWith('library/content/articles/')) {
      const slug = path.basename(item.path, '.md');
      const mdPath = path.join(ROOT, item.path);
      
      if (fs.existsSync(mdPath)) {
        const content = fs.readFileSync(mdPath, 'utf-8');
        const authorMatch = content.match(/^author:\s*"([^"]+)"/m);
        const difficultyMatch = content.match(/^difficulty:\s*"([^"]+)"/m);
        
        if (authorMatch) item.author = authorMatch[1];
        if (difficultyMatch) item.difficulty = difficultyMatch[1];
        const descMatch = content.match(/^description:\s*"([^"]+)"/m);
        if (descMatch) item.description = descMatch[1];
        const dateMatch = content.match(/^date:\s*"([^"]+)"/m);
        if (dateMatch) item.date = dateMatch[1];
      }
    }
  }

  index.generated_at = new Date().toISOString();
  fs.writeFileSync(indexPath, JSON.stringify(index, null, 2), 'utf-8');
  console.log('✅ Índice actualizado\n');

  console.log('🎉 Enriquecimiento completado!');
  console.log('📌 Ahora el quality gate de BibliotecaSection debería pasar automáticamente.');
}

main().catch(error => {
  console.error('❌ Error:', error);
  process.exit(1);
});
