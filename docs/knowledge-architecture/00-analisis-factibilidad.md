# Análisis de factibilidad — Reorganización del conocimiento de TERRA

**Fecha:** 2026-11-29
**Rama:** `improve/rag-quality`
**Documentos analizados:**
- `PlanRestructuracionConocimientoTerrachtGpt.md.md` (GPT, ~2.060 líneas)
- `public/planReestructuracionConocimientoTerraDeepseek.md` (DeepSeek, ~1.500 líneas)

**Método:** lectura completa de ambos planes + inspección del repositorio real
(conteos, esquemas, consumidores, scripts, tests y datos). No se modificó ningún
dato ni se ejecutó migración.

> **Nota de vigencia (2026-12-01):** este análisis describe el estado **previo**
> a F2. Tras F2 el glosario canónico tiene 1.383 filas (no 1.512) y el grafo
> 4.317 nodos; ver `03-plan-mejora.md` y `glosario-migracion-f2.md`.

---

## 1. Veredicto

La dirección —organizar el conocimiento alrededor de **temas** y no de carpetas
por formato, con relaciones tipadas, procedencia y estados editoriales— es
correcta y **técnicamente factible** en este repositorio.

Pero **ninguno de los dos planes debe ejecutarse tal cual**:

- El plan de GPT es la mejor **especificación de gobierno** (auditoría primero,
  fuente canónica, procedencia, migración reversible), pero es abstracto y no
  aterriza en el código real.
- El plan de DeepSeek es el mejor **borrador de implementación** (Zod, scripts,
  tests, fases), pero contiene premisas desactualizadas y una regla de
  inferencia de relaciones que **fabrica semántica** a partir de coincidencias
  de etiquetas.
- Ambos ignoran el problema estructural más importante del repo: **hay dos
  pilas de conocimiento que no ven lo mismo** (grafo del cliente vs. RAG del
  servidor).

**Recomendación:** adoptar la secuencia de GPT (auditar → definir canónico →
esquemas → dry-run → activación por flag) con los artefactos concretos de
DeepSeek (Zod, scripts, tests), y añadir dos frentes que faltan: unificar la
capa de acceso y arreglar la duplicación de metadatos.

**Esfuerzo realista:** 6–10 semanas para P0+P1 con 1 dev senior + editor
part-time. Las 5 semanas de DeepSeek son optimistas sobre todo en curaduría de
taxonomía y en multimedia. Multimedia debería aplazarse: hoy no existe ningún
video ni audio en el repo.

---

## 2. Qué propone cada documento

| Dimensión | GPT | DeepSeek |
|---|---|---|
| Enfoque | Enciclopedia agrícola: tema → recursos | Taxonomía + frontmatter + grafo tipado + media |
| Base factual | `CONOCIMIENTO_COMPLETO.md` v2.2.1 (jul-2026), avisa de que puede estar obsoleto | Snapshot del repo (v3.1.0), pero anterior al RAG híbrido actual |
| Niveles | 7 niveles (dominio, área, categoría, tema, contenido, media, derivados) | 3 capas (taxonomía, contenido, grafo) |
| Taxonomía | 15 áreas, categorías/subcategorías, sin imponer jerarquía única | ~40 categorías, ~500 tags, 10 relaciones |
| Modelo de datos | Campos comunes + estados + procedencia + `content_hash` | Frontmatter Zod completo + autores/fuentes/licencia/versión |
| Relaciones | 16 tipos con evidencia y estado (`candidate`/`reviewed`/`verified`) | 10 tipos, migración por `strength` |
| Multimedia | Modelo completo, transcripción con timestamps | Schema + Whisper + citas con timestamp |
| Migración | 8 fases con respaldo, dry-run, staging, rollback | 5 fases / 35 tareas / 5 semanas |
| Pruebas | Matriz de integridad, conciliación antes/después | 6 suites concretas (frontmatter, taxonomía, grafo, media, refs, RAG) |
| Fortaleza | Disciplina epistémica y de integridad | Concreción implementable |
| Debilidad | No aterriza en el repo; sobredimensiona la jerarquía | Premisas obsoletas; inferencia semántica insegura |

---

## 3. Estado real verificado del repositorio

### 3.1 Catálogo y contenido

