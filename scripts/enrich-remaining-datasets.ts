// scripts/enrich-remaining-datasets.ts
// Enriquece library/ con COMMUNITY_POSTS, INSTITUCIONES_ESTUDIANTES y SUBTEMAS

import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function toFileURL(p: string): string {
  return pathToFileURL(path.resolve(p)).href;
}

async function enrichFile(filePath: string, datasetName: string, data: any[]) {
  if (!fs.existsSync(filePath)) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, `---\ntitle: "${datasetName}"\ntype: "home-dataset"\n---\n\n# ${datasetName}\n`, 'utf-8');
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  
  let frontmatter = frontmatterMatch ? frontmatterMatch[1] : '';
  const body = frontmatterMatch ? frontmatterMatch[2] : content;

  const datasetKey = datasetName.toLowerCase();
  if (!frontmatter.includes(`${datasetKey}:`)) {
    frontmatter += `\n${datasetKey}: ${JSON.stringify(data)}`;
  }

  const newContent = `---\n${frontmatter}\n---\n${body}`;
  fs.writeFileSync(filePath, newContent, 'utf-8');
  const count = Array.isArray(data) ? data.length : (data ? Object.keys(data).length : 0);
  console.log(`✅ Enriquecido: ${path.basename(filePath)} con ${count} items de ${datasetName}`);
}

async function main() {
  console.log('📦 Enriqueciendo datasets faltantes...\n');

  // 1. Importar datos legacy
  const dataPath = path.resolve(ROOT, 'src/data');
  
  // COMMUNITY_POSTS (de comunidad.ts)
  let communityPosts: any[] = [];
  try {
    const comunidadModule = await import(toFileURL(path.join(dataPath, 'comunidad.ts')));
    communityPosts = comunidadModule.COMMUNITY_POSTS || [];
  } catch (e) {
    console.error('❌ No se pudo cargar COMMUNITY_POSTS:', (e as Error).message);
  }

  // INSTITUCIONES_ESTUDIANTES (de academia.ts)
  let instituciones: any[] = [];
  try {
    const academiaModule = await import(toFileURL(path.join(dataPath, 'academia.ts')));
    instituciones = academiaModule.INSTITUCIONES_ESTUDIANTES || academiaModule.ESTUDIANTES || [];
  } catch (e) {
    console.error('❌ No se pudo cargar INSTITUCIONES_ESTUDIANTES:', (e as Error).message);
  }

  // SUBTEMAS (de home/index.ts)
  let subtemas: any[] = [];
  try {
    const homeModule = await import(toFileURL(path.join(dataPath, 'home/index.ts')));
    subtemas = homeModule.SUBTEMAS || [];
  } catch (e) {
    console.error('❌ No se pudo cargar SUBTEMAS:', (e as Error).message);
  }

  const sizeOf = (d: any) => Array.isArray(d) ? d.length : (d ? Object.keys(d).length : 0);
  console.log(`📊 Datos encontrados: COMMUNITY_POSTS(${sizeOf(communityPosts)}), INSTITUCIONES(${sizeOf(instituciones)}), SUBTEMAS(${sizeOf(subtemas)})\n`);

  // 2. Enriquecer archivos destino
  await enrichFile(
    path.join(ROOT, 'library/content/research/community-posts.md'),
    'COMMUNITY_POSTS',
    communityPosts
  );
  
  await enrichFile(
    path.join(ROOT, 'library/content/research/instituciones-estudiantes.md'),
    'INSTITUCIONES_ESTUDIANTES',
    instituciones
  );
  
  await enrichFile(
    path.join(ROOT, 'library/content/articles/subtemas-biblioteca.md'),
    'SUBTEMAS',
    subtemas
  );

  // 3. Actualizar índice
  console.log('\n🗂️  Actualizando library/metadata/index.json...');
  const indexPath = path.join(ROOT, 'library/metadata/index.json');
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf-8'));
  
  // Añadir los 3 nuevos items al índice si no existen
  const newItems = [
    {
      id: 'community-posts',
      type: 'home-dataset',
      title: 'Community Posts',
      path: 'library/content/research/community-posts.md',
      community_posts: communityPosts,
      tags: ['comunidad', 'qa']
    },
    {
      id: 'instituciones-estudiantes',
      type: 'home-dataset',
      title: 'Instituciones y Estudiantes',
      path: 'library/content/research/instituciones-estudiantes.md',
      instituciones_estudiantes: instituciones,
      tags: ['academia', 'instituciones']
    },
    {
      id: 'subtemas-biblioteca',
      type: 'home-dataset',
      title: 'Subtemas de Biblioteca',
      path: 'library/content/articles/subtemas-biblioteca.md',
      subtemas: subtemas,
      tags: ['biblioteca', 'subtemas']
    }
  ];

  for (const item of newItems) {
    const exists = index.items.find((i: any) => i.path === item.path);
    if (!exists) {
      index.items.push(item);
    }
  }

  index.generated_at = new Date().toISOString();
  fs.writeFileSync(indexPath, JSON.stringify(index, null, 2), 'utf-8');
  
  console.log(`✅ Índice actualizado: ${index.items.length} items totales`);
  console.log('\n🎉 Enriquecimiento de datasets faltantes completado!');
}

main().catch(console.error);
