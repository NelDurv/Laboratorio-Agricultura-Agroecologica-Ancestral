import * as fs from 'fs';

interface QAEntry {
  num: number; question: string; answer: string;
}

const experts: Record<string, string> = {
  'Suelos': 'MSc. Suelos', 'Plagas': 'MSc. Fitopatología',
  'Bioinsumos': 'MSc. Bioinsumos', 'Casos de Éxito': 'Inge Agrónomo',
  'Intercambio de Semillas': 'MSc. Semillas',
};
const askers: string[] = [
  'Agricultor Orgánico', 'Productor Hortícola', 'Pequeño Agricultor',
  'Agricultor Familiar', 'Huertero Urbano', 'Productor de Hortalizas',
];
function categorize(q: string): string {
  const l = q.toLowerCase();
  if (l.includes('jabón potásico')||l.includes('bioestimulante')||l.includes('biotaplus')||l.includes('bioplaguicida')||l.includes('extracto')||l.includes('purín')||l.includes('biofumigación')||l.includes('solarización')||l.includes('inductor')||l.includes('micorriza')||l.includes('trichoderma')||l.includes('bacillus')||l.includes('beauveria')||l.includes('metarhizium')||l.includes('quelato')||l.includes('chelate')) return 'Bioinsumos';
  if (l.includes('plaga')||l.includes('pulgón')||l.includes('mosquita')||l.includes('trips')||l.includes('ácaro')||l.includes('arañita')||l.includes('oruga')||l.includes('polilla')||l.includes('cochinilla')||l.includes('nematodo')||l.includes('enfermedad')||l.includes('mildiú')||l.includes('oídio')||l.includes('botrytis')||l.includes('fusarium')||l.includes('marchitez')||l.includes('virosis')||l.includes('mosaico')||l.includes('damping')||l.includes('tizón')||l.includes('septoria')||l.includes('sclerotinia')||l.includes('rhizoctonia')||l.includes('phytophthora')||l.includes('alternaria')||l.includes('roña')||l.includes('carbón')||l.includes('podredumbre')||l.includes('moho')||l.includes('antracnosis')||l.includes('pudrición')) return 'Plagas';
  if (l.includes('semilla')||l.includes('intercambio')) return 'Intercambio de Semillas';
  if (l.includes('éxito')||l.includes('experiencia')) return 'Casos de Éxito';
  return 'Suelos';
}
function randomLikes(): number { return Math.floor(Math.random() * 20) + 10; }
function generateFile(entries: QAEntry[], filename: string): void {
  const lines: string[] = [
    "import type { CommunityPost } from '../types';",
    '',
    `export const ${filename.replace('.ts','').replace('comunidad-qa','COMMUNITY_QA_')}: CommunityPost[] = [`,
  ];
  for (const { num, question, answer } of entries) {
    const cat = categorize(question);
    const asker = askers[num % askers.length];
    const expert = experts[cat];
    const likes = randomLikes();
    const escQ = question.replace(/'/g, "\\'");
    const escA = answer.replace(/'/g, "\\'");
    lines.push('  {');
    lines.push(`    id: "qa-${num}",`);
    lines.push(`    title: '${escQ}',`);
    lines.push(`    category: "${cat}",`);
    lines.push(`    author: "${asker}",`);
    lines.push(`    content: '${escQ}',`);
    lines.push(`    date: "Hace ${(num % 5) + 2} días",`);
    lines.push(`    likes: ${likes},`);
    lines.push('    replies: [{');
    lines.push(`      id: "qar-${num}",`);
    lines.push(`      author: "${expert}",`);
    lines.push(`      content: '${escA}',`);
    lines.push(`      date: "Hace ${(num % 5) + 1} días"`);
    lines.push('    }]');
    lines.push('  },');
  }
  lines.push('];');
  fs.writeFileSync(`src/data/${filename}`, lines.join('\n'), 'utf-8');
  console.log(`Created ${filename} with ${entries.length} entries`);
}

// ═══════════════════ PREGUNTAS 601-700 ═══════════════════
const preguntas_601_700: QAEntry[] = [
{num:601,question:'¿Por qué la aplicación de Biotaplus en el cultivo de ajo ayuda a mejorar la conformación de los dientes y el cierre de la cabeza?',answer:'Porque estimula una movilización eficiente de fotoasimilados desde las hojas hacia el bulbo durante la etapa de diferenciación. Esto asegura que los dientes se desarrollen compactos, con turgencia y que las túnicas protectoras externas se cierren con firmeza, mejorando su calidad comercial y post-cosecha.'},
{num:602,question:'¿Cómo influye la relación Carbono/Nitrógeno (C/N) de una enmienda orgánica en la velocidad de liberación de nutrientes en el suelo?',answer:'Si la relación C/N es baja (menor a 15, como en guanos de ave), la descomposición es muy rápida y se libera nitrógeno disponible a corto plazo. Si la relación C/N es alta (mayor a 30, como en pajas o aserrín), los microorganismos consumen el nitrógeno del suelo para degradar el carbono, bloqueando temporalmente el nitrógeno para las plantas.'},
{num:603,question:'¿Qué es el "punto de marchitez temporal" en las hortalizas de hoja y en qué se diferencia del permanente?',answer:'El temporal ocurre en las horas de mayor calor cuando la tasa de transpiración supera temporalmente la capacidad de absorción de la raíz, provocando flacidez, pero la planta se recupera al bajar la temperatura o regar. El permanente (PMP) es irreversible; la planta pierde la turgencia por completo porque el suelo se ha quedado sin agua extraíble y las células mueren.'},
{num:604,question:'¿Por qué el jabón potásico es un excelente aliado para ablandar el agua dura antes de agregar otros bioinsumos compatibles?',answer:'Actúa como un agente secuestrante o quelante natural que precipita parte de los cationes de calcio y magnesio libres en el agua de mezcla. Al neutralizar parcialmente estas sales, ablanda el agua, mejorando la solubilidad y la estabilidad de otros extractos botánicos o bioestimulantes aplicados conjuntamente.'},
{num:605,question:'¿Qué es la "solarización" y bajo qué condiciones climáticas de Chile se puede realizar con alta efectividad?',answer:'Es una técnica de desinfección física que consiste en cubrir el suelo húmedo con un plástico transparente durante las semanas de mayor radiación. En Chile, es altamente efectiva en la zona norte y central durante los meses de diciembre, enero y febrero, donde se alcanzan fácilmente temperaturas letales para patógenos en los primeros 20 cm de suelo.'},
{num:606,question:'¿Cómo ayuda la aplicación foliar de sílice (Si) a mitigar el ataque de trips y ácaros en el cultivo de cebolla?',answer:'El sílice se deposita y polimeriza en las paredes de las células epidérmicas de las hojas, formando una capa dura y cristalina (fitolitos). Esta barrera física dificulta mecánicamente que los trips raspen el tejido y que las arañitas succionen la savia, desgastando además su aparato bucal.'},
{num:607,question:'¿Por qué el exceso de riego por goteo en suelos arcillosos de Linares puede provocar "anoxia radicular" en lechugas recién plantadas?',answer:'Los suelos arcillosos retienen agua con mucha fuerza y tienen baja macroporosidad. Un exceso de riego satura rápidamente los pocos poros grandes disponibles, desplazando el oxígeno. Al no haber oxígeno en la rizosfera, las raíces de la lechuga no pueden respirar, detienen su crecimiento y se pudren con facilidad.'},
];

generateFile(preguntas_601_700, 'comunidad-qa8.ts');
console.log('Done');
