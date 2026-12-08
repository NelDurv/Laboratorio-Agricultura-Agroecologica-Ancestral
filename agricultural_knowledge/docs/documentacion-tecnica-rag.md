# Documentacion Tecnica del Sistema RAG

> Documentacion tecnica completa del pipeline RAG y la arquitectura del sistema.
> Generado: 2026-07-21

## Pipeline RAG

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

---

## TAZ - Memoria Experiencial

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

---

## Estructura Completa de Archivos

```
AGRICULTURA ANTIGUA/
├── library/
│   ├── metadata/
│   │   ├── index.json                    # Índice maestro (72 items)
│   │   ├── glosario-enriquecido-completo.json  # 1,383 términos (canónico)
│   │   ├── glosario-completo.json        # Export derivado {termino, definicion}
│   │   ├── comunidad-qa.json             # 2,934 Q&A
│   │   ├── knowledge-nodes.json          # 4,317 nodos + 34,332 rels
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

---

## Queries Representativas para Testing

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

---

## Metricas de Calidad Actuales

| Métrica | Valor | Objetivo |
|---------|-------|----------|
| **MRR (20 queries)** | 0.133 | > 0.5 |
| **Hit@1** | 10% | > 40% |
| **Hit@5** | 15% | > 60% |
| **Hit@10** | 20% | > 75% |
| **Cobertura glosario** | 1,383/1,383 | 100% |
| **Cobertura comunidad** | 2,934/2,934 | 100% |
| **Relaciones válidas** | 34,332 | > 20,000 |
| **Nodos huérfanos** | 0 (0.0%) | < 5% |
| **Latencia búsqueda** | ~120ms | < 200ms |
| **Latencia respuesta (Gemini)** | ~2.5s | < 3s |

---

---

## Proximos Pasos Priorizados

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
