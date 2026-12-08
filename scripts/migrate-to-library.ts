// scripts/migrate-to-library.ts
// Script de migración: src/data/ → library/
// Convierte datos TypeScript a Markdown con frontmatter YAML

import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// Utilidades
function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function toYamlFrontmatter(metadata: Record<string, any>): string {
  const lines = ['---'];
  for (const [key, value] of Object.entries(metadata)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      lines.push(`${key}:`);
      value.forEach(item => lines.push(`  - ${JSON.stringify(item)}`));
    } else if (typeof value === 'object') {
      lines.push(`${key}: ${JSON.stringify(value)}`);
    } else {
      lines.push(`${key}: ${JSON.stringify(String(value))}`);
    }
  }
  lines.push('---');
  return lines.join('\n');
}

function writeMarkdown(filePath: string, metadata: Record<string, any>, content: string) {
  ensureDir(path.dirname(filePath));
  const frontmatter = toYamlFrontmatter(metadata);
  const fullContent = `${frontmatter}\n\n${content}\n`;
  fs.writeFileSync(filePath, fullContent, 'utf-8');
  console.log(`✅ ${path.relative(ROOT, filePath)}`);
}

// ============ MIGRACIÓN DE CURSOS (courses/index.ts) ============
async function migrateCourses() {
  console.log('\n📚 Migrando cursos (courses/index.ts)...');
  try {
    const modulePath = path.resolve(ROOT, 'src/data/courses/index.ts');
    const mod = await import(pathToFileURL(modulePath).href);
    const courses = mod.COURSES || mod.default || [];
    
    for (const course of courses) {
      const slug = slugify(course.title);
      const filePath = path.join(ROOT, 'library/content/courses', `${slug}.md`);
      
      const metadata = {
        id: course.id,
        type: 'course',
        title: course.title,
        description: course.description,
        level: course.level || 'intermedio',
        category: ['curso'],
        tags: ['agricultura', 'orgánica', course.level || 'intermedio'],
        modules_count: course.modules?.length || 0,
        source: 'src/data/courses/index.ts',
        created_at: new Date().toISOString().split('T')[0],
      };
      
      let content = `# ${course.title}\n\n`;
      if (course.extendedDescription) {
        content += `${course.extendedDescription}\n\n`;
      }
      if (course.description) {
        content += `**Descripción:** ${course.description}\n\n`;
      }
      content += `**Nivel:** ${course.level || 'intermedio'}\n\n`;
      
      if (course.modules && course.modules.length > 0) {
        content += `## Módulos\n\n`;
        for (const mod of course.modules) {
          content += `### ${mod.title || 'Módulo'}\n\n`;
          if (mod.lecture) content += `${mod.lecture}\n\n`;
          if (mod.quiz) {
            content += `#### Quiz\n\n`;
            content += `\`\`\`json\n${JSON.stringify(mod.quiz, null, 2)}\n\`\`\`\n\n`;
          }
          if (mod.practical) {
            content += `#### Práctica\n\n`;
            content += `\`\`\`json\n${JSON.stringify(mod.practical, null, 2)}\n\`\`\`\n\n`;
          }
        }
      }
      
      writeMarkdown(filePath, metadata, content);
    }
    
    console.log(`✅ ${courses.length} cursos migrados`);
  } catch (error) {
    console.error('❌ Error migrando cursos:', error.message);
  }
}

