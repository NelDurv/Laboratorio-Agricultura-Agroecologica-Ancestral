# TAZ — Manifiesto del Sistema

> Territorio de Aprendizaje Zen — Memoria experiencial persistente
> Versión 2.6.7 · Activado: 2026-07-19 · Última actualización: 2026-12-08

---

## Proyecto activo

**Agricultura Antigua** — Plataforma web educativa de agricultura agroecológica ancestral.
Stack: React 19 + TypeScript + Vite 6 + Tailwind CSS 4 + Express 5 + ChromaDB + Xenova Transformers.

## Archivos TAZ cargados

| Archivo | Propósito |
|---------|-----------|
| `TAZ/patrones.md` | 25 patrones con scores (16 Golden) |
| `TAZ/bugs.md` | 60 bugs históricos con causas raíz y fix |
| `TAZ/arquitectura.md` | Modelo de agente, grafo de conocimiento, pipeline RAG |
| `TAZ/lecciones.md` | 27 lecciones transferibles + 6 deudas técnicas |
| `TAZ/proyectos/agricultura-antigua/contexto.md` | Stack, datos, rutas API, comandos |
| `TAZ/proyectos/agricultura-antigua/decisiones.md` | 30 decisiones arquitectónicas clave |
| `TAZ/proyectos/agricultura-antigua/metricas.md` | KPIs: 323 tests, 9.6/10 auditoría, 5.089 chunks RAG |

## Reglas esenciales para el agente

1. **Buscar por ID ≠ Buscar por texto** — `getNode(id)` para lookup exacto, `searchNodes(query)` para búsqueda semántica. No intercambiar.
2. **Un recurso, una ventana** — Si el plan ya tiene `open-panel` para un resourceId, `buildLayers()` no debe crear layer duplicada.
3. **ESM** — `"type": "module"` activo. Usar `fileURLToPath(import.meta.url)` para rutas.
4. **Operaciones pesadas fuera del handler** — Reindexar (~3863 embeddings) no debe ejecutarse dentro de un POST handler.
5. **Ante un error nuevo, documentar en TAZ** — Agregar bug a `bugs.md`, patrón a `patrones.md`, lección a `lecciones.md`.
6. **Verificar URLs de imágenes** — Antes de usar una imagen externa en un hero, confirmar HTTP 200 (la de Campus daba 404 y no se veía).
7. **Paletas temáticas por página** — Usar clases `bg-scientific-*` + variables `--color-*` en `@theme`; los selectores `:is()` comparten animaciones entre variantes.

## Avances recientes (2026-12-08) - RAG sin duplicados y con metadatos verificados (F6)

- **`rag:library` bloqueado**: `server/rag/library-indexer.ts` falla y no indexa nada salvo `ALLOW_LIBRARY_INDEXER=1`; la vía canónica es `chunkAllContent()`. Antes duplicaba glosario y biblioteca.
- **1.050 duplicados de embedding → 0**: `buildChunks` hace que cada parte `__pN` embebe `embeddingText + parte`; antes todas las partes de una entrada larga embebían el mismo resumen y el término acaparaba el top-K. Test en `rag-chunker-lazy.test.ts` que falla si dos partes comparten texto de embedding.
- **Índice consistente**: `rag:reindex` + `rag:reconcile` (retiró 2 vectores obsoletos) dejan **5.089/5.089** con 0 faltantes, 0 obsoletos y 0 textos cambiados; 1.383 fuentes de glosario y 2.468 de comunidad. Quedan 3 pares con la misma respuesta pero pregunta distinta (se conservan: cada pregunta es una consulta propia).
- **Benchmark (F6.3)**: **ES 0.861 ≥ 0.811 ✅ · EN 0.667 < 0.676 ❌**. Medido contra `vectors-pre-f6.json` y `vectors-pre-f5.json` da **0.667 también** (y ES 0.861 en los tres): F6 es neutro, la caída desde el 0.696 del ADR 009 es anterior y coincide con F3. **Sin rollback** (F6.4): habría devuelto el mismo número.
- **Metadatos con fuente real (F6.5)**: `updated_at` en **113** chunks (107 del catálogo + 6 Q&A aprendidos) y `author` en **57**; `license` y `mediaType` no se añaden (0 fuentes). `server/rag/stored-metadata.ts` es el único constructor: indexar, reconciliar y verificar usan la misma función.
- **`rag:verify` más fuerte**: compara IDs, textos **y metadatos**; `rag:reconcile` refresca los metadatos **sin reembeber** (4.902 desfasados → 0 con 0 reembebidos) y solo embebe lo que cambió de texto.
- **Verificación**: `test:data` **74/74**, suite **323/323**, `lint:types` limpio, `catalog:check` sin cambios, `graph:integrity` 0 rotas y `GET /api/rag/status` → `{"vectors":5089,"ready":true}`. **Bug 60**, **Patrón P-025**, **Lección 27** y **Decisión D-030** registrados.
- **Deuda abierta**: gate EN (0.667 vs 0.676) — investigar la caída 0.696 → 0.667 (corpus post-F3 / modelo inglés) antes de tocar pesos.

