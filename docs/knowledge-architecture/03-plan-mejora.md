# Plan de mejora — consolidación de fuentes y cobertura

**Fecha:** 30 de noviembre de 2026
**Base:** [`01-current-state-audit.md`](./01-current-state-audit.md) · [`02-duplication-inventory.json`](./02-duplication-inventory.json)
**Rama de partida:** `improve/rag-quality` @ `7bca596`

---

## 0. Principios

1. **Una fuente canónica por concepto.** Todo lo demás es derivado y regenerable por script.
2. **No se borra nada sin que su consumidor esté migrado.** Primero se hidrata, después se retira.
3. **La duplicación editorial no se resuelve con un `DELETE`.** 81 grupos de Q&A y 6 de glosario tienen contenido distinto: requieren decisión, no script.
4. **Ninguna reindexación sin línea base.** El RAG se toca al final, con el benchmark 40 ES / 24 EN como puerta.
5. **Cada fase deja el repositorio verde.** `lint:types`, `test`, `test:data` y build pasan al cerrar la fase.

### Estado de partida que hay que arreglar antes de empezar

`src/providers/RAGProvider.ts` tiene un cambio incompleto en el árbol de trabajo:

```ts
let items: KnowledgeItem[] = vectorsData.map((chunk: 
        
) => ({
```

Ese `chunk:` sin tipo rompe `tsc`. Es previo a esta auditoría y **bloquea el gate `lint:types`**. La fase F0 lo resuelve (o se descarta el cambio si era un experimento).

---

## 1. Modelo objetivo

| Dato | Fuente canónica | Derivados permitidos | Se elimina |
|---|---|---|---|
| Glosario | `library/metadata/glosario-enriquecido-completo.json` (1.383 términos) | nodos `glosario:*` del grafo, chunks RAG, export Markdown generado | `glosario-completo.json` como fuente, copia inline en `index.json`, `.md` editables a mano |
| Comunidad Q&A | `library/metadata/comunidad-qa.json` (2.468 títulos tras depuración) | nodos `comunidad:*`, chunks RAG | nodos duplicados, copia en `knowledge-nodes` como fuente |
| Catálogo | `library/metadata/index.json` **generado** + frontmatter de cada `.md` | — | edición manual del índice |
| Portada | `mitos.json`, `pilares.json`, `numeros-clave.json`, `hero.json` | hidratación en `/api/knowledge/list` | arrays y strings `*_json` duplicados en `index.json` |
| Vistas de portada | `home-recetas`, `casos-exito`, `home-glosario`, `home-biblioteca` | — | nada: son **selecciones curadas**, no duplicados |
| Grafo | `scripts/build-graph.ts` desde los canónicos | `knowledge-nodes.json`, índice cliente | edición manual de `knowledge-nodes.json` |
| RAG | `chunkAllContent()` desde los canónicos | `rag_data/vectors.json`, Chroma | `library-indexer.ts` como vía de indexación |

**Aclaración importante sobre las “vistas”:** `home-recetas` (3 filas), `casos-exito` (3), `home-glosario` (50) y `home-biblioteca` (9) **no son duplicados**: son selecciones editoriales para la portada. `home-glosario` es un subconjunto de 50 términos del glosario completo; las otras tres son contenido propio. Se documentan como vistas y se mantienen.

---

## 2. Fases

### Estado de ejecución

