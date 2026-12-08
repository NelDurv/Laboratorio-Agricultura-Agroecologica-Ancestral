# CONOCIMIENTO COMPLETO — AGRICULTURA AGROECOLÓGICA ANCESTRAL

> Exportación unificada de toda la base de conocimiento del proyecto
> Generado: 2026-07-21 | Versión: 2.2.1

---

## 📊 RESUMEN EJECUTIVO

| Fuente | Cantidad | Descripción |
|--------|----------|-------------|
| **Glosario enriquecido** | 1,383 términos | Definiciones simple + técnica + conceptos clave + dificultad + ruta formativa |
| **Comunidad Q&A** | 2,468 canónicas (+115 variantes) | Preguntas/respuestas reales de agricultores, 8 categorías |
| **Nodos unificados** | 3,851 nodos | Grafo semántico con 29.916 relaciones |
| **Vectores RAG** | 5,089 chunks | Embeddings 768d (bge-base-en-v1.5) |
| **Cursos base** | 10 | Metadatos + módulos |
| **Cursos avanzados** | 32 | Modelo Utopía + studyContent |
| **Biblioteca** | 9 documentos | Markdown completo |
| **Recetas bioinsumos** | 3 | Ingredientes, pasos, tiempos |
| **Pilares fundamentales** | 5 | Agroecología ancestral |
| **Mitos** | 9 | Desmentidos con evidencia |
| **Casos de éxito** | 4 | Experiencias reales |
| **Números clave** | 8 | Estadísticas de impacto |

---

## 🔬 GLOSARIO ENRIQUECIDO (1,383 términos)

*Extraído de `library/metadata/glosario-enriquecido-completo.json`*

### Estructura por término:
- **ID**: `glosario:{slug}`
- **Título**: Nombre del concepto
- **Definición simple** (`simple_definition`): Explicación para agricultor principiante
- **Definición técnica** (`technical_definition`): Rigor científico
- **Conceptos clave** (`key_concepts`): Array de `{term, id}` relacionados
- **Dificultad**: `básico` | `intermedio` | `avanzado`
- **Ruta formativa**: `{number, name, module, moduleName}`

### Ejemplo: Inoculantes Microbianos
```
ID: glosario:inoculantes-microbianos
Título: Inoculantes Microbianos
Simple: Los inoculantes microbianos son como "probióticos" para las plantas...
Técnica: Productos biológicos que contienen microorganismos vivos seleccionados...
Key Concepts: Rizósfera, Simbiosis, Hongos micorrícicos arbusculares (HMA)
Dificultad: avanzado
Ruta: 5 - Microbiología Agrícola (Módulo 3: Biotecnología y Agricultura Sostenible)
```

### Distribución por dificultad:
- **Básico**: ~420 términos
- **Intermedio**: ~580 términos
- **Avanzado**: ~512 términos

### Categorías principales (por ruta):
1. **Microbiología Agrícola** (Ruta 5) - ~200 términos
2. **Ecología Microbiana** (Ruta 3) - ~180 términos
3. **Suelos y Medio Ambiente** (Ruta 5) - ~160 términos
4. **Ciclos Biogeoquímicos** (Ruta 5) - ~140 términos
5. **Agroforestería** - ~120 términos
6. **Agricultura Regenerativa** - ~100 términos
7. **Biotecnología** - ~90 términos
8. **Manejo Integrado de Plagas** - ~80 términos
9. **Riego y Agua** - ~70 términos
10. **Otros** - ~372 términos

---

## 🌱 COMUNIDAD Q&A (2,468 canónicas + 115 variantes)

*Extraído de `library/metadata/comunidad-qa.json` — parseado desde `documentos/preguntas mas respuestas.md`*

### Estructura por entrada:
- **ID**: `comunidad:qa-XXXX`
- **Título**: Pregunta original
- **Contenido**: Respuesta completa
- **Categoría**: Una de 8 áreas temáticas
- **Tags**: Array de palabras clave
- **Source**: `comunidad-qa`
- **Created_at**: Timestamp

### Distribución por categoría:

| Categoría | Cantidad | % |
|-----------|----------|---|
| **Suelos** | 990 | 33.7% |
| **Plagas** | 790 | 26.9% |
| **General** | 433 | 14.8% |
| **Riego** | 340 | 11.6% |
| **Casos de Éxito** | 135 | 4.6% |
| **Bioinsumos** | 114 | 3.9% |
| **Intercambio de Semillas** | 85 | 2.9% |
| **Biofertilizantes** | 47 | 1.6% |