// ============ MIGRACIÓN DE CURSOS 32 (courses32.ts) ============
async function migrateCourses32() {
  console.log('\n📚 Migrando cursos avanzados (courses32.ts)...');
  try {
    const modulePath = path.resolve(ROOT, 'src/data/courses32.ts');
    const mod = await import(pathToFileURL(modulePath).href);
    const courses = mod.COURSES32 || mod.default || [];
    
    for (const course of courses) {
      const slug = slugify(course.title);
      const filePath = path.join(ROOT, 'library/content/courses', `${slug}-avanzado.md`);
      
      const metadata = {
        id: course.id,
        type: 'course-advanced',
        title: course.title,
        number: course.number,
        objective: course.objective,
        category: ['curso-avanzado'],
        tags: ['agricultura', 'avanzado'],
        questions_count: course.questions?.length || 0,
        practical_tests_count: course.practicalTests?.length || 0,
        source: 'src/data/courses32.ts',
        created_at: new Date().toISOString().split('T')[0],
      };
      
      let content = `# ${course.title}\n\n`;
      if (course.objective) {
        content += `## Objetivo\n\n${course.objective}\n\n`;
      }
      if (course.farmerNote) {
        content += `## Nota del Agricultor\n\n${course.farmerNote}\n\n`;
      }
      if (course.studyContent && course.studyContent.length > 0) {
        content += `## Contenido de Estudio\n\n`;
        for (const section of course.studyContent) {
          content += `### ${section.title || 'Sección'}\n\n`;
          if (section.content) content += `${section.content}\n\n`;
        }
      }
      if (course.questions && course.questions.length > 0) {
        content += `## Preguntas y Respuestas\n\n`;
        for (const qa of course.questions) {
          content += `**P:** ${qa.question}\n\n`;
          content += `**R:** ${qa.answer}\n\n`;
        }
      }
      if (course.practicalTests && course.practicalTests.length > 0) {
        content += `## Pruebas Prácticas\n\n`;
        for (const test of course.practicalTests) {
          content += `- ${test.title || test.description || JSON.stringify(test)}\n`;
        }
      }
      
      writeMarkdown(filePath, metadata, content);
    }
    
    console.log(`✅ ${courses.length} cursos avanzados migrados`);
  } catch (error) {
    console.error('❌ Error migrando cursos32:', error.message);
  }
}

// ============ MIGRACIÓN DE BIBLIOTECA ============
async function migrateBiblioteca() {
  console.log('\n📖 Migrando biblioteca...');
  try {
    const modulePath = path.resolve(ROOT, 'src/data/biblioteca/index.ts');
    const mod = await import(pathToFileURL(modulePath).href);
    const docs = mod.BIBLIOTECA || mod.default || [];
    
    for (const doc of docs) {
      const slug = slugify(doc.title);
      const filePath = path.join(ROOT, 'library/content/articles', `${slug}.md`);
      
      const metadata = {
        id: doc.id,
        type: 'document',
        title: doc.title,
        category: doc.category || 'general',
        tags: [doc.category || 'general'],
        downloads: doc.downloads || 0,
        related_courses: doc.relatedCourses || [],
        sources: doc.sources || [],
        source: 'src/data/biblioteca/index.ts',
        created_at: new Date().toISOString().split('T')[0],
      };
      
      let content = `# ${doc.title}\n\n`;
      if (doc.fullText) {
        content += `${doc.fullText}\n\n`;
      }
      if (doc.relatedCourses && doc.relatedCourses.length > 0) {
        content += `## Cursos Relacionados\n\n`;
        for (const course of doc.relatedCourses) {
          content += `- ${course}\n`;
        }
      }
      
      writeMarkdown(filePath, metadata, content);
    }
    
    console.log(`✅ ${docs.length} documentos migrados`);
  } catch (error) {
    console.error('❌ Error migrando biblioteca:', error.message);
  }
}