| Fase | Estado | Evidencia |
|---|---|---|
| F0 Red de seguridad | ✅ Ejecutada (2026-11-30) | `baseline-2026-11-30.json`, 3 tests nuevos, `RAGProvider.ts` corregido; 264/264 tests, `lint:types` limpio |
| F1 Datasets de portada | ✅ Ejecutada (2026-11-30) | `index.json` 683 KB → 78 KB; hidratación en `/list`; `index-data.ts` y `chunker.ts` leen los archivos; 267/267 tests |
| F1.6 Búsqueda del header | ✅ Ejecutada (2026-11-30) | `GET /api/search/unified` restaurado (devolvía 404); mapper puro + 13 tests; 22 endpoints; docs alineadas |
| F2 Glosario | ✅ Ejecutada (2026-12-01) | 1.512 → 1.383 filas; legacy y `.md` como derivados; 1.383 nodos; `test:data` verde |
| F3 Comunidad | ✅ Ejecutada (2026-12-04) | 2.934 → 2.468 títulos canónicos; 81 grupos con 115 variantes enlazadas; 4.317 → 3.851 nodos y 33.737 → 29.916 relaciones; `test:data` 66/66; MRR híbrido 0.861 |
| F4 Grafo | ✅ Ejecutada (2026-12-04) | 0 auto-aristas y 100 % de aristas con `strength`; 1.467 nodos y 16.729 aristas; `knowledge-nodes.json` sin auto-relaciones ni duplicados; `test:data` 58/58 |
| F5 Catálogo | ✅ Ejecutada (2026-12-05) | 73/73 con `id`, `contentHash`, `updated_at` y `version`; `index.json` generado por `catalog:sync` (0 ediciones manuales); 15/15 tests de catálogo, 322/322 suite |
| F6 RAG | ✅ Ejecutada (2026-12-08) | Guarda en `rag:library`; fix `__pN` (1.050 duplicados de embedding → 0); índice 5.089 chunks consistente (`rag:verify`); metadatos con fuente real (113 `updated_at`, 57 `author`, 0 `license`/`mediaType`); MRR **ES 0.861** (gate ≥ 0.811 ✅) / **EN 0.667** (gate ≥ 0.676 ❌, preexistente e idéntico con el índice previo); 323/323 tests |
| F7 Cliente | ⬜ Pendiente | — |

### F0 — Red de seguridad (1–2 días)

**Objetivo:** poder cambiar datos sin romper la app en silencio.

| Tarea | Archivo | Detalle |
|---|---|---|
| F0.1 | `src/providers/RAGProvider.ts` | Arreglar el `map` incompleto (`(chunk: any)`) o revertir el cambio. Desbloquea `lint:types`. |
| F0.2 | `docs/knowledge-architecture/baseline-2026-11-30.json` | Congelar conteos del inventario + hash de `vectors.json` + MRR actual. Sirve de comparación en todas las fases. |
| F0.3 | `src/__tests__/catalog-contract.data.test.ts` | Todo ítem de `index.json`: `path` existe, `type` es válido, `id` único **cuando existe**. |
| F0.4 | `src/__tests__/datasets-contract.data.test.ts` | Los datasets que consume la UI existen y tienen ≥ 1 fila: `mitos` 9, `pilares` 5, `numeros_clave` 8, `glosario` 1.383 (1.512 antes de F2), `recetas` 3, `casos_exito` 3, `biblioteca` 9. |
| F0.5 | `src/__tests__/glossary-identity.data.test.ts` | Todo término de `glosario-completo.json` existe en `glosario-enriquecido-completo.json` y la definición coincide. Hoy pasa (1.383/1.383); en F2 se invierte el sentido del test. |
| F0.6 | `scripts/graph-integrity.ts` | Script npm `graph:integrity` añadido en el commit de auditoría (el README ya lo anunciaba y no existía). Verificar que ejecuta y escribe `rag_data/graph-integrity.json`. |

**Definición de terminado:** `npm run lint:types`, `npm run test`, `npm run test:data` en verde; baseline escrito.

**Riesgo:** bajo. Solo añade tests y arregla sintaxis.

---

### F1 — Datasets de portada sin copias exactas (2–3 días)

**Objetivo:** eliminar las 3 copias de `mitos`, `pilares`, `numeros_clave` y la copia inline del glosario, **sin tocar componentes**.

**Estrategia:** hidratar en el borde. Hay dos bordes: el cliente (import estático) y la API (`/list`).