## Avances recientes (2026-12-05) - Catálogo con identidad y hash (F5)

- **73/73 con identidad**: se asignó `id` a los 13 `.md` que no lo tenían (6 glosarios + 7 `home-*`) y se añadieron `contentHash` (SHA-256 del cuerpo normalizado), `updated_at` y `version`. El catálogo sigue teniendo **73 ítems**: 72 `.md` + `glosario-completo`, que se sintetiza desde su JSON canónico.
- **Tipos alineados**: las 4 discrepancias se resolvieron con el `type` real + `role: "home-view"` (`home-recetas` recipe, `casos-exito` research, `home-glosario` glossary, `home-biblioteca` document). Los 3 títulos divergentes se alinearon con el catálogo.
- **Un solo generador**: `scripts/sync-catalog.ts` (+ `scripts/lib/{frontmatter,catalog,markdown-text}.ts`) reconstruye `index.json` desde el frontmatter y los datasets; `npm run catalog:sync` / `--check`. `export-glossary-markdown` y `sync-library-fulltext` ya no escriben el índice.
- **Contrato más fuerte**: `catalog-contract.data.test.ts` recalcula el hash, compara `id`/`type`/`title`/`updated_at`/`version` con el frontmatter y exige `role: "home-view"` en las 7 portadas; 15/15 tests.
- **Verificación**: `catalog:check` sin cambios, `test:data` **66/66**, `npm run test` **322/322**, `lint:types` limpio, `graph:integrity` 0 rotas, API con 73 ítems y 8 glosarios. **Bug 59**, **Patrón P-024**, **Lección 26** y **Decisión D-029** registrados.

## Avances recientes (2026-12-04) - Grafo determinista (F4)

- **Auto-aristas eliminadas**: 14 nodos tenían la misma etiqueta dos veces con distinta capitalización; el `tagIndex` duplicaba el ID y el par generaba `sourceId === targetId`. El grafo pasó de 16.706 a **16.729 aristas**: 14 auto-aristas menos y 37 conexiones recuperadas al no repetir etiquetas en el índice.
- **`strength` obligatorio**: las 16.729 aristas lo tienen en (0, 1]. Las curadas valen 1 y las inferidas usan el Jaccard completo de etiquetas (mediana 0.077; el valor bajo es normal cuando los nodos tienen muchas etiquetas).
- **Nodos deduplicados por `id`**: `entriesToNodes` conserva la primera entrada (orden canónico) y descarta duplicados. Hoy 1.467/1.467 IDs únicos.
- **Puerta permanente**: `graph-build.test.ts` prueba auto-aristas, Jaccard, unicidad y rango; `graph-integrity.data.test.ts` valida el artefacto publicado (0 duplicados, 0 auto-aristas, 100 % con `strength`). `test:data` 56/56.
- **Bug 56**, **Patrón P-022**, **Lección 23** y **Decisión D-026** registrados.
- **`knowledge-nodes.json` limpiado sin regenerar**: `npm run graph:clean` retiró 121 auto-relaciones y 474 duplicadas (34.332 → **33.737 relaciones**) conservando nodos, contenido y el resto de relaciones. Segunda pasada: 0 cambios.
- **Comunidades recalculadas**: 80 → **14 comunidades**, modularidad 0.574 y **0/4.317 nodos sin `communityLabel`**. El script admite `--dry-run` y `--file`.
- **Puerta nueva**: `graph-integrity.data.test.ts` falla si reaparece una auto-relación o un par duplicado por `(id, tipo)`. `test:data` **58/58**. **Bug 57**, **Lección 24** y **Decisión D-027** registrados.