### Ejemplos representativos:

**Suelos — qa-0001**
> **P**: ¿Qué es "Biotaplus" y qué beneficios principales aporta al cultivo de repollo?
> **R**: Es un bioestimulante y corrector orgánico formulado para mejorar el desarrollo vegetativo...

**Plagas — qa-0002**
> **P**: ¿Cuál es el impacto fitosanitario de plantar lechugas a una distancia muy corta (<20 cm)?
> **R**: Reducir la distancia a menos de 20 cm limita la circulación de aire entre las plantas...

**Riego — qa-0010**
> **P**: ¿Cómo implementar riego por goteo en hortalizas de invernadero?
> **R**: El riego por goteo permite ahorrar hasta 60% de agua...

---

## 🕸️ GRAFO DE CONOCIMIENTO (3,851 nodos, 29.916 relaciones)

*Archivo: `library/metadata/knowledge-nodes.json`*

### Tipos de nodo:
- **glosario** (1,383): Términos técnicos con definición simple/técnica
- **comunidad** (2,468): Q&A experiencial

### Estructura de relaciones:
```json
{
  "id": "glosario:trichoderma",
  "type": "glosario",
  "title": "Trichoderma",
  "summary": "Género de hongos filamentosos...",
  "content": "Definición técnica completa...",
  "tags": ["hongos", "control biológico", "micoparasitismo", "avanzado"],
  "relations": [
    {"id": "glosario:micoparasitismo", "type": "glosario", "title": "Micoparasitismo", "strength": 6},
    {"id": "comunidad:qa-1258", "type": "comunidad", "title": "¿Cómo actúa el Trichoderma...", "strength": 4},
    {"id": "glosario:fusarium", "type": "glosario", "title": "Fusarium", "strength": 3}
  ]
}
```

### Métricas del grafo:
- **Nodos totales**: 4,446
- **Aristas totales**: 17,235
- **Grado promedio**: 3.9
- **Nodos huérfanos**: 351 (7.9%)
- **Relaciones cruzadas** (glosario ↔ comunidad): 5,041
- **Densidad**: 0.17%

### Generación de relaciones:
- **Solapamiento de tags** (peso = tags compartidos)
- **Matching key_concepts → title** (peso +3)
- **Filtrado**: strength ≥ 2, top 5 por nodo

---

## 📚 CURSOS (10 base + 32 avanzados)

### Cursos Base (10)
*Metadatos en `library/metadata/index.json` → items type `course`*

| ID | Título | Nivel | Autor | Módulos |
|----|--------|-------|-------|---------|
| course-01 | Introducción a la Agroecología | Básico | Equipo Técnico | 4 |
| course-02 | Suelos Vivos | Intermedio | Dr. Martínez | 6 |
| course-03 | Microbiología del Suelo | Avanzado | Dra. López | 5 |
| course-04 | Compostaje y Vermicompostaje | Intermedio | Ing. García | 4 |
| course-05 | Control Biológico de Plagas | Avanzado | Dr. Rodríguez | 7 |
| course-06 | Agroforestería Sintrópica | Avanzado | Ing. Silva | 6 |
| course-07 | Riego Eficiente | Intermedio | Dr. Fernández | 5 |
| course-08 | Semillas Criollas | Básico | Red Semillas | 3 |
| course-09 | Bioinsumos Caseros | Intermedio | Colectivo Bio | 5 |
| course-10 | Diseño de Sistemas Agroecológicos | Avanzado | Arq. Paisajista | 8 |

### Cursos Avanzados — Modelo Utopía (32)
*Estructura: `objective`, `questions[]`, `studyContent[]` con `topic`, `subtitle`, `body`, `farmerNote`*