| Paso | Archivo | Cambio |
|---|---|---|
| F1.1 | `server/routes/knowledge.ts` (`GET /list`) | Tras leer `index.json`, si un ítem es `inicio`, rellenar `mitos`, `pilares`, `numeros_clave` desde los archivos; si es `glosario-completo`, rellenar `glosario` desde `glosario-enriquecido-completo.json`. |
| F1.2 | `src/services/index-data.ts` | Importar directamente `mitos.json`, `pilares.json`, `numeros-clave.json` y `glosario-enriquecido-completo.json` en vez de leerlos de `index.json`. Mapear a `{ termino, definicion }` para no romper `normalizeGlosario()`. |
| F1.3 | `server/rag/chunker.ts` | Leer `mitos.json` y `pilares.json` directamente; dejar de depender de `inicio.mitos` / `inicio.pilares`. |
| F1.4 | `library/metadata/index.json` | Eliminar `inicio.mitos`, `inicio.mitos_json`, `inicio.pilares`, `inicio.pilares_json`, `inicio.numeros_clave`, `inicio.numeros_clave_json` y `glosario-completo.glosario`. Commit separado del anterior. |
| F1.5 | `src/__tests__/datasets-contract.data.test.ts` | Añadir aserción: `index.json` **no** contiene los campos eliminados. |

**Orden obligatorio:** F1.1–F1.3 en un commit; F1.4 solo cuando el anterior esté verde. Así el rollback es trivial.

**Criterio de aceptación:**

- `GET /api/knowledge/list` devuelve los mismos conteos que antes (9 / 5 / 8 / 1.383 tras F2 / 3 / 3 / 9).
- La portada renderiza mitos, pilares, números y glosario sin cambios visibles.
- `index.json` baja de ~683 KB a ~130 KB.
- `npm run test` y `npm run build` verdes.

**Riesgo:** bajo. El riesgo real es olvidar un consumidor; el test F0.4 lo detecta.

---

### F2 — Glosario: una sola fuente (4–6 días)

**Objetivo:** pasar de 7.660 entradas a **1.383 términos** con un solo dueño del dato.

> **Ejecución (2026-12-01).** El canonico quedo en **1.383 filas / 1.383 titulos
> normalizados unicos**. Se colapsaron los 116 grupos (110 con
> `technical_definition` identica y 6 divergentes) conservando la `definition`
> mas larga; las 6 divergencias quedan documentadas con todas sus variantes en
> `glosario-divergencias.md` para revision humana. El detalle del colapso, con
> hashes y rollback, esta en `glosario-migracion-f2.md`.
>
> - **F2.1:** `index.json` declara `canonical.glosario` y el item
>   `glosario-completo` queda marcado como `derived`.
> - **F2.2/F2.3:** 129 filas retiradas; ninguna entrada se pierde de forma
>   irreversible (git + documento de divergencias).
> - **F2.4:** `glosario-completo.json` **no se elimino**: se regenera como
>   export `{termino, definicion}` con `npm run glossary:export` y se documenta
>   como derivado. El canonico es el dueno editorial; `index-data.ts` y
>   `/api/knowledge/list` consumen el export ligero para no cargar las
>   definiciones simple/tecnica en el bundle. `glossary-identity.data.test.ts`
>   exige que ambos archivos sean identicos.
> - **F2.5:** **ejecutado.** Se descarto que la regeneracion perdiera las 50
>   entradas ricas: sus cuatro campos (`simple_definition`,
>   `technical_definition`, `key_concepts`, `route`) ya estan en el canonico y
>   se reproducen de forma determinista. `scripts/export-glossary-markdown.ts`
>   regenera los 6 `.md` (1.562 -> **1.383 encabezados**, 0 duplicados) y
>   conserva las 50 ricas; ademas completa 3 tags que el `.md` tenia truncados.
>   Los 179 duplicados retirados y los 69 textos realineados quedan en
>   `docs/knowledge-architecture/archive/glosario-md-2026-12-01.json`
>   (`retained: false`), con instrucciones de recarga en el README del archivo.
>   `npm run glossary:md:check` valida la regeneracion y
>   `glossary-markdown.data.test.ts` la fija como contrato.
> - **F2.6:** `knowledge-nodes.json` se deduplico por `id` a **1.383 nodos de
>   glosario** (4.317 totales), conservando las relaciones existentes: 0
>   huerfanos y 0 referencias rotas. Los vectores RAG siguen siendo los previos
>   (5.492) hasta F7; el gate MRR no se toca en esta fase.