## Avances recientes (2026-12-04) - Comunidad Q&A (F3)

- **2.934 filas → 2.468 canónicas**: `npm run community:dedupe` colapsó **351 duplicados exactos** y enlazó **115 respuestas distintas** en **81 grupos** con `canonical_id` y `variants`. Es idempotente: la segunda pasada reporta 0 filas a retirar.
- **Sin perder matices**: `comunidad-qa.json` guarda la respuesta canónica en `content` y las alternativas en `variants`; el nodo canónico compone en `content` la canónica + variantes para que el RAG las indexe. El chunker hace **un chunk por nodo** (2 nodos superan 600 caracteres y se parten).
- **Grafo migrado**: **4.317 → 3.851 nodos** y **33.737 → 29.916 relaciones**. Se absorbieron las relaciones salientes de los nodos retirados (3.595: 2.680 colapsadas y 1.141 auto-relaciones evitadas) y se reasignaron las entrantes (1.906).
- **Comunidades**: 14 → **9**, modularidad 0.5738 y 0/3.851 sin etiqueta. Queda **1 huérfano** (`comunidad:qa-1456`), un clúster cerrado de cuatro duplicados de la misma pregunta.
- **RAG**: **5.551 → 5.089 chunks** (84 reembebidos y 468 obsoletos por la deduplicación; 2 fragmentos nuevos y 15 reembebidos al actualizar el manual del proceso); `rag:verify` 5.089/5.089 y `test:rag` MRR **0.861** (mejor RRF, antes 0.830).
- **Verificación**: `test:data` **66/66**, `npm run test` **314/314**, `lint:types` limpio, `graph:clean -- --dry-run` sin cambios, `graph:integrity` 0 referencias rotas.
- **Informe**: `docs/knowledge-architecture/comunidad-divergencias.md` (81 grupos, agrupados por categoría). **Bug 58**, **Patrón P-023**, **Lección 25** y **Decisión D-028** registrados.

## Avances recientes (2026-12-03) - Documentos y manuales en el RAG

- **Brecha cerrada**: 10 documentos y 5 manuales tenían el cuerpo solo en el `.md`; `fullText` estaba vacío y Terra solo leía título y descripción.
- **Comando nuevo**: `npm run library:fulltext` deriva `fullText` del cuerpo, quita frontmatter/Markdown y aplana los volcados JSON de los manuales de instrumentos. `npm run library:fulltext -- --dry-run` comprueba el desfase.
- **Chunker**: indexa `type: manual` cuando tiene `fullText`; las portadas como `inicio` se omiten porque su `.md` es solo un título.
- **Índice**: 5.521 → **5.551 vectores** (53 fragmentos reembebidos, 9 obsoletos retirados y 2 altas por documentos y manuales). `rag:verify` queda en 0 faltantes, 0 obsoletos y 0 textos cambiados.
- **Verificación real**: "caldo sulfocálcico" (0.942), "pH-metro" (0.884), "bokashi" (0.933) y "riego por goteo" (0.903) devuelven el documento correcto por RAG; `/api/knowledge/ask` los cita como primera fuente. `test:data` 51/51 y MRR 0.830 sin regresión.
- **Decisión D-025** y **Lección 22** registradas.

## Avances recientes (2026-12-02) - Proceso de carga

- **Documento operativo**: `docs/knowledge-architecture/04-proceso-carga-conocimiento.md` define 11 etapas (0–10), el mapa de almacenes canónicos y derivados, los formatos por tipo de contenido y las puertas de verificación.
- **Regla fijada**: Terra solo ve lo que está en `index.json`, en `knowledge-nodes.json` o en los vectores; un `.md` sin registrar es invisible para el RAG.
- **Tres errores caros documentados**: editar derivados a mano, regenerar nodos con `unify-knowledge-nodes.ts` (pierde relaciones) y reindexar sin copia de `vectors.json`.
- **Decisión D-024** registrada en `decisiones.md`.
- **Manual publicado**: el proceso vive también en `library/content/manuals/proceso-carga-conocimiento.md` (tipo `document`, categoría Manuales), registrado en `index.json` con `fullText` y **19 chunks** vectorizados. `/api/rag/search` lo devuelve como primera fuente y `/api/knowledge/ask` lo cita en modo offline.
- **Índice reconciliado**: la auditoría comparó los 5.521 chunks canónicos con los 5.511 vectores y encontró 5 entradas obsoletas y 46 fragmentos con texto cambiado o ausente. Se retiraron las 5, se reembebieron los 46 y el índice quedó en **5.521/5.521** sin huérfanos.
- **Grafo regenerado**: `public/knowledge-graph.json` pasa a **1.463 nodos** y el manual aparece como nodo tipo `manual`.
- **Verificación**: `test:data` 50/50 y `test:rag` MRR 0.830 (mejor variante 0.855), sin regresión frente a la línea base 0.811.