| Elemento | Dato real | Observación |
|---|---|---|
| `library/metadata/index.json` | 683 KB; `{generated_at, version, items: 72}` | No es un array; mezcla catálogo con datasets inline |
| Tipos del catálogo | 10 document, 9 course, 32 course-advanced, 8 glossary, 5 manual, 4 recipe, 1 research, 3 home-dataset | Coincide con el “72 ítems” de DeepSeek |
| Archivos Markdown | 71 con frontmatter YAML | DeepSeek dice “sin frontmatter”; es falso |
| Cobertura del catálogo | 71/71 `.md` referenciados; 1 ruta no `.md` | No hay huérfanos de contenido |
| Campos de frontmatter | `type`, `title`, `tags`, `created_at`, `category`, `source` (64); `id` (58); `objective`/`questions_count`/`number` (32); `author` y `sources` solo en 9 | Frontmatter existe, pero es pobre y no validado |
| Glosario | 1.512 términos en `glosario-completo.json` y en `glosario-enriquecido-completo.json` (2,8 MB) | Dos esquemas del mismo corpus |
| Comunidad | 2.934 Q&A en `comunidad-qa.json` | 2.469 títulos únicos: 465 filas extra, 170 títulos repetidos; 80 grupos con respuestas distintas |
| Nodos unificados | 4.446 (1.512 glosario + 2.934 comunidad) en 12,1 MB | Generado por `scripts/unify-knowledge-nodes.ts` |
| Relaciones | 35.467 entradas: 18.232 `related` sin fuerza + 17.235 etiquetadas por tipo de destino (`glosario`/`comunidad`) con `strength` 2–10 | No hay predicados semánticos (`controls`, `defines`, etc.) |
| Categorías | 13 derivadas por keywords: suelo 1.689, microbiología 834, agua 761, enfermedades 731, nutrición 479, plagas 431, cultivos 424, fisiología 227, semillas 130, clima 38, sociología 7, agroforestería 4, ganadería 1 | No es una taxonomía editorial; es un `if` sobre tags |
| Rutas del glosario | ~300 valores distintos de `route.name`; 941 bajo “Fundamentos”; decenas de casi-duplicados | Evidencia de que la taxonomía hay que normalizarla, no solo declararla |
| Tags | 4.385 únicos para 4.446 nodos; los más frecuentes son genéricos (`suelo` 985, `básico` 959, `fundamentos` 941, `intermedio` 485) | Un vocabulario de 500 tags exige mapeo, no solo un archivo |
| Multimedia | 0 videos, 0 audios; `public/` solo tiene 4 PNG, 1 JPG, 2 TXT | La fase de media es greenfield |

### 3.2 Pipeline y consumidores

| Componente | Estado real |
|---|---|
| RAG | 5.492 chunks, 768d (`Xenova/bge-base-en-v1.5`), híbrido 0.5/0.5 en español y 0.8/0.2 en inglés, sin boosting, reranker opt-in, umbral 0.3 |
| Vector store | ChromaDB opcional; en este equipo corre en fallback JSON (`rag_data/vectors.json`) |
| Chunking | `chunkText(text, maxLength = 600)`; ids `course__`, `course32__`, `bib__`, `rec__`, `mito__`, `pilar__`, `kn__`, `auto__`, `hero` |
| Grafo del cliente | `src/core/knowledge/graph.ts` se construye en runtime desde `index-data.ts` (que lee `index.json`), no desde `knowledge-nodes.json` |
| Cobertura del grafo del cliente | ≈1.590 nodos: 41 cursos + 10 documentos + recetas + 1.512 términos + pilares/mitos/casos/números. **No incluye las 2.934 Q&A** porque `community-posts.community_posts` está vacío, ni los subtemas (`SUBTEMAS = {}` hardcodeado) |
| Búsqueda del servidor | `/api/knowledge/search` usa el knowledge engine (markdown + RAG); `/api/search/unified` es la fachada que consume la UI del header y normaliza el resultado |
| Tests | 247/247; solo 3 suites `.data.test.ts` (golden, integridad del grafo, consistencia TAZ) |
| Dependencias | `zod` 4 ya instalado; no hay `gray-matter` ni `glob` |
| Documentación | 10 ADR + 2 auditorías; no existe `docs/knowledge-architecture/` |

### 3.3 Riesgos de pipeline ya presentes

