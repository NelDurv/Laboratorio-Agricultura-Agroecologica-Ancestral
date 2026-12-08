import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

async function enrichFile(filePath: string, datasetName: string, data: any[]) {
  if (!fs.existsSync(filePath)) {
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
  console.log(`✅ Enriquecido: ${path.basename(filePath)} con ${data.length} items de ${datasetName}`);
}

async function main() {
  console.log('🏠 Enriqueciendo datasets restantes para HomeSection...\n');

  function toFileUrl(p: string): string {
    const fwd = p.replace(/\\/g, '/');
    return 'file:///' + fwd.replace(/^([a-zA-Z]):\//, '$1:/');
  }
  const herramientas = await import(toFileUrl(path.resolve(ROOT, 'src/data/herramientas.ts')));
  const recetas = herramientas.RECETAS || [];
  const casosExito = herramientas.CASOS_EXITO || [];
  const glosario = herramientas.GLOSARIO || [];

  const bibliotecaModule = await import(toFileUrl(path.resolve(ROOT, 'src/data/biblioteca/index.ts')));
  const biblioteca = bibliotecaModule.BIBLIOTECA || [];

  console.log(`📊 Datos encontrados: RECETAS(${recetas.length}), CASOS_EXITO(${casosExito.length}), GLOSARIO(${glosario.length}), BIBLIOTECA(${biblioteca.length})\n`);

  await enrichFile(path.join(ROOT, 'library/content/recipes/home-recetas.md'), 'RECETAS', recetas);
  await enrichFile(path.join(ROOT, 'library/content/research/casos-exito.md'), 'CASOS_EXITO', casosExito);
  await enrichFile(path.join(ROOT, 'library/content/glossary/home-glosario.md'), 'GLOSARIO', glosario.slice(0, 50));
  await enrichFile(path.join(ROOT, 'library/content/articles/home-biblioteca.md'), 'BIBLIOTECA', biblioteca.slice(0, 10));

  console.log('\n🗂️  Actualizando library/metadata/index.json...');
  const indexPath = path.join(ROOT, 'library/metadata/index.json');
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf-8'));
  index.generated_at = new Date().toISOString();
  fs.writeFileSync(indexPath, JSON.stringify(index, null, 2), 'utf-8');

  console.log('\n🎉 Enriquecimiento de datasets restantes completado!');
}

main().catch(console.error);