## Avances recientes (2026-12-01) - F2 glosario

- **Canónico único**: `glosario-enriquecido-completo.json` pasó de 1.512 a **1.383 filas** (116 grupos colapsados, 0 duplicados). `glosario-completo.json` queda como export derivado `{termino, definicion}`.
- **Divergencias**: las 6 variantes editoriales se conservan completas en `docs/knowledge-architecture/glosario-divergencias.md` para revisión humana.
- **Grafo**: `knowledge-nodes.json` deduplicado por `id` a 1.383 nodos de glosario (4.317 totales), 0 huérfanos y 0 referencias rotas.
- **F2.5 resuelto**: los 6 `.md` del glosario se regeneran desde el canónico con `npm run glossary:md` (1.562 → **1.383 encabezados**, 50 ricas intactas y 3 tags completados). Las 179 filas retiradas quedan en `docs/knowledge-architecture/archive/glosario-md-2026-12-01.json` (`retained: false`).
- **Pendiente**: decisión editorial sobre las 6 divergencias del glosario y las 81 de comunidad (informe en `comunidad-divergencias.md`); el reindexado RAG de F7.


## Avances recientes (2026-11-29) — Relevancia del RAG por idioma

- **Diagnóstico**: el corpus es 100 % español; el modelo denso (`bge-base-en-v1.5`, 768d) y el cross-encoder son ingleses. El golden de 100 consultas estaba obsoleto (1/100 ids existentes) y el boosting por etiqueta hundía el ranking.
- **Fix**: se eliminó `applyBoosting`; `searchChunks` fusiona 30 candidatos densos + 30 léxicos con `0.5 · coseno + 0.5 · BM25` (orden y score de la misma fórmula), colapsa títulos repetidos y usa BM25 español con expansión a distancia ≤ 1 para términos raros (`bocashi` ≈ `bokashi`).
- **Medición español**: MRR 0.155 → 0.830, Hit@10 40 % → 97.5 %; «bocashi paso a paso» devuelve el protocolo (0.50) y el curso (0.46).
- **Medición inglés**: el denso acierta (MRR 0.619) pero el BM25 español lo baja a 0.486; con peso adaptativo 0.8/0.2 (`isLikelyEnglish`) vuelve a 0.696 sin tocar el español.
- **No se reindexó**: `multilingual-e5-small` dio 0.831 denso (vs 0.855) y 0.825 híbrido (vs 0.823); sin ganancia y con coste de reindexado.
- **Verificación**: `npx tsc --noEmit` limpio, **247/247 tests** (41 archivos), build 200,27 KB gzip; API real en fallback JSON (Chroma no disponible).
- **TAZ v2.4.0**: bugs 50–54, patrones P-019 a P-021, decisiones D-019 a D-021; ADR `docs/adr/009-rag-hibrido.md`.
- **Deuda abierta**: benchmark en inglés de 24 consultas (no cubre consultas mixtas); deduplicar preguntas de comunidad en origen; `/api/rag/answer` sigue offline sin `GEMINI_API_KEY`.

## Avances recientes (2026-11-22) — Revisión con consola del navegador

- **Bugs 40–49**: `/academia/:id` reventaba por leer `modules[0].id` sobre metadatos y los cursos c4–c32 no tenían lecciones. `GET /api/knowledge/courses` normaliza `academia` + `campus` y `getAcademiaCourses()` lo consume. Deep links de Campus y Biblioteca, 404 con metadatos, navbar responsive, búsqueda del grafo por palabra y guard del reranker.
- **Verificación**: `npx tsc --noEmit` limpio, **238/238 tests** (40 archivos), `npx eslint src` 0 errores (313 avisos) y build `index` 200,27 KB gzip.
- **Navegador (1000 px)**: 0 errores de consola, sin overflow, hamburguesa con 6 enlaces; `/biblioteca/protocolo-bocashi` abre el modal, `/biblioteca/no-existe` vuelve al catálogo, `/campus/suelo-vivo` → `/academia/suelo-vivo` con 4 módulos y un solo `h1`.
- **TAZ v2.3.0**: patrones P-017 (normalizar en el servidor) y P-018 (fuzzy por palabra), decisiones D-016 a D-018.
- **Deuda abierta**: relevancia del RAG del servidor (`bge-base-en-v1.5` es inglés y no se reindexó) y `/api/rag/answer` en modo offline sin `GEMINI_API_KEY`.