1. `scripts/unify-knowledge-nodes.ts` **sobrescribe** `knowledge-nodes.json` sin relaciones. Si alguien lo reejecuta, se pierden las 35.467 relaciones. El orden real es: unificar → `generate-relations.ts` → `enrich-graph.ts`. Ese orden no está documentado ni testeado.
2. `generate-relations.ts` y `enrich-graph.ts` crean relaciones por **solapamiento de tags/Jaccard**, no por evidencia. El campo `strength` mide coincidencia léxica, no fuerza semántica.
3. El grafo del cliente y el RAG del servidor tienen **coberturas distintas**. Una consulta puede encontrar una Q&A por `/api/rag/search` y no por el buscador del cliente.
4. `index.json` contiene datasets inline duplicados (`pilares_json`, `mitos_json`, `recetas`, `casos_exito`, `biblioteca`, `glosario`) y también existen `mitos.json`, `pilares.json`, `numeros-clave.json`, `hero.json`. No hay un dueño canónico claro.

---

## 4. Brechas críticas que ambos planes no cubren

| Brecha | Impacto | Prioridad |
|---|---|---|
| Dos pilas de conocimiento (cliente vs. servidor) con coberturas distintas | TERRA responde distinto según el punto de entrada; las 2.934 Q&A no existen para el grafo del cliente | P0 |
| `unify-knowledge-nodes.ts` destruye relaciones al reejecutarse | Pérdida silenciosa de 35k relaciones | P0 |
| Relaciones “semánticas” fabricadas por tags | El plan de DeepSeek convertiría `strength` en `defines`/`controls`, consolidando el error | P0 |
| Taxonomía real inexistente: 300 rutas y 4.385 tags sin normalizar | Cualquier validación estricta fallará masivamente | P0 |
| Duplicados de comunidad en origen (465 filas) | Ruido en RAG y en el grafo; hoy se mitiga solo al mostrar resultados | P1 |
| Sin respaldo/rollback más allá de git | Un script mal ejecutado puede reescribir 12 MB de datos | P0 |
| ChromaDB no disponible y sin `GEMINI_API_KEY` | Las puertas de regresión RAG deben correr en fallback JSON y modo offline | P1 |
| Sin media real | La fase 3 de DeepSeek no tiene insumos; 1 semana es irreal | P2 |

---

## 5. Factibilidad por bloque

Escala: **Alta** = se puede hacer con el stack actual y riesgo controlado; **Media** = requiere curaduría o decisiones editoriales; **Baja** = dependencia externa o insumos inexistentes.

| Bloque | Factibilidad | Esfuerzo estimado | Riesgo principal |
|---|---|---|---|
| Auditoría e inventario | Alta | 2–3 días | Bajo: solo lectura y scripts |
| Fuente canónica + esquemas Zod | Alta | 3–5 días | Definir dueño por colección sin romper consumidores |
| Validación en CI + tests de integridad | Alta | 3–5 días | Que la validación estricta falle por datos sucios |
| Taxonomía de áreas/categorías | Media | 1–2 semanas | Inventar 15 áreas con categorías vacías (ganadería tiene 1 nodo) |
| Vocabulario de tags/alias | Media | 1–2 semanas | 4.385 tags; el mapeo es el trabajo, no el archivo |
| Capa de temas (topic pages) | Media-alta | 2–3 semanas | Calidad editorial; no crear 4.446 páginas, sino 200–400 |
| Relaciones tipadas | Media | 1 semana | Inferencia automática insegura; curar pocas y marcar el resto como `candidate` |
| Búsqueda facetada | Alta | 3–5 días | Normalizar metadatos antes de filtrar |
| Ingesta y revisión editorial | Media | 1 semana | Sin equipo editorial, el flujo es burocracia |
| Multimedia (schema + transcripción + citas + UI) | Baja | 3–4 semanas | No hay media; derechos, almacenamiento y Whisper son un proyecto aparte |
| Migración y rollback | Alta | 1 semana | Debe ser aditiva y con flag, no big-bang |
| Regresión RAG | Alta | 2–3 días | Reindexar cuesta ~20 min y Chroma no está disponible aquí |

**Conclusión de factibilidad:** P0+P1 es viable en 6–10 semanas. Multimedia debe
quedar fuera del primer corte. La taxonomía debe empezar por lo que los datos
ya demuestran (10–12 áreas, ~30 categorías, ~200 alias), no por un árbol ideal
de 15 áreas y 500 tags.

---

## 6. Arquitectura recomendada (adaptación pragmática de Wikipedia)

