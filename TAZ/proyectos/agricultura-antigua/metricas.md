# Métricas — Agricultura Antigua

> KPIs y resultados del proyecto al momento de absorberlo en TAZ.

---

## Generales

| Métrica | Valor |
|---|---|
| Duración total del proyecto | ~30 días (múltiples sesiones) |
| Sesiones de trabajo documentadas | ~36 |
| Bugs encontrados | 58 |
| Bugs resueltos | 58 |
| Tasa de resolución | 100% |
| Stack principal | React 19 + TypeScript + Express 5 + ChromaDB |
| Versión actual | 3.2.0 (2026-11-22) |

## Código

| Métrica | Valor |
|---|---|
| Endpoints API | 17 |
| Fuentes de datos | 8 (cursos, docs, recetas, glosario, Q&A, posts, vectores, auto-learned) |
| Archivos de datos | 20+ (6 glosario, 11 comunidad-qa, más campus, biblioteca, etc.) |
| Componentes React | 30+ (contando subcomponentes) |
| Archivos server | 12 (routes + rag pipeline) |
| Tests | 314 tests, 47 suites (umbral de cobertura activo 31/20/25/32) |

## Extracción de Conocimiento (2026-07-28)

| Métrica | Valor |
|---|---|
| Documento A (agricultores) | 11 KB, 10 secciones |
| Documento B (desarrolladores) | 6.7 KB, 6 secciones |
| Script de extracción | `run_extraction.py` (nuevo) |
| Directorio output | `agricultural_knowledge/docs/` |

## Comunidad Q&A (F3, 2026-12-04)

| Métrica | Valor |
|---|---|
| Filas originales | 2.934 |
| Filas canónicas | 2.468 |
| Duplicados exactos retirados | 351 |
| Grupos con variantes | 81 (115 respuestas alternativas) |
| Nodos de comunidad | 2.468 (antes 2.934) |
| Relaciones en el grafo | 29.916 (antes 33.737) |
| Comunidades Louvain | 9 (modularidad 0.5738) |
| Nodos huérfanos | 1 (0,03 %) |
| Chunks RAG | 5.089 (84 reembebidos, 468 retirados) |

## RAG

| Métrica | Valor |
|---|---|
| Chunks indexados | 5.089 |
| Dimensión de embeddings | 768 (Xenova/bge-base-en-v1.5) |
| Recuperación | Híbrida: 0.5 denso + 0.5 BM25 en español; 0.8/0.2 si la consulta es en inglés |
| MRR@10 (40 consultas ES) | 0.861 (mejor configuración RRF; gate ≥ 0.811 ✅; antes 0.830) |
| Hit@10 (40 consultas ES) | 95.0 % |
| MRR@10 (24 consultas EN) | 0.667 (gate ≥ 0.676 ❌; **0.667 también con los índices previos a F6**, así que no es regresión; el 0.696 del ADR 009 es anterior a F3) |
| Duplicados de embedding | 0 (antes 1.050 por las partes `__pN`) |
| Metadatos de índice | `updated_at` en 113 chunks, `author` en 57; 0 `license` y 0 `mediaType` (sin fuente) |
| Términos en SFC | 88 |
| Categorías SFC | 7 |
| Threshold de búsqueda | 0.3 (servidor y `RAGProvider`) |

## Rendimiento

| Métrica | Valor |
|---|---|
| Búsqueda fuzzy (~1500 nodos) | < 50ms |
| Rebuild del grafo | < 100ms |
| Compresión SFC | 15-34% en texto técnico |
| Cache de respuestas | Implementado en goalProcessor |

## Calidad

| Métrica | Puntaje |
|---|---|
| Auditoría general | 9.6/10 |
| Funcionalidad | 10/10 |
| Calidad del código | 9.6/10 |
| Testing | 9/10 |
| Documentación | 9.5/10 |
| Seguridad | 9/10 |
| Rendimiento | 9.5/10 |
| Accesibilidad | 8.5/10 |

## Avances v3.2 (2026-11-22) — Revisión con consola del navegador

| Área | Detalle |
|---|---|
| Catálogo | `server/knowledge/catalog.ts` + `GET /api/knowledge/courses`: 41 cursos (9 academia + 32 campus) con módulos; c4–c32 desde `questions` + `practiceTests` (bugs 40–41) |
| Deep links | `/campus/:courseId` → `/academia/:courseId`; `/biblioteca/:docId` abre el modal y sincroniza la URL (bugs 42 y 45) |
| 404 | `NotFoundSection`, `<Route path="*">` y `resolveRouteMeta()` con título propio (bug 48) |
| Marca | Logo `public/Inca.png` 256×256 y `favicon.png` 64×64; nav en `lg`, hamburguesa accesible, buscador y asistente funcionales (bug 46) |
| Búsqueda | Grafo palabra a palabra con distancia ≤1 y stopwords; “bocashi” encuentra Bokashi (bug 43) |
| RAG | Híbrido denso + BM25 español: MRR 0.830 / Hit@10 97.5 % en español y 0.696 en inglés con peso adaptativo (bugs 50–54) |
| A11y | Un `h1` por vista, `role="switch"`, `aria-label` en flechas/buscadores y targets ≥24 px (bug 49) |
| Verificación | tsc limpio; 247 tests / 41 archivos; eslint 0 errores (313 avisos); build 200,27 KB gzip; navegador a 1000 px sin errores de consola ni overflow |
| Deuda | Benchmark inglés de 24 consultas (sin consultas mixtas); deduplicar preguntas de comunidad en origen; `/api/rag/answer` offline sin `GEMINI_API_KEY` |