// ============ MIGRACIÓN DE HERRAMIENTAS (RECETAS) ============
async function migrateHerramientas() {
  console.log('\n🧪 Migrando herramientas y recetas...');
  try {
    const modulePath = path.resolve(ROOT, 'src/data/herramientas.ts');
    const mod = await import(pathToFileURL(modulePath).href);
    
    // Recetas
    const recetas = mod.RECETAS || [];
    for (const receta of recetas) {
      const recipeTitle = receta.title || receta.titulo;
      if (!recipeTitle) continue;
      const slug = slugify(recipeTitle);
      const filePath = path.join(ROOT, 'library/content/recipes', `${slug}.md`);
      
      const metadata = {
        id: receta.id,
        type: 'recipe',
        title: recipeTitle,
        category: ['receta', 'bioinsumo'],
        tags: ['receta', 'bioinsumo'],
        source: 'src/data/herramientas.ts',
        created_at: new Date().toISOString().split('T')[0],
      };
      
      let content = `# ${recipeTitle}\n\n`;
      if (receta.ingredients && receta.ingredients.length > 0) {
        content += `## Ingredientes\n\n`;
        for (const ing of receta.ingredients) {
          content += `- ${ing}\n`;
        }
        content += '\n';
      }
      if (receta.preparation && receta.preparation.length > 0) {
        content += `## Preparación\n\n`;
        for (let i = 0; i < receta.preparation.length; i++) {
          content += `${i + 1}. ${receta.preparation[i]}\n`;
        }
        content += '\n';
      }
      if (receta.benefits && receta.benefits.length > 0) {
        content += `## Beneficios\n\n`;
        for (const ben of receta.benefits) {
          content += `- ${ben}\n`;
        }
      }
      
      writeMarkdown(filePath, metadata, content);
    }
    console.log(`✅ ${recetas.length} recetas migradas`);
    
    // Instrumentos
    const instrumentos = mod.INSTRUMENTOS || mod.instrumentos || [];
    for (const inst of instrumentos) {
      const instTitle = inst.titulo || inst.nombre || inst.title || 'instrumento';
      const slug = slugify(instTitle);
      const filePath = path.join(ROOT, 'library/content/manuals', `instrumento-${slug}.md`);
      
      const metadata = {
        id: inst.id || slug,
        type: 'manual',
        title: instTitle,
        category: ['instrumento', 'medición'],
        tags: ['instrumento', 'medición'],
        source: 'src/data/herramientas.ts',
        created_at: new Date().toISOString().split('T')[0],
      };
      
      let content = `# ${instTitle}\n\n`;
      content += JSON.stringify(inst, null, 2);
      
      writeMarkdown(filePath, metadata, content);
    }
    console.log(`✅ ${instrumentos.length} instrumentos migrados`);
    
  } catch (error) {
    console.error('❌ Error migrando herramientas:', error.message);
  }
}

// ============ MIGRACIÓN DE GLOSARIO ============
async function migrateGlosario() {
  console.log('\n📖 Migrando glosario...');
  try {
    const glossaryDir = path.resolve(ROOT, 'src/data/glosario');
    const files = fs.readdirSync(glossaryDir).filter(f => f.endsWith('.ts'));
    
    let totalTerms = 0;
    
    for (const file of files) {
      const modulePath = path.join(glossaryDir, file);
      const mod = await import(pathToFileURL(modulePath).href);
      const terms = Object.values(mod).find(v => Array.isArray(v)) || [];
      
      const categoryName = file.replace('.ts', '');
      const slug = slugify(categoryName);
      const filePath = path.join(ROOT, 'library/content/glossary', `${slug}.md`);
      
      const metadata = {
        type: 'glossary',
        title: `Glosario: ${categoryName}`,
        category: ['glosario', categoryName],
        tags: ['glosario', categoryName],
        terms_count: terms.length,
        source: `src/data/glosario/${file}`,
        created_at: new Date().toISOString().split('T')[0],
      };
      
      let content = `# Glosario: ${categoryName}\n\n`;
      content += `**Total de términos:** ${terms.length}\n\n`;
      
      for (const term of terms) {
        const termText = term.termino || term.term || term.title || '';
        const defText = term.definicion || term.definition || term.description || '';
        content += `## ${termText}\n\n${defText}\n\n`;
      }
      
      writeMarkdown(filePath, metadata, content);
      totalTerms += terms.length;
    }
    
    console.log(`✅ ${totalTerms} términos migrados en ${files.length} archivos`);
  } catch (error) {
    console.error('❌ Error migrando glosario:', error.message);
  }
}