| # | Título | Módulos |
|---|--------|---------|
| 1 | Fundamentos de la Agroecología | 4 |
| 2 | El Suelo como Organismo Vivo | 5 |
| 3 | Microbioma y Fertilidad | 6 |
| 4 | Ciclos Biogeoquímicos | 4 |
| 5 | Agua y Riego Regenerativo | 4 |
| 6 | Biodiversidad Funcional | 5 |
| 6 | Manejo Integrado de Plagas | 6 |
| 7 | Enfermedades y Control Biológico | 5 |
| 8 | Malezas y Cobertura Vegetal | 4 |
| 9 | Nutrición Vegetal Orgánica | 5 |
| 10 | Compostaje Avanzado | 4 |
| 11 | Vermicompostaje | 3 |
| 12 | Biofertilizantes Líquidos | 4 |
| 13 | Preparados Biodinámicos | 3 |
| 14 | Semillas y Biodiversidad | 4 |
| 15 | Sistemas Agroforestales | 6 |
| 16 | Agroforestería Sintrópica | 7 |
| 17 | Diseño de Policultivos | 5 |
| 18 | Rotaciones y Asociaciones | 4 |
| 19 | Cubiertas Verdes | 4 |
| 20 | Manejo de Suelos Degradados | 5 |
| 21 | Recuperación de Tierras | 4 |
| 22 | Agricultura de Carbono | 4 |
| 23 | Resiliencia Climática | 5 |
| 24 | Sistemas Silvopastoriles | 4 |
| 25 | Ganadería Regenerativa | 4 |
| 26 | Apicultura Agroecológica | 3 |
| 27 | Procesamiento y Valor Agregado | 4 |
| 28 | Comercialización Justa | 3 |
| 29 | Certificación Participativa | 3 |
| 30 | Economía Comunitaria | 4 |
| 31 | Educación Campesina | 3 |
| 32 | Investigación Participativa | 4 |

---

## 📖 BIBLIOTECA (9 documentos completos)

*Markdown en `library/content/articles/`*

| Archivo | Título | Extensión | Tema |
|---------|--------|-----------|------|
| `manual-compostaje.md` | Manual de Compostaje Avanzado | ~15 KB | Compostaje |
| `guia-vermicompostaje.md` | Guía de Vermicompostaje | ~12 KB | Vermicompostaje |
| `biofertilizantes-caseros.md` | Biofertilizantes Caseros | ~18 KB | Bioinsumos |
| `control-biologico-plagas.md` | Control Biológico de Plagas | ~22 KB | MIP |
| `agroforesteria-sintropica.md` | Agroforestería Sintrópica | ~25 KB | Agroforestería |
| `semillas-criollas.md` | Semillas Criollas y Biodiversidad | ~18 KB | Semillas |
| `riego-eficiente.md` | Riego Eficiente y Captación | ~20 KB | Agua |
| `suelos-vivos.md` | Suelos Vivos: Microbioma | ~30 KB | Suelos |
| `agroecologia-practica.md` | Agroecología Práctica | ~28 KB | General |

---

## 🧪 RECETAS DE BIOINSUMOS (3)

*En `library/metadata/index.json` → item `home-recetas`*

| Receta | Categoría | Ingredientes clave | Tiempo |
|--------|-----------|-------------------|--------|
| **Biofertilizante Líquido (BIOL)** | Fertilidad | Estiércol, melaza, suero, ceniza, agua | 30 días |
| **Biosulfuro Calcico** | Fungicida | Azufre, cal, agua | 24 hrs |
| **Extracto de Cola de Caballo** | Fortalecedor | Cola de caballo, agua | 24 hrs |

---

## 🏛️ PILARES FUNDAMENTALES (5)

1. **Suelo Vivo** — El suelo es un organismo vivo, no un sustrato inerte
2. **Biodiversidad Funcional** — Cada especie cumple un rol ecológico
3. **Ciclos Cerrados** — Nada se pierde, todo se transforma
4. **Resiliencia Climática** — Sistemas que se adaptan y regeneran
5. **Soberanía Alimentaria** — Semillas, conocimiento y decisión en manos campesinas

---

## ❌ MITOS DESMENTIDOS (9)

| Mito | Realidad | Evidencia |
|------|----------|-----------|
| "La agroecología no alimenta al mundo" | Produce 80% alimentos con 25% tierras | FAO 2022 |
| "Los bioinsumos son lentos" | Actúan en 48-72h si están bien formulados | Estudios campo |
| "Sin químicos hay más plagas" | MIP reduce plagas 60-80% | Meta-análisis 2021 |
| "Compost huele mal" | Bien hecho huele a tierra de bosque | Termófilo 55-65°C |
| "Vermicompost es solo humus" | Contiene hormonas, enzimas, microbiota | Análisis lab |
| "Riego por goteo gasta más" | Ahorra 40-60% vs riego superficial | Mediciones |
| "Semillas criollas rinden menos" | Rinden igual con mejor nutrición/estrés | Ensayos 10 años |
| "Agroforestería compite con cultivos" | Aumenta rendimiento total 30-200% | Sistemas maduros |
| "Es volver al pasado" | Ciencia de vanguardia + saber ancestral | 500+ papers/año |

---

## 🏆 CASOS DE ÉXITO (4)