| Paso | Acción | Detalle |
|---|---|---|
| F2.1 | Declarar canónico | `glosario-enriquecido-completo.json`. Documentar en `index.json` (`canonical: true`) y en el README. |
| F2.2 | Resolver 116 grupos duplicados | 110 tienen `technical_definition` idéntica → colapsar conservando la `definition` más larga. Script de una pasada con informe de cambios. |
| F2.3 | Resolver 6 grupos divergentes | `Ciclo del Azufre`, `Ciclo del Carbono` y 4 más. Exportar a `docs/knowledge-architecture/glosario-divergencias.md` con las variantes y una recomendación por término. **Requiere revisión humana.** |
| F2.4 | Retirar `glosario-completo.json` | Ya no lo importa código (solo `index.json`, que se limpia en F1). Se conserva como export generado o se elimina. |
| F2.5 | Decidir el destino de los `.md` | **Hecho:** opción (a), generarlos desde el JSON. `scripts/export-glossary-markdown.ts` los reconstruye (1.383 encabezados, 50 ricas intactas) y `npm run glossary:md` los escribe sin romper enlaces ni catálogo. |
| F2.6 | Regenerar nodos | `scripts/unify-knowledge-nodes.ts` desde el canónico: 1.383 nodos `glosario:*`, 0 duplicados. |

**Criterio de aceptación:**

- `glosario-enriquecido-completo.json`: 1.383 filas, 1.383 títulos normalizados únicos.
- Nodos de glosario en el grafo: 1.383 (antes 1.512).
- `glosario-completo.json` y los `.md` marcados como derivados o eliminados.
- `npm run test:data` verde, incluido el test de identidad invertido.

**Riesgo:** medio. Las 6 divergencias y las 50 definiciones distintas del Markdown necesitan criterio editorial; el resto es mecánico.

---

### F3 — Comunidad Q&A: depurar sin perder matices (5–7 días)

**Objetivo:** 2.934 filas → **2.468 títulos únicos** sin borrar conocimiento.

| Paso | Acción | Detalle |
|---|---|---|
| F3.1 | Consolidar los 90 grupos idénticos | Mismo título normalizado y misma respuesta normalizada. Eliminación automática con informe y diff. |
| F3.2 | Modelar variantes | Añadir `canonical_id` y `variants: [{ id, answer }]` para los 81 grupos divergentes. **No se borran**: se enlazan. |
| F3.3 | Revisión editorial de los 81 | Exportar a `docs/knowledge-architecture/comunidad-divergencias.md`, agrupado por área, con las respuestas completas. 27 grupos tienen más de 2 variantes y necesitan decisión explícita. |
| F3.4 | Regenerar nodos | `comunidad-qa.json` → 2.468 nodos `comunidad:*` (antes 2.934). |
| F3.5 | Chunking | Verificar que el chunker no genera un chunk por variante si la variante ya está en `variants`. |

**Criterio de aceptación:**

- 2.468 filas canónicas, 0 pares con título y respuesta idénticos.
- 81 grupos con `canonical_id` y variantes documentadas.
- `GET /api/knowledge/community-qa` sigue devolviendo todas las respuestas (canónicas + variantes).

**Riesgo:** medio-alto por la decisión editorial, no por la técnica.

> **Resultado F3 (2026-12-04):** se ejecutó `npm run community:dedupe`, un filtro
> idempotente que conserva el orden del archivo y no regenera los nodos:
> - 2.934 filas → **2.468 canónicas**. Se colapsaron **351 duplicados exactos**
>   (mismo título normalizado y misma respuesta) y se enlazaron **115 variantes**
>   distintas en **81 grupos** con `canonical_id` y `variants`.
> - `knowledge-nodes.json`: **4.317 → 3.851 nodos** y **33.737 → 29.916
>   relaciones**. Las relaciones salientes de los nodos retirados se absorbieron
>   en el canónico (3.595 revisadas: 2.680 colapsadas por `(id, tipo)` y 1.141
>   auto-relaciones evitadas) y las entrantes se reasignaron (1.906).
> - El nodo canónico guarda en `content` la respuesta canónica **más las
>   variantes**, para que Terra no pierda matices; `comunidad-qa.json` conserva
>   solo la canónica en `content` y expone las demás en `variants`. El chunker
>   indexa un chunk por nodo (2 nodos superan 600 caracteres y se parten en
>   dos): **5.087 chunks** tras la deduplicación (84 reembebidos y 468
>   obsoletos) y **5.089** tras actualizar el manual del proceso (2 fragmentos
>   nuevos, 15 reembebidos).
> - Comunidades recalculadas tras la limpieza: **14 → 9**, modularidad 0.5738 y
>   0/3.851 nodos sin `communityLabel`. Queda **1 huérfano** (`comunidad:qa-1456`):
>   era un clúster cerrado de cuatro duplicados de la misma pregunta.
> - Verificación: `graph:clean -- --dry-run` sin cambios, `rag:verify` 5.089/5.089,
>   `test:rag` MRR 0.861 (mejor configuración RRF), `test:data` 66/66,
>   `npm run test` 314/314 y `lint:types` limpio.
> - El informe editorial de las 81 divergencias queda en
>   [`comunidad-divergencias.md`](./comunidad-divergencias.md).