// ============ MIGRACIÓN DE INICIO ============
async function migrateInicio() {
  console.log('\n🏠 Migrando contenido de inicio...');
  try {
    const modulePath = path.resolve(ROOT, 'src/data/inicio.ts');
    const mod = await import(pathToFileURL(modulePath).href);
    
    const filePath = path.join(ROOT, 'library/content/manuals', 'contenido-inicio.md');
    
    const metadata = {
      id: 'inicio',
      type: 'manual',
      title: 'Contenido de Inicio',
      category: ['inicio', 'landing'],
      tags: ['inicio', 'hero', 'pilares'],
      source: 'src/data/inicio.ts',
      created_at: new Date().toISOString().split('T')[0],
    };
    
    let content = `# Contenido de Inicio\n\n`;
    
    if (mod.heroSlides) {
      content += `## Hero Slides\n\n`;
      content += `\`\`\`json\n${JSON.stringify(mod.heroSlides, null, 2)}\n\`\`\`\n\n`;
    }
    if (mod.numerosClave) {
      content += `## Números Clave\n\n`;
      content += `\`\`\`json\n${JSON.stringify(mod.numerosClave, null, 2)}\n\`\`\`\n\n`;
    }
    if (mod.pilares) {
      content += `## Pilares\n\n`;
      for (const pilar of mod.pilares) {
        content += `### ${pilar.title || pilar.nombre}\n\n${pilar.description || pilar.descripcion || ''}\n\n`;
      }
    }
    if (mod.mitos) {
      content += `## Mitos Desmentidos\n\n`;
      for (const mito of mod.mitos) {
        content += `### ${mito.title || mito.mito}\n\n`;
        content += `**Realidad:** ${mito.truth || mito.realidad || ''}\n\n`;
      }
    }
    
    writeMarkdown(filePath, metadata, content);
    console.log(`✅ Contenido de inicio migrado`);
  } catch (error) {
    console.error('❌ Error migrando inicio:', error.message);
  }
}

// ============ GENERAR ÍNDICE DE METADATOS ============
function generateMetadataIndex() {
  console.log('\n🗂️  Generando índice de metadatos...');
  
  const contentDir = path.join(ROOT, 'library/content');
  const index = {
    generated_at: new Date().toISOString(),
    version: '1.0.0',
    items: [],
  };
  
  function walkDir(dir) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);
      
      if (stat.isDirectory()) {
        walkDir(fullPath);
      } else if (file.endsWith('.md')) {
        const content = fs.readFileSync(fullPath, 'utf-8');
        const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---/);
        
        if (frontmatterMatch) {
          const metadata = {};
          const lines = frontmatterMatch[1].split('\n');
          let currentKey = null;
          let currentArray = null;
          
          for (const line of lines) {
            if (line.startsWith('  - ')) {
              if (currentKey && currentArray) {
                currentArray.push(line.substring(4).replace(/^"|"$/g, ''));
              }
            } else if (line.includes(':')) {
              if (currentKey && currentArray) {
                metadata[currentKey] = currentArray;
                currentArray = null;
              }
              const [key, ...valueParts] = line.split(':');
              const value = valueParts.join(':').trim();
              currentKey = key.trim();
              
              if (value === '') {
                currentArray = [];
              } else {
                metadata[currentKey] = value.replace(/^"|"$/g, '');
              }
            }
          }
          if (currentKey && currentArray) {
            metadata[currentKey] = currentArray;
          }
          
          index.items.push({
            ...metadata,
            path: path.relative(ROOT, fullPath).replace(/\\/g, '/'),
          });
        }
      }
    }
  }
  
  walkDir(contentDir);
  
  const indexPath = path.join(ROOT, 'library/metadata/index.json');
  fs.writeFileSync(indexPath, JSON.stringify(index, null, 2), 'utf-8');
  console.log(`✅ Índice generado con ${index.items.length} items`);
}

// ============ EJECUCIÓN PRINCIPAL ============
async function main() {
  console.log('🚀 Iniciando migración a Knowledge OS...\n');
  console.log(`📁 Directorio raíz: ${ROOT}\n`);
  
  await migrateCourses();
  await migrateCourses32();
  await migrateBiblioteca();
  await migrateHerramientas();
  await migrateGlosario();
  await migrateInicio();
  
  generateMetadataIndex();
  
  console.log('\n🎉 ¡Migración completada!');
  console.log('\n📌 Próximos pasos:');
  console.log('1. Revisa los archivos en library/content/');
  console.log('2. Verifica library/metadata/index.json');
  console.log('3. Ejecuta: git add . && git commit -m "feat: migrar datos a library/"');
}

main().catch(error => {
  console.error('❌ Error fatal:', error);
  process.exit(1);
});