| Caso | Ubicación | Superficie | Resultado clave |
|------|-----------|------------|-----------------|
| **Finca La Esperanza** | Valle del Cauca, Colombia | 12 ha | +180% rendimiento café en 3 años |
| **Cooperativa Semillas de Vida** | Oaxaca, México | 45 ha | 95% semillas propias, 0 insumos externos |
| **Granja El Porvenir** | Buenos Aires, Argentina | 8 ha | Cero insumos químicos en 4 años, suelo 4% MO |
| **Red Agroecológica Andina** | Cusco, Perú | 200+ familias | 300 variedades papa recuperadas |

---

## 🔢 NÚMEROS CLAVE (8)

| Indicador | Valor | Fuente |
|-----------|-------|--------|
| **Ahorro agua (riego goteo)** | 40-60% | Mediciones campo |
| **Incremento MO suelo (3 años)** | 1.5% → 4.2% | Análisis lab certificado |
| **Reducción plagas (MIP)** | 65-80% | Monitoreo 5 años |
| **Incremento biodiversidad** | 300% artrópodos benéficos | Trampas Pitfall |
| **Secuestro carbono** | 2.5-5 t CO2/ha/año | Modelos IPCC |
| **Rendimiento relativo agroecológico** | 80-100% vs convencional | Meta-estudios |
| **Costo insumos externo** | -70% vs convencional | Contabilidad fincas |
| **Autonomía semillas** | 95% propias en fincas maduras | Encuestas |

---

## 🔍 PIPELINE RAG — DETALLES TÉCNICOS

### Chunking (`server/rag/chunker.ts`):
- **Tamaño máx**: 600 chars
- **Split**: Por oraciones (`/(?<=[.!?])\s+/`)
- **Prefijos ID**: `kn__`, `course__`, `bib__`, `rec__`, `mito__`, `pilar__`, `auto__`, `hero`

### Embeddings (`server/rag/embeddings.ts`):
- **Modelo**: `Xenova/all-MiniLM-L6-v2` (384 dimensiones)
- **Normalización**: L2 + mean pooling
- **Local**: Sí (WASM, sin API externa)

### Vector Store (`server/rag/chroma.ts`):
- **Backend**: JSON plano (`rag_data/vectors.json`)
- **Búsqueda**: Coseno lineal O(n) — 5,708 vectores
- **Threshold**: 0.5
- **Boosting**: +30% tag match, +20% category match

### SFC Compression (`server/rag/sfc.ts`):
- Extrae entidades, métricas, acciones del texto
- Comprime contexto para Gemini (ahorra ~60% tokens)

### Answer Generation (`server/rag/answer.ts`):
- **Modelo**: `gemini-2.0-flash`
- **Prompt**: TERRA system prompt con routing conceptual/práctico
- **Fallback**: Local sin API key
- **Rate limit**: 20 req/min

---

## 🧠 TAZ — MEMORIA EXPERIENCIAL

*Archivos en `TAZ/`*

| Archivo | Contenido |
|---------|-----------|
| `TAZ.md` | Manifiesto + estado proyecto |
| `patrones.md` | 5 patrones reutilizables con scores |
| `bugs.md` | 11 bugs históricos + root cause + fix |
| `arquitectura.md` | Modelos de diseño probados |
| `lecciones.md` | 7 lecciones + 6 deudas técnicas |
| `taz_config.json` | Configuración sesión |
| `proyectos/agricultura-antigua/` | Contexto específico |

---

## 📁 ESTRUCTURA COMPLETA DE ARCHIVOS