## Avances recientes (2026-11-19) — Etapa 6

- **Etapa 6 aplicada (calidad verificable y robustez)**: Q-18 (boundary global y por ruta con `resetKey`), N-29/Q-17 (cola con `AbortSignal` real y contadores en `useRef`), Q-13 (`feedbackStats` en estado), Q-12/Q-14 (tests de cola, memoria y `setDebounced`), H-06 (guardas SSR en `UIContext`), F-02 (toggle de layout en `AccessibilityToolbar`), N-33 (evento `engine:fallback`), N-28 (reconciliado: `appBridge` ya evita `window`), N-30 (huérfanos < 2 %), N-31 (TAZ valida versión/archivos/decisiones), N-32 (`golden-mapping` en `shared/`), Q-09 (`eslint` tras `test`), N-57 (volúmenes con nombre para Chroma/Redis) y N-48 (Louvain multinivel con modularidad real).
- **Verificación Etapa 6**: `npm run lint` 0 errores (308 avisos), **221/221 tests** (37 archivos), `test:data` 24/24, cobertura sobre umbral (31,98 % stmts) y build 199,14 KB gzip.
- **Auditoría tras la Etapa 6**: 119 entradas → **109 cerradas, 2 parciales, 6 vigentes, 2 no verificables** (P1 30/0/3/1; P2 26/2/1/1; P3 19/0/0/0; P4 34/0/2/0).
- **TAZ v2.2.0**: patrones P-015 (cancelación real) y P-016 (Louvain multinivel), bug 39, lecciones 17–18 y decisión D-015.
- **Fuera de alcance**: N-66 (streaming SSR) requiere un servidor SSR real y D-02 (deploy) requiere infraestructura externa; ambos quedan documentados.

## Avances recientes (2026-11-18) — Etapa 5

- **Etapa 5 aplicada (deuda residual P1/P3/P4)**: B-05 (`server/rag/telemetry.ts` + `activateFallback`; una `query` caída ya no devuelve 500), N-39 (carga memoizada de la biblioteca y `clearLibraryCache`), N-43/N-44 (reranker con import dinámico, timeout de 15 s y scores validados), N-47/D-14 (`finally` en spans y cabeceras de traza opt-in), N-49/N-50 (`graph-serialize.ts` sin `Set` y reporte único), D-12 (`LOG_FILE` + rotación), D-08 (`rag-eval` 60 min), F-09/N-10 (`motion.ts`, media query y CSS sin duplicados).
- **Reconciliados como cerrados** N-15, D-07 y D-15: el código ya cumplía (Suspense sobre `Outlet`, Playwright sin `sleep`, reporter `list` + `html` en CI).
- **Verificación Etapa 5**: `npm run lint` 0 errores (309 avisos), **186/186 tests** (32 archivos), `test:data` 20/20, cobertura 29,77 % stmts / 31,15 % lines, build `index` 198,75 KB gzip.
- **Auditoría tras la Etapa 5**: 119 entradas → **93 cerradas, 3 parciales, 21 vigentes, 2 no verificables** (P1 28/0/5/1; P2 14/2/13/1; P3 18/1/0/0; P4 33/0/3/0).
- **TAZ v2.1.0**: patrón P-014 (degradación observable), bugs 35–38, lección 16 y decisión D-014.

## Avances recientes (2026-11-18) — Etapa 4

