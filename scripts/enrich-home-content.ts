// scripts/enrich-home-content.ts
// Enriquece library/content/manuals/contenido-inicio.md con datos estructurados
// de NUMEROS_CLAVE, PILARES y MITOS extraídos de src/data/inicio.ts

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

async function main() {
  console.log('🏠 Enriqueciendo contenido de Home (PILARES, MITOS, NUMEROS_CLAVE)...\n');

  // 1. Leer datos legacy de inicio.ts
  const inicioPath = path.resolve(ROOT, 'src/data/inicio.ts');
  const inicioFileUrl = 'file:///' + inicioPath.replace(/\\/g, '/');
  const inicioModule = await import(inicioFileUrl);

  const pilares = inicioModule.PILARES || [];
  const mitos = inicioModule.MITOS || [];
  const numerosClave = inicioModule.NUMEROS_CLAVE || [];

  console.log(`📊 Datos legacy encontrados:`);
  console.log(`   - PILARES: ${pilares.length}`);
  console.log(`   - MITOS: ${mitos.length}`);
  console.log(`   - NUMEROS_CLAVE: ${numerosClave.length}\n`);

  // 2. Leer el archivo destino
  const mdPath = path.join(ROOT, 'library/content/manuals/contenido-inicio.md');
  if (!fs.existsSync(mdPath)) {
    console.error(`❌ No encontrado: ${mdPath}`);
    process.exit(1);
  }

  const content = fs.readFileSync(mdPath, 'utf-8');
  const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);

  if (!frontmatterMatch) {
    console.error('❌ Sin frontmatter en contenido-inicio.md');
    process.exit(1);
  }

  const frontmatterText = frontmatterMatch[1];
  const body = frontmatterMatch[2];

  // 3. Construir nuevo frontmatter con los 3 datasets como JSON string (YAML literal block)
  // Remover versiones anteriores (block scalars con `|` o `>-`, e inline legacy).
  // MarkdownProvider.parseFrontmatter es custom linea-por-linea: NO soporta
  // block scalars. Poner JSON inline en una linea.
  // Tambien remover line huerfanas de sangria (remanentes de block scalars).
  let clean = frontmatterText
    .split('\n')
    .filter(line => !line.match(/^(pilares|mitos|numeros_clave)(_json)?:/)       // claves previas
                     && !line.match(/^\s+\[/) )                                     // lineas huerfanas indentadas
    .join('\n');

  clean += `\npilares_json: ${JSON.stringify(pilares)}`;
  clean += `\nmitos_json: ${JSON.stringify(mitos)}`;
  clean += `\nnumeros_clave_json: ${JSON.stringify(numerosClave)}`;
  let newFrontmatter = clean;

  // 4. Escribir el archivo actualizado
  const newContent = `---\n${newFrontmatter}\n---\n${body}`;
  fs.writeFileSync(mdPath, newContent, 'utf-8');
  console.log(`✅ contenido-inicio.md enriquecido con PILARES, MITOS y NUMEROS_CLAVE\n`);

  // 5. Actualizar el índice de metadatos
  console.log('🗂️  Actualizando library/metadata/index.json...');
  const indexPath = path.join(ROOT, 'library/metadata/index.json');
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf-8'));

  const inicioItem = index.items.find((item: any) => item.id === 'inicio' || item.path?.includes('contenido-inicio.md'));
  if (inicioItem) {
    inicioItem.pilares_json = JSON.stringify(pilares);
    inicioItem.mitos_json = JSON.stringify(mitos);
    inicioItem.numeros_clave_json = JSON.stringify(numerosClave);
    console.log(`✅ Item "contenido-inicio" actualizado en el índice`);
  } else {
    console.log(`⚠️  Item "contenido-inicio" no encontrado en el índice`);
  }

  index.generated_at = new Date().toISOString();
  fs.writeFileSync(indexPath, JSON.stringify(index, null, 2), 'utf-8');
  console.log('✅ Índice actualizado\n');

  console.log('🎉 Enriquecimiento de Home completado!');
  console.log('📌 Próximo paso: agregar métodos getHomeData() a libraryService');
}

main().catch(error => {
  console.error('❌ Error:', error);
  process.exit(1);
});