Wikipedia funciona por cuatro cosas, en este orden: **una página por entidad
relevante**, **redirecciones/sinónimos**, **citas** e **historial**. El árbol de
categorías es secundario. Trasladado a este repo:

### Capa 1 — Registros canónicos (existen, hay que declararlos)

| Colección | Dueño canónico | Formato |
|---|---|---|
| Términos | `library/metadata/glosario-enriquecido-completo.json` | JSON (1.512) |
| Q&A comunidad | `library/metadata/comunidad-qa.json` | JSON (2.934) |
| Catálogo editorial | `library/metadata/index.json` + frontmatter de `library/content/**/*.md` | JSON + YAML |
| Recursos multimedia | `library/metadata/media-manifest.json` (cuando existan) | JSON |

Regla: `knowledge-nodes.json`, el grafo del cliente, los chunks y los vectores
son **derivados**. Nunca se editan a mano y siempre se pueden reconstruir.

### Capa 2 — Vocabulario controlado (nuevo, pequeño)

```
library/taxonomy/
├── areas.json          # 10–12 áreas reales, derivadas de _categories + rutas
├── categories.json     # ~30 categorías, solo donde hay datos
├── aliases.json        # ~200 sinónimos/erratas (bocashi→bokashi, HMA→micorriza)
└── relations.json      # 6–8 tipos seguros, con inverso y simetría
```

No crear 500 tags de golpe. Crear `aliases.json` para los términos que hoy
rompen la búsqueda y dejar el resto como tags libres hasta que haya curaduría.

### Capa 3 — Capa de temas (el corazón “Wikipedia”)

Un tema no es un documento: es un punto de entrada que reúne recursos.

```json
{
  "id": "topic:trichoderma",
  "title": "Trichoderma",
  "aliases": ["trichoderma spp.", "trichoderma harzianum"],
  "area_id": "agri-microbiologia",
  "category_ids": ["hongos-beneficos", "control-biologico"],
  "summary": "...",
  "definition_ref": "glosario:trichoderma",
  "key_concept_ids": ["micoparasitismo", "sideroforos"],
  "resource_ids": ["course:c5", "comunidad:qa-1258", "bib:control-biologico"],
  "related_topic_ids": ["topic:fusarium", "topic:micorrizas"],
  "source_ids": [],
  "status": "published",
  "version": 1,
  "created_at": "2026-11-29",
  "updated_at": "2026-11-29"
}
```

**No generar 4.446 temas.** Generar 200–400 a partir de los términos del
glosario con más conexiones (key_concepts + ruta + Q&A vinculadas) y revisar
los 100 primeros. El resto de términos siguen siendo fichas de glosario.

### Capa 4 — Derivados y consumidores

```
temas + registros canónicos
        │
        ├── knowledge-nodes.json        (grafo servidor, regenerado)
        ├── unifiedIndex del cliente    (grafo cliente, regenerado)
        ├── chunks + embeddings + BM25  (RAG, regenerado)
        └── API/UI                       (facetas, páginas de tema, citas)
```

Regla de oro: **un solo dueño canónico por registro; todo lo demás se genera**.
Y un `manifest.json` con hashes de entrada, fecha y versión del generador.

---

## 7. Plan recomendado en 4 fases

### Fase 0 — Auditoría y red de seguridad (2–3 días)

- `scripts/audit-knowledge.ts`: inventario (rutas, tamaños, hashes, conteos),
  integridad referencial, duplicados, campos vacíos y cobertura de taxonomía.
- Tag de git `pre-knowledge-restructure` + manifiesto de hashes.
- Corregir `unify-knowledge-nodes.ts` para que no borre relaciones (o mover la
  generación de relaciones a un paso explícito e idempotente).
- Poblar `community_posts` del cliente desde `comunidad-qa.json` (o cambiar el
  cliente a `/api/knowledge/community-qa`). Es un arreglo pequeño con impacto
  medible: el buscador del cliente pasa de ~1.590 a ~4.500 nodos.
- **Puerta:** informe de auditoría aprobado. No se migra nada todavía.

### Fase 1 — Canónico + validación (1–2 semanas)

- `shared/schemas/knowledge.ts` con Zod: `Term`, `QA`, `CatalogItem`, `Topic`,
  `Relation`, `Source`, `MediaRef`. Reutilizar `zod` ya instalado.
- `library/taxonomy/{areas,categories,aliases,relations}.json` v0, derivados de
  los datos y revisados, no inventados.