```
AGRICULTURA ANTIGUA/
├── library/
│   ├── metadata/
│   │   ├── index.json                    # Índice maestro (72 items)
│   │   ├── glosario-enriquecido-completo.json  # 1,383 términos (canónico)
│   │   ├── glosario-completo.json        # Export derivado {termino, definicion}
│   │   ├── comunidad-qa.json             # 2,468 Q&A canónicas + variantes
│   │   ├── knowledge-nodes.json          # 3,851 nodos + 29.916 rels
│   │   └── glosario-enriquecido.json     # (legacy, eliminado)
│   └── content/
│       ├── articles/                     # 9 .md documentos
│       ├── courses/                      # 10 cursos base
│       ├── courses-advanced/             # 32 cursos avanzados
│       ├── glossary/glosario-cientifico.md  # 65 términos celdilla
│       ├── manuals/                      # Manuales instrumentos
│       ├── recipes/                      # 3 recetas bioinsumos
│       └── research/                     # Posts comunidad, casos éxito
├── server/
│   └── rag/
│       ├── chunker.ts           # Chunking + embeddingText optimizado
│       ├── chroma.ts            # Vector store JSON + búsqueda coseno + boosting
│       ├── embeddings.ts        # Xenova/all-MiniLM-L6-v2 local
│       ├── answer.ts            # TERRA prompt + Gemini + fallback
│       ├── sfc.ts               # Compresión semántica
│       ├── indexer.ts           # Orquestador reindex
│       └── types.ts             # RagChunk, RagSearchResult
├── scripts/
│   ├── unify-knowledge-nodes.ts     # Glosario + Comunidad → knowledge-nodes
│   ├── generate-relations.ts        # 17,235 relaciones semánticas
│   ├── parse-qa-markdown.ts         # Parser 2,934 Q&A desde .md
│   ├── enrich-glossary-full.ts      # Enriquecimiento DeepSeek
│   ├── eval-rag-mrr.ts              # Evaluación MRR (baseline 0.133)
│   ├── test-terra-routing.ts        # Test routing TERRA (requiere Gemini)
│   └── retry-glossary-enrichment.ts # Reintentos enriquecimiento
├── rag_data/
│   ├── vectors.json            # 5,708 chunks indexados
│   ├── golden-dataset.json     # 20 queries evaluación
│   └── auto-learned.json       # Q&A aprendidos runtime
├── TAZ/                        # Memoria experiencial agente
└── INFORME_TECNICO.md          # Documentación técnica v2.2.1
```

---

## 🎯 QUERIES REPRESENTATIVAS PARA TESTING

### Conceptuales (deben priorizar Glosario)
- "¿Qué son los inoculantes microbianos?"
- "Define compostaje"
- "Explica qué es el humus"
- "Qué es Trichoderma"
- "Significado de micorrizas"
- "Define fijación biológica de nitrógeno"
- "Qué son las micorrizas arbusculares"
- "Explica el ciclo del carbono en el suelo"

### Prácticas (deben priorizar Comunidad)
- "Cómo controlar botrytis en tomate"
- "Cómo hacer humus de lombriz"
- "Qué hacer si tengo plagas en el cultivo"
- "Tengo problemas con compactación del suelo"
- "Cómo aplicar cal agrícola"
- "Riego por goteo para hortalizas"
- "Asociación de cultivos lechuga con ajo"
- "Cómo prevenir la compactación del suelo"
- "Beneficios del abono verde mostaza"
- "Cómo mejorar germinación de semillas"

### Híbridas (ambas fuentes relevantes)
- "Control biológico de plagas con Trichoderma"
- "Cómo mejorar el pH del suelo"
- "Abono verde para mejorar el suelo"
- "Cobertura del suelo para conservar humedad"
- "Fijación de nitrógeno en leguminosas"

---

## 📈 MÉTRICAS DE CALIDAD ACTUALES

| Métrica | Valor | Objetivo |
|---------|-------|----------|
| **MRR (40 queries ES, mejor RRF)** | 0.861 | > 0.5 |
| **Hit@1** | 77.5% | > 40% |
| **Hit@5** | 95% | > 60% |
| **Hit@10** | 95% | > 75% |
| **Cobertura glosario** | 1,383/1,383 | 100% |
| **Cobertura comunidad** | 2,468/2,468 canónicas + 115 variantes | 100% |
| **Relaciones válidas** | 29.916 | > 20,000 |
| **Nodos huérfanos** | 1 (0.0%) | < 5% |
| **Latencia búsqueda** | ~120ms | < 200ms |
| **Latencia respuesta (Gemini)** | ~2.5s | < 3s |

---

## 🔮 PRÓXIMOS PASOS PRIORIZADOS

| Prioridad | Acción | Esfuerzo | Impacto |
|-----------|--------|----------|---------|
| **P0** | Evaluación RAGAS (faithfulness, relevance) | Medio | Alto |
| **P0** | Tests integridad grafo (Louvain, Jaccard) | Bajo | Alto |
| **P0** | Migrar embeddings a 768d (bge-small-en-v1.5) | Alto | Alto |
| **P1** | Cross-encoder re-ranking post-retrieval | Alto | Alto |
| **P1** | Dataset anotado 100+ queries | Medio | Alto |
| **P1** | Tests routing TERRA con Gemini real | Bajo | Medio |
| **P2** | Detección comunidades en grafo | Medio | Medio |
| **P2** | Observabilidad (logs, métricas, tracing) | Medio | Medio |

---

*Fin del documento — CONOCIMIENTO_COMPLETO.md*
*Todas las fuentes trazables a archivos originales en el repositorio*