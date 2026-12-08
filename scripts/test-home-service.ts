// scripts/test-home-service.ts
// Test rápido del endpoint /api/knowledge/list?type=manual

const API = 'http://localhost:3001/api/knowledge/list?type=manual';

async function main() {
  console.log('🧪 Test: getHomeData() vía API\n');

  const res = await fetch(API);
  if (!res.ok) { console.error(`❌ HTTP ${res.status}`); process.exit(1); }

  const data: any = await res.json();
  const homeItem = data.items?.find((i: any) => i.id === 'inicio' || i.metadata?.id === 'inicio');

  if (!homeItem) { console.error('❌ No se encontró contenido-inicio.md'); process.exit(1); }

  console.log('✅ contenido-inicio.md encontrado\n');

  function safeParse(val: any): any[] {
    if (Array.isArray(val)) return val;
    if (typeof val === 'string') { try { return JSON.parse(val); } catch { return []; } }
    return [];
  }

  const src = homeItem.metadata || homeItem;
  const checks = [
    ['pilares', safeParse(src.pilares_json).length],
    ['mitos', safeParse(src.mitos_json).length],
    ['numeros_clave', safeParse(src.numeros_clave_json).length],
  ] as const;

  let ok = true;
  for (const [key, count] of checks) {
    const status = count && count > 0 ? '✅' : '❌';
    console.log(`   ${status} ${key}: ${count || 0}`);
    if (!count || count === 0) ok = false;
  }

  console.log('');
  if (ok) {
    console.log('🎉 Quality gate Home: SUPERADO');
    console.log('📌 El adaptador getHomeData() retornará datos completos.');
  } else {
    console.log('⚠️  Quality gate Home: NO SUPERADO (faltan datasets)');
    console.log('📌 El adaptador usará el arreglo vacío → fallback a datos legacy.');
  }
}

main().catch(e => { console.error('❌ Error:', e); process.exit(1); });