- `scripts/validate-knowledge.ts` + job de CI + tests:
  - esquema válido,
  - IDs referenciados existen,
  - categorías/áreas existen,
  - duplicados de Q&A reportados (no borrados automáticamente),
  - `index.json` reconstruible desde frontmatter + datasets inline.
- **Puerta:** validación en verde sobre los datos actuales (con excepciones
  documentadas para el legado).

### Fase 2 — Capa de temas + relaciones seguras (2–3 semanas)

- Generar 200–400 temas desde el glosario (cluster por `key_concepts`, ruta y
  Q&A vinculadas). Revisión editorial de los 100 principales.
- Tipos de relación permitidos al inicio: `belongs_to`, `part_of`, `same_as`,
  `related_to` (estado `candidate`) y `supported_by` (solo si hay fuente).
- Prohibido inferir `controls`, `causes`, `defines` o `synonym_of` desde
  `strength` o solapamiento de tags. Esos tipos se curan a mano con evidencia.
- Cliente y RAG leen la capa de temas. Página/API de tema.
- **Puerta:** el benchmark RAG actual no degrada (ES 0.830 / EN 0.696) y el
  buscador del cliente encuentra las Q&A.

### Fase 3 — Facetas, procedencia y media (2–3 semanas; media opcional)

- Búsqueda facetada: área, tipo, dificultad, tipo de fuente.
- `sources[]`, licencia y estado editorial en el catálogo; citas en respuestas.
- Schema y manifiesto de media **solo cuando existan archivos**. La transcripción
  con Whisper y las citas con timestamp son un proyecto aparte.
- **Puerta:** criterios P0 de GPT (integridad, IDs trazables, índices
  reconstruibles, rollback probado).

---

## 8. Qué no hacer

- No ejecutar una migración big-bang de 5 semanas que reescriba IDs y datos.
- No crear un cuarto catálogo maestro: ya hay `index.json`,
  `knowledge-nodes.json` y el índice runtime del cliente.
- No convertir `strength` (solapamiento de tags) en `defines`/`controls`.
- No imponer 15 áreas si “ganadería” tiene 1 nodo y “economía” 7.
- No validar estrictamente 4.385 tags antes de tener alias y mapeo.
- No reindexar ni cambiar embeddings en la misma fase que la migración.
- No prometer métricas de Gemini mientras no haya `GEMINI_API_KEY`.
- No borrar duplicados de comunidad automáticamente: 80 grupos tienen respuestas
  distintas y requieren decisión editorial.
- No meter binarios de video/PDF dentro de JSON.

---

## 9. Decisiones que necesitan aprobación

1. **Alcance del primer corte:** ¿P0+P1 (canónico, taxonomía, temas, relaciones
   seguras) o también facetas? Recomendado: P0+P1 y dejar media fuera.
2. **Capa de temas:** ¿200–400 temas generados + revisión, o solo los ~100
   términos principales? Recomendado: 200–400 generados, 100 revisados.
3. **Taxonomía:** ¿10–12 áreas derivadas de los datos o las 15 de GPT?
   Recomendado: 10–12, ampliables.
4. **Relaciones:** ¿solo tipos seguros + `candidate`, o curación manual de un
   subconjunto? Recomendado: tipos seguros + curación de 100–200 relaciones.
5. **Compatibilidad:** ¿mantener `index.json` y `knowledge-nodes.json` como
   fachadas generadas durante la transición? Recomendado: sí, con flag.

---

## 10. Conclusión

El objetivo de los dos documentos es válido: pasar de un almacén por formatos a
una enciclopedia agrícola con temas, relaciones y procedencia. La buena noticia
es que la materia prima ya existe (1.512 términos, 2.934 Q&A, 72 ítems de
catálogo, 71 Markdown con frontmatter) y el stack no necesita dependencias
nuevas para empezar.

El trabajo real no es escribir el árbol de 15 áreas: es **normalizar lo que ya
hay**, **declarar un dueño canónico por colección**, **generar una capa de temas
pequeña y útil**, y **no romper el RAG** que acaba de medirse en 0.830 / 0.696.
Con ese orden, la arquitectura tipo Wikipedia es factible y aporta valor desde
la Fase 0; sin ese orden, se corre el riesgo de crear una taxonomía paralela que
nadie consume y de perder las relaciones existentes en el primer script.