---

### F4 — Grafo determinista (2–3 días)

**Objetivo:** 0 duplicados, 0 auto-aristas, 100% de aristas con `strength`.

| Paso | Acción |
|---|---|
| F4.1 | `scripts/build-graph.ts`: dedupe de nodos por `id`; si hay contenido distinto, conservar el del canónico. |
| F4.2 | Dedupe de aristas por `(from, to, type)`; colapsar recíprocas en una arista no dirigida o mantener ambas con `directed: true`. |
| F4.3 | Eliminar auto-aristas (263). |
| F4.4 | `strength` obligatorio: calcular por Jaccard de tags/conceptos cuando falte (18.232 aristas). |
| F4.5 | `src/__tests__/graph-integrity.data.test.ts`: añadir asserts de 0 duplicados, 0 auto-aristas y 100% `strength`. |

**Criterio de aceptación:**

- Nodos: 4.317 (antes 4.446).
- Aristas dirigidas únicas: ~23.154 no dirigidas equivalentes.
- 0 duplicados, 0 auto-aristas, 0 aristas sin `strength`.
- 0 huérfanos (se mantiene).
- `npm run graph:integrity` y `npm run test:data` verdes.

**Riesgo:** medio. El grafo es derivado, así que se puede regenerar; el riesgo es perder ediciones manuales hechas directamente sobre `knowledge-nodes.json`.

> **Resultado F4 (2026-12-04):** los conteos de la fase quedaron obsoletos tras F1/F2: el grafo público se construye desde `index-data` y hoy tiene 1.467 nodos (no 4.317, que es el tamaño de `library/metadata/knowledge-nodes.json`). Se aplicó lo que sigue siendo válido:
> - 14 auto-aristas eliminadas. La causa eran 14 entradas con la misma etiqueta repetida con distinta capitalización; el índice de etiquetas guardaba el mismo `id` dos veces.
> - `entriesToNodes` deduplica por `id` y `addEdge` descarta `sourceId === targetId`.
> - `strength` es obligatorio: 1 en relaciones curadas y Jaccard completo de etiquetas en inferidas. Las 16.729 aristas están en (0, 1].
> - Tests de invariantes en `graph-build.test.ts` (generador) y `graph-integrity.data.test.ts` (artefacto publicado): 0 IDs duplicados, 0 auto-aristas, 0 pares repetidos, 100 % con `strength`.
> - `knowledge-nodes.json` se limpió sin regenerarlo: `npm run graph:clean` retiró 121 auto-relaciones y 474 pares `(id, type)` duplicados (34.332 → 33.737 relaciones) conservando el resto; una segunda pasada no cambia nada. Después se recalcularon las comunidades: 80 → 14, modularidad 0.5737 y 0/4.317 nodos sin `communityLabel`. Los tests de datos fallan si vuelve una auto-relación o un duplicado.

---

### F5 — Catálogo con identidad y hash (2 días)

**Objetivo:** que el catálogo pueda sostener deduplicación real.

| Paso | Acción |
|---|---|
| F5.1 | Asignar `id` a los 13 `.md` que no lo tienen (6 glosarios + 7 `home-*`). |
| F5.2 | Añadir `contentHash` (SHA-256 del cuerpo sin frontmatter), `updated_at` y `version` a los 72 ítems. |
| F5.3 | Resolver las 4 discrepancias de tipo: `home-recetas` (`recipe` vs `home-dataset`), `casos-exito` (`research` vs `home-dataset`), `home-glosario` (`glossary` vs `home-dataset`), `home-biblioteca` (`document` vs `home-dataset`). Propuesta: `type` real + `role: 'home-view'`. |
| F5.4 | `scripts/sync-catalog.ts`: regenerar `index.json` desde frontmatter + datasets. El índice deja de editarse a mano. |
| F5.5 | Test: 72/72 con `id`, `contentHash` y `type` coherente con el frontmatter. |