## Avances v3.1 (2026-11-19) — Etapa 6

| Área | Detalle |
|---|---|
| Boundaries | `ErrorBoundary` exterior para proveedores y boundary por ruta con `resetKey={pathname}` (Q-18) |
| Cola | `MessageQueue.enqueue(signal)` + `cancelPending()` que aborta la tarea en curso; `AbortError` ignorado por el consumidor (N-29) |
| Contadores | Mensajes y capas en `useRef`; ids de capa `layer-<resourceId>` sin contador de módulo (Q-17) |
| Feedback | `feedbackStats` en estado y recalculado solo al enviar feedback (Q-13) |
| SSR | `UIContext` con `readRaw`/`writeRaw`/`readFlag` sin `window`; toggle de layout con `aria-pressed` (H-06/F-02) |
| Motor | `fallback: { stage, reason }` + evento `engine:fallback`; `appBridge` devuelve `null` sin `window` (N-33/N-28) |
| Datos | Huérfanos del grafo < 2 % (real 0 %); TAZ valida archivos/versión/changelog/decisiones; `golden-mapping` en `shared/` (N-30/N-31/N-32) |
| Operación | `eslint` con `needs: [test]`; `chroma_data`/`redis_data` como volúmenes con nombre y sin `./logs` (Q-09/N-57) |
| Grafo | `shared/louvain.ts` multinivel con `Σtot`, agregación y modularidad real; semilla 42 (N-48) |
| Verificación | lint 0 errores (308 avisos); 221 tests / 37 archivos; test:data 24/24; cobertura 31,98 % stmts / 20,83 % branches / 25,64 % funcs / 33,33 % lines; build 199,14 KB gzip |
| Auditoría | 119 entradas → 109 cerradas, 2 parciales, 6 vigentes, 2 no verificables |

## Avances v3.0 (2026-11-18) — Etapa 5

| Área | Detalle |
|---|---|
| Fallback Chroma | `server/rag/telemetry.ts`: `rag_chroma_fallback_total{reason}` + `rag_chroma_available`; `query`/`add`/`count` degradan a JSON sin 500 (B-05) |
| Chunker | `getLibraryData()` memoizado + `clearLibraryCache()`; el índice ya no se lee al importar (N-39) |
| Reranker | Import dinámico, `RERANKER_TIMEOUT_MS` 15 s y `readScore()` sin `?? 0` (N-43/N-44) |
| Spans | `finally` en `withSpan`/`traced`; cabeceras de traza solo con `EXPOSE_TRACE_HEADERS=true` (N-47/D-14) |
| Grafo | `graph-serialize.ts` sin campos de trabajo y `graph-integrity.json` con nombre fijo (N-49/N-50) |
| Operación | `LOG_FILE` + rotación por tamaño; `rag-eval` con 60 min (D-12/D-08) |
| Front | `src/utils/motion.ts`, media query `prefers-reduced-motion` y CSS sin duplicados (F-09/N-10) |
| Verificación | lint 0 errores (309 avisos); 186 tests / 32 archivos; cobertura 29,77 % stmts / 31,15 % lines; build 198,75 KB gzip |
| Auditoría | 119 entradas → 93 cerradas, 3 parciales, 21 vigentes, 2 no verificables |

## Avances v2.9 (2026-11-18)

| Área | Detalle |
|---|---|
| Timeouts RAG | `withTimeout` con `AbortController`: Gemini 20 s (`GEMINI_TIMEOUT_MS`), Chroma 8 s (`CHROMA_TIMEOUT_MS`) |
| Chunking | `slugifyId` estable con SHA-1 de 8 hex; `chunkText` nunca excede `maxLen`; metadatos `chunk_index`/`total_chunks` |
| Observabilidad | Histogramas Prometheus con `_bucket`/`+Inf`; tracing con `AsyncLocalStorage` y spans hijos automáticos |
| SEO | `og-default.jpg` 1200×630; Organization/WebSite solo en HTML; breadcrumb/WebPage por ruta |
| CI | `permissions: contents: read`, `packages: write` solo en docker, `concurrency`, tags `v*`, deploy solo desde `main` |
| Verificación | 152 tests / 24 archivos; cobertura 29,70 % stmts / 31,09 % lines; build 198,69 KB gzip |

## Avances v2.6 (2026-07-31)

| Área | Detalle |
|---|---|
| Tema visual | 7 fondos degradados temáticos con luces cristalinas (orbes, sparkles, grid) |
| Paletas Tailwind | 18 paletas `--color-*` en `@theme` (steel, jade, dune, cabernet, grainsand, eco, ocre, clay, ivory, ocra, lapis, hueso, topo, lila, menta, laguna, más) |
| Clases fondo | 6 variantes `bg-scientific-*` + `:is()` compartido de animaciones |
| Heroes | 7 heroes a plena visibilidad (imagen sin opacidad + overlay transparente) |
| Formulario comunidad | `POST /api/knowledge/community-question` + `QuestionForm` colapsable |
| Persistencia preguntas | `rag_data/user-questions.json` (escritura sin BOM) |
| Commits | `fcac70b` mejoras estructura y estilos · `22fb621` mejoras imágenes de hero (ambos pusheados a `origin/feature/knowledge-os`) |
| Documentación | README e INFORME_TECNICO actualizados a v2.6.0 (tabla de páginas/paletas) |

## Lint pendiente (resuelto 2026-11-19)

| Archivo | Estado |
|---|---|
| `scripts/generate-relations.ts:29` | ✅ resuelto; `npm run lint:types` sin errores |
| `server/rag/library-indexer.ts:101` | ✅ resuelto; `npm run lint:types` sin errores |