- **Etapa 4 aplicada (RAG, SEO y operación)**: N-37/N-38 (`server/rag/timeout.ts` con `withTimeout`/`TimeoutError`, Gemini con `abortSignal` y Chroma con 8 s por operación), N-40/N-41/N-42 (`server/rag/text.ts` con `slugifyId` + hash SHA-1 y `chunkText` compartido; ids estables y metadatos de troceo), N-45/N-46 (histogramas Prometheus reales con `_bucket`/`+Inf` y `AsyncLocalStorage` en tracing), N-62/N-63/N-61 (`og:image` 1200×630, JSON-LD único y Twitter Cards con `name`), D-04/D-05/D-06 (`permissions`, `concurrency` y Docker/deploy solo en `main`/tags `v*`).
- **Verificación Etapa 4**: `npm run lint` 0 errores (305 avisos), **152/152 tests** (24 archivos), `test:data` 20/20, cobertura 29,70 % stmts / 31,09 % lines, build 198,69 KB gzip, `dist/og-default.jpg` 183 KB y 2 bloques JSON-LD estáticos.
- **Auditoría tras la Etapa 4**: 119 entradas → **65 cerradas, 3 parciales, 49 vigentes, 2 no verificables** (P3: 11/2/6; P4: 28/0/8). El total pasa de 118 a 119 porque faltaba N-70 en el recuento de P4.
- **Nuevos bugs/patrones/lecciones**: bugs 32–34 (timeouts RAG, histogramas y SEO), patrones P-012 (timeouts con `AbortController`) y P-013 (JSON-LD estático + dinámico por ruta), lección 15 (un histograma sin `_bucket` no sirve).
- **No verificado aún**: pasada axe/Lighthouse real, E2E en esta máquina, `docker compose up`/`nginx -t` (Docker no instalado) y `npm run test:ragas` (requiere descargar el modelo).

## Avances recientes (2026-11-17)

- **Etapa 3 aplicada (calidad y motor)**: Q-03/Q-04 (ESLint ejecutable, `jsx-a11y` en `.tsx`, jobs `eslint` y `coverage`), Q-06/Q-07/Q-08 (umbrales de cobertura, `test:data` por patrón y job `test-data`), N-22 (`webServer` en array y CI sin `sleep`), N-23/N-24 (topics únicos y caché con `intent`), N-25/N-26/N-27 (`shared-tag` con ventana acotada y caché de red positiva/negativa/dedupe), Q-15/Q-16 (`clarificationFlow.ts` y `trimMessages`).
- **Verificación Etapa 3**: `npm run lint:types` limpio, `npx eslint src` con 0 errores (304 avisos, 71 de `jsx-a11y`), **110/110 tests** (19 archivos), `npm run test:data` 20/20, cobertura sobre umbral (29,58 % stmts) y build 198,82 KB gzip + `dist/sitemap.xml`.
- **Etapa 2 aplicada (front end y accesibilidad)**: N-01/N-02/N-09/N-11 (tema único en `UIContext` con clase `dark-mode` y una sola clave), F-10/N-18/N-19 (boundaries en capas y chat, sin `error.message`, `resetKey`), F-04/H-01/H-04/N-08 (ARIA en Sidebar, chat y toolbar), F-05/N-17 (`<dialog>` nativo con focus trap), F-08/F-11/F-06/N-06 (`h-dvh`, footer legible, etiquetas), N-14/N-13/N-12/N-20 (`ResourceLayer` con estado y reintento) y N-07/F-03 (`appBridge.ts` con cleanup y `setNavigator`).
- **Verificación Etapa 2**: `npm run lint` limpio, **84/84 tests** (13 archivos), build 198,35 KB gzip + `dist/sitemap.xml`; smoke en navegador con una sola clave `agricultura-antigua-a11y`, clase `dark-mode` aplicada/retirada y sin errores de UI.
- **Etapa 1 aplicada (bloqueantes de release)**: N-55/N-56 (Chroma/Redis ya no publican puertos y Redis exige contraseña), N-58/N-59 (CSP en Nginx y cabeceras sin romper herencia), N-36 (reindex resumible sin doble conteo), N-35 (dimensiones de embeddings validadas), D-13/D-11 (métricas protegidas y shutdown ordenado), N-64/N-68/N-69 (dominio único y sitemap real), N-21 (Swagger desde el manifiesto), N-54/N-70 (compose limpio).
- **Verificación**: `npm run lint` limpio, build 196,59 KB gzip, `/api/status` con 20 endpoints, `/api/docs` 200 y `/api/metrics` 401 sin clave / 200 con clave.
- **Auditoría P0–P4 revisada contra el código**: `docs/audit/REVISION-P1-P4-2026-11-17.md`. P0 sigue cerrado (25/25). Tras las Etapas 1, 2 y 3 (histórico): **64 cerrados, 5 parciales, 47 vigentes, 2 no verificables** de 118 entradas.
- **Correcciones al consolidado v2**: su §3 (P0) y §7.2 (Dockerfiles) están obsoletos; N-67 cerrado; el conteo real es 5.492 vectores; el esfuerzo pendiente baja a ~48 h.
- **No verificado aún**: `docker compose up` real y sintaxis de Nginx (Docker no está instalado en este equipo); axe/Lighthouse y focus trap con teclado real en móvil; `npm run test:ragas` requiere descargar el modelo de embeddings.
- **Deuda nueva**: `npm audit` reporta 18 vulnerabilidades (3 moderate, 15 high) por las devDependencies añadidas en la Etapa 3; no entran al bundle.