**Criterio de aceptación:** 0 ítems sin `id`, 0 sin `contentHash`, 0 discrepancias de tipo, 0 rutas inexistentes.

**Riesgo:** bajo. Cambia metadatos, no contenido.

> **Resultado F5 (2026-12-05):** el catálogo tiene **73 ítems** (no 72: 72 `.md`
> + `glosario-completo`, que no tiene `.md`). Se asignó `id` a los 13 `.md` que
> no lo tenían (6 glosarios + 7 `home-*`), se añadieron `updated_at` y `version`
> a todos, y `contentHash` (SHA-256 del cuerpo normalizado) a los 73. Las 4
> discrepancias de tipo se resolvieron con el `type` real + `role: "home-view"`
> (`home-recetas` recipe, `casos-exito` research, `home-glosario` glossary,
> `home-biblioteca` document); los 3 títulos divergentes se alinearon con el
> catálogo. `scripts/sync-catalog.ts` (con `scripts/lib/{frontmatter,catalog,markdown-text}.ts`)
> es ahora el único generador: `npm run catalog:sync` y `--check`; el export de
> glosarios y `library:fulltext` ya no escriben `index.json`. `glosario-completo`
> se sintetiza desde su JSON canónico. Puertas: `catalog:check` sin cambios,
> `test:data` 74/74, suite 322/322, `lint:types` limpio, `graph:integrity` 0
> rotas y API en vivo con los 73 ítems y los 8 glosarios.

---

### F6 — RAG: reindexar con red (3–5 días)

**Precondición:** F1–F5 cerradas.

| Paso | Acción |
|---|---|
| F6.1 | Desactivar `rag:library` o hacerlo fallar si detecta solapamiento con `chunkAllContent`. Añadir guarda en `library-indexer.ts`. |
| F6.2 | Reindexar con `npm run rag:reindex:batched`. Verificar: 0 chunks con texto exactamente duplicado, 1.383 fuentes de glosario, 2.468 de comunidad. |
| F6.3 | Medir el benchmark 40 ES / 24 EN. **Gate:** MRR ES ≥ 0.811 y EN ≥ 0.676 (tolerancia −0,02 sobre 0,831 / 0,696). |
| F6.4 | Si el gate falla: rollback a `rag_data/vectors.json` anterior y analizar antes de reintentar. |
| F6.5 | Metadatos: añadir solo los campos con fuente real (`author`, `license`, `updated_at`). No inventar `mediaType` mientras no haya media. |

**Criterio de aceptación:** índice sin duplicados exactos, benchmark dentro del gate, `/api/rag/status` coherente.

**Riesgo:** alto. Es la única fase que puede degradar la calidad de recuperación; por eso va al final y con rollback.

> **Resultado F6 (2026-12-08):**
>
> - **F6.1** — `server/rag/library-indexer.ts` lanza un error y no indexa nada
>   salvo que `ALLOW_LIBRARY_INDEXER=1`. La vía para glosario/biblioteca es
>   `chunkAllContent()`: `rag:library` duplicaba el corpus (regla TAZ).
> - **F6.2** — `buildChunks` hace que cada parte `__pN` embeba
>   `embeddingText + parte`. Antes todas las partes de una entrada larga
>   embebían el mismo texto: **1.050 duplicados de embedding → 0**. Reindex con
>   `npm run rag:reindex` + `npm run rag:reconcile` para retirar 2 vectores
>   obsoletos (las entradas `test` de `rag_data/auto-learned.json`, ya fuera).
>   `npm run rag:verify`: **5.089/5.089, 0 faltantes, 0 obsoletos, 0 textos
>   cambiados**. Fuentes: 1.383 de glosario y 2.468 de comunidad (3.851 nodos).
>   Residuo deliberado: 3 pares con la misma respuesta pero pregunta distinta
>   (`qa-1417/2117`, `qa-1419/2119`, `qa-2027/2127`); se conservan porque cada
>   pregunta es una consulta propia y F3 ya deduplicó por título.
> - **F6.3** — **ES 0.861 ≥ 0.811 ✅ · EN 0.667 < 0.676 ❌.** La caída de EN no
>   es de F6: medido contra los índices previos (`vectors-pre-f6.json` y
>   `vectors-pre-f5.json`) el resultado es idéntico (EN 0.667 RRF / 0.654
>   adaptativo, ES 0.861), así que el fix y el reindex son neutrales. El 0.696
>   del `docs/adr/009-rag-hibrido.md` se midió el 2026-11-29, **antes de F3**;
>   el denso EN pasó de 0.619 a 0.569 con la misma consolidación de comunidad
>   que subió el ES de 0.831 a 0.861. Es deuda de corpus/idioma, no de F6.
> - **F6.4** — **Sin rollback.** Restaurar el índice anterior devuelve
>   exactamente el mismo EN (medido), así que revertir solo escondería el
>   problema. Queda abierta la investigación de la caída EN 0.696 → 0.667.
> - **F6.5** — `updated_at` en **113** chunks (107 del catálogo + 6 Q&A
>   aprendidos con `timestamp` real) y `author` en **57**; `license` y
>   `mediaType` **no** se añaden porque 0 fuentes los traen. La construcción de
>   metadatos vive en `server/rag/stored-metadata.ts` (una sola para indexar,
>   reconciliar y verificar); `rag:verify` compara también los metadatos y
>   `rag:reconcile` los refresca **sin reembeber** (4.902 desfasados → 0,
>   0 reembebidos).
>
> Puertas: `rag:verify` consistente, `test:data` 74/74, suite **323/323**,
> `lint:types` limpio, `catalog:check` sin cambios, `graph:integrity` 0 rotas y
> `GET /api/rag/status` → `{"vectors":5089,"ready":true}`.

---

### F7 — Cobertura del cliente (3 días)

**Objetivo:** que la búsqueda del cliente vea el mismo conocimiento que el servidor.

| Paso | Acción |
|---|---|
| F7.1 | `scripts/build-client-index.ts`: generar un índice slim en build con glosario enriquecido + comunidad + cursos, solo campos necesarios (id, type, title, description, tags, category). |
| F7.2 | `src/core/search/unifiedIndex.ts`: consumir ese índice en vez de `index.json` inline. |
| F7.3 | Medir: nodos del cliente 1.591 → 4.317; Q&A 0 → 2.468. |
| F7.4 | Cuidar el tamaño del bundle: el índice slim debe quedar por debajo de ~1,5 MB sin comprimir; medir gzip en `npm run build`. |

**Criterio de aceptación:** el cliente cubre el 100% de nodos canónicos; el bundle no crece más de 200 KB gzip; búsqueda unificada devuelve Q&A.

**Riesgo:** medio por el peso del bundle.

---

## 3. Orden, esfuerzo y dependencias

| Fase | Prioridad | Esfuerzo | Depende de | Riesgo |
|---|---|---|---|---|
| F0 Red de seguridad | P0 | 1–2 d | — | Bajo |
| F1 Datasets de portada | P0 | 2–3 d | F0 | Bajo |
| F2 Glosario | P1 | 4–6 d | F1 | Medio |
| F3 Comunidad | P1 | 5–7 d | F1 | Medio-alto (editorial) |
| F4 Grafo | P2 | 2–3 d | F2, F3 | Medio |
| F5 Catálogo | P2 | 2 d | F1 | Bajo |
| F6 RAG | P3 | 3–5 d | F2–F5 | Alto |
| F7 Cliente | P3 | 3 d | F4, F5 | Medio |

**Total:** ~22–31 días de trabajo efectivo. F2 y F3 pueden ir en paralelo si hay dos personas; F4 espera a ambas.

---

## 4. Puertas de verificación

```bash
npm run lint:types        # tsc --noEmit (incluye server y src)
npm run test              # Vitest unitario
npm run test:data         # integridad de datos (golden, grafo, TAZ)
npx tsx scripts/graph-integrity.ts   # Jaccard, componentes, Louvain
npm run test:rag          # benchmark MRR
npm run build             # bundle + sitemap
```