## Avances recientes (2026-11-15)

- **Auditoría P0 verificada**: 16 hallazgos del informe confirmados, 2 refutaciones correctas y 5 nuevos (`docs/audit/P0-VERIFICACION-2026-11-15.md`).
- **Bloque A de seguridad aplicado**: middleware `requireApiKey` extraído a `server/middleware/auth.ts` (cierra el bypass de `/reindex` y `/learn`), `trust proxy` condicionado a producción, clave de cifrado cacheada, fail-fast de `DATA_ENCRYPTION_KEY` y `GEMINI_API_KEY` en producción, y eliminado el log a `C:\Users\Nel\…`.
- **`require()` residual eliminado**: `getEngine()` y las funciones de fichero de `crypto.ts` usan imports estáticos; `/api/knowledge/status` y `/search` volvieron a responder 200.
- **Bloque B aplicado**: rate limiting real (429 + `Retry-After`), Zod con `max()` en `/learn`, `/community-question` y `/answer`, body >100 KB → 413, caché por mtime del export y contención con `path.relative` en `/document/:id`.
- **Bloque C aplicado**: gate de calidad RAG con umbrales por env (`RAG_EVAL_MIN_*` + `process.exit(1)`), `ci.yml` con `docker` en `needs`, CSP de producción sin `unsafe-*` en scripts, `manualChunks` y `build.target: es2022` (403 KB → 196 KB gzip).
- **Suite en verde**: 53 tests / 7 archivos, incluido `taz-consistency`; `npm run lint` limpio.
- **Nuevos bugs**: 19 (Docker backend no arrancaba), 20 (bundle inflado por Chakra UI), 21 (mojibake de PowerShell), 22 (imports muertos en `prerender.ts`). Lección 12 y decisión D-009 documentadas.
- **Dependencias**: `npm audit` baja de 33 vulnerabilidades (3 critical) a **8 (0 critical)** con `npm audit fix` y `vitest@4.1.12`; quedan `@xenova/transformers` (el único fix es un downgrade que rompe los embeddings) y `swagger-jsdoc` (solo build de docs).
- **Pendiente**: `npm run test:ragas` requiere descargar el modelo de embeddings.

## Avances recientes (2026-07-31)

- **Tema visual científico**: cada página con fondo degradado temático y luces cristalinas (orbes, sparkles, grid) vía clases `bg-scientific-*` (steel, jade, cabernet, eco, ocra, lila) y paletas `--color-*` en `@theme`.
- **Formulario "nueva pregunta"** en Comunidad: endpoint `POST /api/knowledge/community-question` (validación de 5 métodos de contacto, persistencia sin BOM en `rag_data/user-questions.json`) + `QuestionForm` colapsable.
- **Heroes a plena visibilidad**: imágenes de fondo sin opacidad y overlay degradado transparente en las 7 páginas; imagen del hero de Campus reemplazada por centro educativo antiguo (la anterior daba 404).

## Próximos pasos (deuda técnica prioritaria)

- DT-01: Extraer vistas compartidas entre `ResourceLayer.tsx` y `PanelContentView.tsx` a `src/components/shared/`
- DT-02: Fragmentar `BrainContext.tsx` (~593 líneas) en hooks separados
- DT-03: Unificar Q&A de 11 archivos `.ts` a un solo `comunidad-qa.json`
- DT-06: Activar `noUncheckedIndexedAccess` en tsconfig.json

---

*TAZ v2.2.0 — Cargado en contexto de opencode*