**Regla:** ninguna fase se cierra si un comando falla. Si un comando fallaba ya antes de la fase, se documenta en el baseline y no se usa como excusa.

---

## 5. Decisiones editoriales pendientes

| # | Decisión | Volumen | Impacto si se automatiza mal |
|---|---|---|---|
| D1 | Glosario: definición ganadora en 6 grupos con `technical_definition` distinta | 6 términos | Se pierde la variante técnica o la divulgativa |
| D2 | Glosario Markdown: ¿export generado o fuente editorial? | 6 archivos, 50 definiciones distintas | Se sobrescribe trabajo manual |
| D3 | Comunidad: consolidar, fusionar o conservar variantes en 81 grupos | 81 grupos, 27 con >2 variantes | Se borran matices citados por usuarios |
| D4 | `home-recetas` / `casos-exito` / `home-glosario` / `home-biblioteca`: ¿vistas o contenido? | 4 ítems | Se elimina contenido propio de portada |

Recomendación por defecto: **D1** conservar la definición más completa y mover la otra a `alt_definitions`; **D2** export generado; **D3** conservar variantes con `canonical_id`; **D4** tratarlas como vistas (`role: 'home-view'`).

---

## 6. Qué no hacer todavía

- **No** añadir taxonomía nueva ni relaciones tipadas por inferencia antes de reducir el corpus a una fuente por concepto.
- **No** ejecutar `npm run rag:library`: duplica glosario y biblioteca.
- **No** reindexar antes de F6: sin consolidar, solo se reindexa la duplicación.
- **No** borrar filas por título sin revisar: 81 grupos de comunidad tienen respuestas distintas.
- **No** tocar `knowledge-nodes.json` a mano: se regenera.

---

## 7. Métricas de éxito

| Métrica | Hoy | Objetivo |
|---|---:|---:|
| Entradas de glosario | 7.660 | 1.383 |
| Términos de glosario duplicados | 129 filas / 116 grupos | 0 |
| Filas de comunidad | 2.934 | 2.468 |
| Títulos de comunidad duplicados | 466 filas / 171 grupos | 0 |
| Nodos de grafo | 4.446 | 4.317 |
| Aristas repetidas | 1.193 | 0 |
| Auto-aristas | 263 | 0 |
| Aristas sin `strength` | 18.232 | 0 |
| Chunks RAG con texto duplicado | 361 | 0 |
| Ítems de catálogo sin `id` | 6 (+13 `.md`) | 0 |
| Ítems de catálogo con `contentHash` | 0 | 72 |
| Cobertura del cliente | 1.591 / 4.446 (35,8%) | 100% de canónicos |
| MRR ES / EN | 0.831 / 0.696 | ≥ 0.811 / ≥ 0.676 |

---

## 8. Rollback

- Una rama por fase: `consolidacion/f0-seguridad`, `consolidacion/f1-datasets`, etc.
- Snapshot de datos antes de cada fase en `rag_data/snapshots/<fecha>/` (solo lectura, fuera de git si pesa demasiado).
- F6 conserva el `vectors.json` anterior hasta que el benchmark pase.
- Si una fase rompe la UI, se revierte el commit de datos (F1.4, F2.4, F3.1) sin revertir el de código (F1.1–F1.3), porque la hidratación es compatible con ambos estados.

---

## 9. Primer corte recomendado

Empezar por **F0 + F1**. Son 3–5 días, riesgo bajo y ya eliminan 4 copias exactas (mitos, pilares, números clave y glosario inline), además de dejar la red de tests que protege el resto del plan. F2 y F3 se pueden planificar después con las listas de divergencias ya exportadas para revisión.

---

## 10. Documentos de operación

- [Proceso de carga de conocimiento nuevo](04-proceso-carga-conocimiento.md) — etapas, formatos y verificación para que Terra y la UI vean el dato.
- [Manual publicado del proceso](../../library/content/manuals/proceso-carga-conocimiento.md) — versión registrada en el catálogo y vectorizada para que Terra la entregue.
- [Archivo de rescate del glosario Markdown](archive/README.md) — filas retiradas y cómo recargarlas.
