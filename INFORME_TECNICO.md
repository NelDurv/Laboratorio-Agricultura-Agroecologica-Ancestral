# Informe Técnico — Agricultura Agroecológica Ancestral

**Versión:** 3.2.0
**Fecha:** 2026-11-30
**Stack:** React 19 + TypeScript 5 + Vite 6 + Tailwind CSS 4 + Express 5  
**Repositorio:** `improve/rag-quality`  
**Estado:** Etapas 1, 2, 3, 4, 5 y 6 de la remediación P0–P4 aplicadas y verificadas (221/221 tests)

---

## 1. Resumen Ejecutivo

Plataforma educativa web de agricultura orgánica con asistente conversacional inteligente. Combina un **Knowledge Engine** multicapa (cliente) con un **pipeline RAG vectorial** (servidor) y un sistema de **auto-aprendizaje** que captura conocimiento desde la interacción con usuarios. El contenido estático reside en una fuente única (`library/`) con 72 ítems indexados; el patrón **Strangler Fig** completó la migración eliminando ~28,000 líneas de datos TypeScript legacy. En v2.5.0 se incorporó un **rediseño UX inspirado en Spotify** (sidebar colapsable + carousels horizontales por tema) y se restauró el contenido completo de los 32 cursos avanzados vía un nuevo endpoint REST. En v2.7.0 se cerraron los **25 hallazgos de seguridad de P0** y se aplicaron las **Etapas 1 y 2** de la remediación P1–P4: bloqueantes de release (infraestructura, RAG y SEO) y la tanda completa de **front end y accesibilidad** (tema único, ARIA, overlays con `<dialog>`, boundaries y `ResourceLayer` con estados). En v2.8.0 se cierra la **Etapa 3 (calidad y motor)**: ESLint con `jsx-a11y` en CI, gate de cobertura, jobs `test-data` y `eslint`, Playwright con arranque único, caché de red y de respuestas coherente, grafo con relación `shared-tag`, clarificaciones unificadas e historial de chat acotado. En v2.9.0 se cierra la **Etapa 4 (RAG, SEO y operación)**: timeouts con `AbortController` en Gemini y Chroma, `slugifyId` estable y chunking único, histogramas Prometheus reales, tracing con `AsyncLocalStorage`, `og:image` 1200×630, JSON-LD sin duplicados y CI con permisos mínimos y publicación solo desde `main`/tags. En v3.0.0 se cierra la **Etapa 5 (deuda residual P1/P3/P4)**: telemetría del fallback de Chroma, carga perezosa de la biblioteca, reranker con timeout y scores validados, spans con `finally`, grafo sin campos de trabajo, logs opt-in con rotación, movimiento reducido y CSS sin duplicados. En v3.1.0 se cierra la **Etapa 6 (calidad verificable y robustez)**: boundary global y por ruta, cola de mensajes con `AbortSignal` real, contadores por instancia, `feedbackStats` fuera del render, guardas SSR en `UIContext`, toggle de layout accesible, `engine:fallback` observable, goldens y TAZ autorreferenciales, `eslint` después de `test` y Louvain multinivel con modularidad validada. En v3.2.0 se aplica la **revisión con consola del navegador**: 404 con metadatos propios, logo y favicon, navbar responsive con menú accesible, deep links de biblioteca y Academia, catálogo docente normalizado en el servidor (41 cursos con módulos), búsqueda del grafo tolerante a erratas, reranker que conserva el ranking cuando no discrimina y una pasada de accesibilidad (un `h1` por vista, nombres accesibles y targets ≥24 px).

---

## 2. Arquitectura del Sistema

### 2.1 Diagrama de Capas

```
┌──────────────────────────────────────────────────────────────┐
│                    Cliente (Vite · :3000)                     │
│  ┌───────────┐  ┌──────────────┐  ┌───────────────────────┐  │
│  │   Chat    │  │  Knowledge   │  │   Grafo de            │  │
│  │ Asistente │─▶│   Engine     │─▶│   Conocimiento        │  │
│  │           │  │ (multiprovee-│  │   (fuzzy search)      │  │
│  └───────────┘  │ dor)         │  └───────────────────────┘  │
│                 └──────┬───────┘                              │
│                        │                                      │
│               ┌────────▼───────┐                              │
│               │  IProvider     │──▶ MarkdownProvider           │
│               │  (estrategia)  │──▶ RAGProvider                │
│               └────────────────┘                              │
│  ┌───────────┐  ┌──────────────┐  ┌───────────────────────┐  │
│  │ Zustand   │  │  Assistant   │  │  Auto-Learn           │  │
│  │ Store UI  │  │ Orchestrator │──▶  localStorage         │  │
│  │           │  │              │──▶ POST /api/rag/learn   │  │
│  └───────────┘  └──────────────┘  └───────────────────────┘  │
│  ┌───────────────────────────────────────────────────────┐   │
│  │  Fuente única frontend: src/services/index-data.ts    │   │
│  │  (importa library/metadata/index.json directo)        │   │
│  └───────────────────────────────────────────────────────┘   │
└───────────────────────────┬───────────────────────────────────┘
                            │ proxy Vite
                            ▼
┌──────────────────────────────────────────────────────────────┐
│                   Servidor (Express · :3001)                  │
│  ┌───────────┐  ┌────────────────┐  ┌────────────────────┐  │
│  │ REST API  │  │  Knowledge     │  │  RAG Pipeline      │  │
│  │ 11 endpts │  │  Engine (svr)  │  │ (ChromaDB + Gemini)│  │
│  └─────┬─────┘  └────────────────┘  └────────────────────┘  │
│        │                                                      │
│  ┌─────▼──────────────────────────────────────────────────┐  │
│  │  library/metadata/index.json — fuente única de datos   │  │
│  │  72 ítems → 1023 chunks RAG con metadatos enriquecidos │  │
│  └────────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────┐   │
│  │  Auto-Learn: POST /api/rag/learn → auto-learned.json  │   │
│  │  Reindex: POST /api/rag/reindex                        │   │
│  └───────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────┘
```

### 2.2 Fuente Única de Datos

Todo el contenido estático converge en `library/metadata/index.json`. No existen imports directos a datos TypeScript legacy. El patrón **Strangler Fig** migró progresivamente 12 componentes UI, 9 rutas servidor y 6 servicios, culminando con la eliminación de `src/data/` (34 archivos, ~28,000 líneas).

```
library/
├── metadata/
│   ├── index.json              # Índice maestro (72 ítems)
│   ├── glosario-enriquecido-completo.json  # Glosario canónico (1.383 términos)
│   └── glosario-completo.json  # Export derivado {termino, definicion}
├── content/
│   ├── articles/               # 9 documentos biblioteca
│   ├── courses/                # 10 cursos base (metadatos)
│   ├── courses-advanced/       # 32 cursos avanzados (metadatos)
│   ├── glossary/               # Términos de glosario
│   ├── manuals/                # Manuales de instrumentos
│   ├── recipes/                # Recetas de bioinsumos
│   └── research/               # Community posts, casos de éxito
```

### 2.3 Flujo de Datos del Asistente

```
Usuario → Chat
           │
           ▼
    AssistantOrchestrator
           │
           ├─▶ KnowledgeEngine (multiproveedor)
           │     ├─▶ MarkdownProvider  → datos locales (index-data.ts + grafo)
           │     └─▶ RAGProvider       → POST /api/knowledge/search → servidor
           │                              └─▶ RAG Pipeline (vector store + Gemini)
           │
           ├─▶ Grafo de Conocimiento (búsqueda fuzzy, ~1500 nodos)
           │
           └─▶ WorkspaceManager → paneles de trabajo (Zustand store)
                    │
                    ▼
           Respuesta + recursos visuales
```

---

## 3. Stack Tecnológico

### 3.1 Frontend

| Tecnología | Versión | Propósito |
|---|---|---|
| React | 19 | UI framework |
| TypeScript | 5.8 | Tipado estático |
| Vite | 6 | Bundler y dev server |
| Tailwind CSS | 4 | Estilos utilitarios |
| React Router | 7 | Enrutamiento SPA |
| Zustand | 5 | Gestión de estado UI |
| Motion | 12 | Animaciones |
| Lucide React | — | Iconos |
| rehype-sanitize | — | Sanitización HTML en chat |
| @xenova/transformers | 2 | Embeddings locales (Xenova/bge-base-en-v1.5, 768d) |
| MSW | 2 | Mock service worker para tests |

### 3.1.1 Diseño UX (v2.5)

Rediseño de navegación inspirado en Spotify, controlado por el flag `layoutNew` en `UIContext`:

- **Sidebar colapsable** (`src/components/Sidebar.tsx`): alterna entre 64px (iconos) y 220px (iconos + etiquetas). Estado en `UIContext.sidebarCollapsed`.
- **Carousel reutilizable** (`src/components/Carousel.tsx`): scroll horizontal con arrows, scroll-snap, título + descripción + enlace "Ver todos".
- **Páginas con carousels**:
  - `HomeSection`: 7 secciones (pilares, mitos, casos de éxito, cursos, biblioteca, comunidad, números clave).
  - `ComunidadSection`: un carousel por tema de Q&A, límite de 15 ítems + skeleton de carga; "Ver todos" cambia a vista grid.
  - `RecursosSection`: 5 carousels (mitos, recetario, calculadoras, casos, glosario) en reemplazo del layout por tabs; calculadoras interactivas preservadas.
  - `CampusSection`: tab "Utopía" renombrado a "Cursos"; carousels por categoría de curso (suelo, biofabrica, nutricion, clima, plagas) vía `getCourseCategory()` + panel de detalle con Q&A, pruebas y material de estudio.
- **Activación**: `localStorage.setItem("layoutNew", "true")` + reload. El flag vive en `UIContext` y alterna `OldLayout` vs `NewLayout` en `src/layouts/Layout.tsx`.

### 3.1.2 Contenido de Cursos Restaurado (v2.5)

El contenido completo de los 32 cursos avanzados (`questions`, `practicalTests`, `studyContent`, `farmerNote`) no fue migrado a `library/` durante el Strangler Fig. Se restauró desde `agricultura-antigua-export.json` (el archivo incluye `campus` con los 32 cursos completos):

- Nuevo endpoint `GET /api/knowledge/course/:id` en `server/routes/knowledge.ts` que lee el export JSON y devuelve el curso completo.
- El modal "Material de Estudio" de `CampusSection` ahora consume este endpoint (fetch al abrir, estado `materialData`), reemplazando el objeto incompleto de `courses32`.

### 3.1.3 Tema Visual Cientifico (v2.6)

Rediseno de fondo por pagina con degradados tematicos, luces y brillos cristalinos. Implementado en `src/index.css` con clases `bg-scientific-*` que comparten capas de animacion (orbes flotantes `sci-orb--1..4`, sparkles parpadeantes `sci-sparkle` y grid tecnologico `sci-grid`) vía selectores `:is()`:

| Pagina | Paleta | Clase CSS | Colores clave |
|--------|--------|-----------|---------------|
| Inicio | Azul grisaceo (acero) | `bg-scientific` | `steel*` (#55677D, #2B3646) |
| Campus | Verde esmeralda claro + beige arena | `bg-scientific-jade` | `jade*` (#7FB69A), `dune*` (#C2A17A) |
| Biblioteca | Rojo vino (cabernet) + arena gris | `bg-scientific-cabernet` | `cabernet*` (#722F37), `grainsand*` (#B8AEA3) |
| Recursos | Verde jade + ocre + arcilla + marfil | `bg-scientific-eco` | `eco*` (#00A86B), `ocre`, `clay*`, `ivory` |
| Comunidad (FAQ) | Ocre + lapislazuli + hueso + topo | `bg-scientific-ocra` | `ocra*` (#CC7722), `lapis*` (#26619C), `hueso`, `topo` |
| Instituciones | Morado + menta + azul | `bg-scientific-lila` | `lila*` (#927FF8), `menta` (#48C6B7), `laguna` (#3898DB) |

Paletas definidas como variables `--color-*` dentro de `@theme` (Tailwind CSS 4). Los heros muestran la imagen de fondo a plena visibilidad (overlay degradado transparente `/40`-`/70`) con text-shadow para mantener legibilidad.

### 3.1.4 Formulario de Nueva Pregunta (Comunidad)

La seccion Comunidad incorpora un formulario colapsable ("¿Tienes una pregunta nueva?") con selector de metodo de contacto:

- **Endpoint**: `POST /api/knowledge/community-question` en `server/routes/knowledge.ts` — valida `name`, `contactType` (correo, whatsapp, telegram, tiktok, instagram), `contact` y `question`; valida email por regex solo cuando `contactType === 'correo'`.
- **Persistencia**: `rag_data/user-questions.json` (escritura sin BOM con `fs.writeFileSync`).
- **Cliente**: `submitCommunityQuestion()` en `src/services/library.service.ts` + componente `QuestionForm` en `ComunidadSection.tsx` con estados de exito/error.
- **CORS**: `server/index.ts` habilitado para `GET` y `POST`.

### 3.1.5 Accesibilidad y tema (v2.7)

La Etapa 2 de la remediación unificó el tema y las preferencias de accesibilidad en una sola fuente de verdad:

- **`UIContext`**: expone `darkMode`, `fontSize`, `underlineLinks` y `sidebarCollapsed`; un efecto aplica `html.dark-mode`, `a11y-underline-links` y el `font-size` raíz. Persiste todo en la clave `agricultura-antigua-a11y` y migra la clave heredada `darkMode`.
- **`AccessibilityToolbar`**: única UI de accesibilidad, montada una vez en `Layout`; consume el contexto y expone `aria-expanded`, `aria-controls` y `aria-pressed`, cierre con Escape y clic fuera.
- **Overlays**: `src/components/Modal.tsx` monta un `<dialog>` nativo con `showModal()` (focus trap, Escape y bloqueo de fondo nativos); el chat móvil y las capas móviles lo usan.
- **ARIA**: `Sidebar` (`aria-label`, `aria-current`, `aria-expanded`), `ConversationPanel` (`role="log"`, `aria-live="polite"`, `<label>` y `aria-pressed`) y `Navbar` (etiquetas en acciones y `aria-expanded` del menú móvil).
- **Errores**: `ErrorBoundary` oculta `error.message`, usa `role="alert"` y acepta `resetKey`; hay boundaries en capas, en el chat de ambos layouts y en la raíz de `Layout`.
- **Layout**: `h-dvh` en lugar de `h-screen`, footer legible (`text-xs`/`text-white/80`) fuera del contenedor con scroll y `aria-label` en los botones flotantes.
- **`ResourceLayer`**: hook `useResourceData` con `useState`, cancelación al desmontar, estados `loading`/`ready`/`error` y botón **Reintentar**.
- **Puente de UI**: `src/core/appBridge.ts` registra el abridor de recursos en un `useEffect` con cleanup; la navegación usa `setNavigator` del contexto y ya no existe `window.__brainNavigate`.

### 3.1.6 Calidad y motor (v2.8)

La Etapa 3 ordenó la calidad automatizada y el comportamiento del motor:

- **Lint en dos capas**: `npm run lint` = `lint:types` (`tsc --noEmit`) + `lint:eslint` (`eslint src`). `eslint.config.js` activa `jsx-a11y` como aviso en `.tsx` y degrada `react-hooks/set-state-in-effect` y `react-hooks/purity` a `warn` con justificación (carga asíncrona y estado inicial intencionales).
- **Cobertura con trinquete**: `vitest.config.ts` incluye todo `src/`, publica `coverage-summary.json` y exige 31/20/25/32 (statements/branches/functions/lines), medidos el 2026-11-19.
- **CI**: jobs `lint`, `eslint`, `test`, `test-data`, `coverage`, `test-e2e`, `rag-eval` y `build`; `build` depende de todos los gates. `test:data` ejecuta los `*.data.test.ts` por patrón, sin lista fija.
- **Playwright**: `webServer` en array levanta API (`:3001/api/health`) y front (`:3000`) y espera a que respondan; se eliminaron los `sleep` y arranques manuales del workflow.
- **Motor**: `clarificationFlow.ts` es la única fuente de clarificaciones (máximo 3 preguntas, mismo formato y progreso en `taskPlanner`, `responseComposer` y `BrainContext`); `intentAnalyzer` ya no duplica topics; la caché de respuestas guarda el `Intent` y un cache hit conserva `pending_clarification`.
- **Datos y persistencia**: `library.service` usa `fetchJson` con caché positiva (60 s), negativa (15 s) y deduplicación en vuelo; `trimMessages` limita el historial a 60 mensajes conservando la bienvenida; `buildEdges` distingue `shared-tag` y acota los tags grandes con una ventana de vecinos en lugar de descartarlos.

### 3.1.7 RAG, SEO y operación (v2.9)

La Etapa 4 cerró los riesgos de disponibilidad, identidad de chunks, observabilidad y publicación:

- **Timeouts**: `server/rag/timeout.ts` expone `withTimeout(label, run, ms)` y `TimeoutError`. Gemini se llama con `config.abortSignal` y `GEMINI_TIMEOUT_MS` (20 s por defecto); cada operación de Chroma (`heartbeat`, colecciones, `count`, `add`, `query`) usa `CHROMA_TIMEOUT_MS` (8 s). El fallback local se activa tanto por error como por timeout.
- **Chunking e ids**: `server/rag/text.ts` centraliza `slugify`, `slugifyId` (slug legible + SHA-1 de 8 hex) y `chunkText`. Los ids son estables entre reindexados y no colisionan cuando dos temas comparten prefijo; los trozos guardan `chunk_index`/`total_chunks`.
- **Observabilidad**: `/api/metrics` emite histogramas Prometheus reales (`_bucket{le}`, `_sum`, `_count`, `+Inf`, un `# TYPE` por métrica y sin timestamps). `tracing.ts` usa `AsyncLocalStorage`: `getCurrentSpan()` funciona dentro de la cadena de promesas y los spans creados dentro de `withSpan` cuelgan automáticamente del padre.
- **SEO**: `index.html` sirve Organization/WebSite sin JavaScript y declara `og:image` (`public/og-default.jpg`, 1200×630), `og:image:alt/width/height`, `og:site_name` y Twitter Cards. `StructuredData.tsx` solo inyecta `BreadcrumbList`/`WebPage` por ruta y actualiza las metas de imagen, sin duplicar entidades.
- **CI**: `permissions: contents: read` global, `packages: write` solo en el job `docker`, `concurrency` por workflow+ref (cancelación fuera de `main` y tags), trigger `tags: ['v*']` y publicación Docker/deploy a staging únicamente desde `main` o tags de versión.

### 3.1.8 Deuda residual P1/P3/P4 (v3.0)

La Etapa 5 cerró los hallazgos que quedaban fuera de las cuatro etapas anteriores:

- **Fallback observable (B-05)**: `server/rag/telemetry.ts` registra `rag_chroma_fallback_total{reason}` y `rag_chroma_available`; `activateFallback()` cambia a JSON ante fallo de `heartbeat`, `query`, `add` o `count`. Una `query` caída continúa con búsqueda lineal en vez de devolver 500.
- **Carga perezosa (N-39)**: `chunker.ts` expone `getLibraryData()` memoizado y `clearLibraryCache()`; importar el módulo ya no lee `library/metadata/index.json` y los tres flujos de reindex invalidan la caché.
- **Reranker (N-43/N-44)**: import dinámico de `@xenova/transformers`, `RERANKER_TIMEOUT_MS` (15 s) con `withTimeout`, validación de scores (`readScore`) que conserva el score de recuperación si el modelo devuelve un formato inválido y `setRerankerForTests()`.
- **Tracing (N-47/D-14)**: `withSpan` y `traced` cierran el span en `finally`; `X-Trace-ID`/`X-Span-ID` solo se publican con `EXPOSE_TRACE_HEADERS=true`.
- **Grafo (N-49/N-50)**: `scripts/graph-serialize.ts` elimina `_normTags`/`_categories`/`_derivedTags` antes de escribir; el reporte de integridad usa el nombre fijo `rag_data/graph-integrity.json` con `generatedAt` dentro.
- **Operación (D-12/D-08)**: `LOG_FILE` opcional escribe JSON a disco y rota por `LOG_MAX_BYTES` al arrancar (`log-rotation.ts`); `rag-eval` pasa a `timeout-minutes: 60`.
- **Front (F-09/N-10)**: `src/utils/motion.ts` centraliza `prefersReducedMotion()`/`scrollBehavior()` para los cinco scrolls suaves; `index.css` añade la media query global y elimina las utilidades de gradiente duplicadas.

### 3.1.9 Calidad verificable y robustez (v3.1)

La Etapa 6 convirtió deuda de calidad en garantías ejecutables:

- **Boundaries (Q-18)**: `App` monta un `ErrorBoundary` exterior para proveedores y otro por ruta con `resetKey={location.pathname}`; un fallo de sección no desmonta la navegación y se reintenta al cambiar de ruta. Test `app-boundary.test.tsx`.
- **Cancelación real (N-29/Q-17)**: `MessageQueue.enqueue` recibe un `AbortSignal`; `cancelPending()` aborta la tarea en curso y rechaza las pendientes con `AbortError`. `BrainContext` ignora ese error y usa `useRef` para los contadores de mensajes/capas; las capas se identifican como `layer-<resourceId>`.
- **Feedback (Q-13)**: `getFeedbackStats()` se calcula al montar y al enviar feedback, no en cada render.
- **Pruebas de infraestructura (Q-12/Q-14)**: `core-runtime.test.ts` cubre cola serie, errores, cancelación, memoria por capas con TTL, `search`/`clear`/`getStats`, restauración corrupta y `storage.setDebounced` con temporizadores falsos.
- **SSR y accesibilidad (H-06/F-02)**: `UIContext` usa `readRaw`/`writeRaw`/`readFlag` con guardas de `window`/`localStorage`; `AccessibilityToolbar` expone el toggle de layout con `aria-pressed`. Test `ui-ssr.test.tsx`.
- **Observabilidad del motor (N-33/N-28)**: la respuesta incluye `fallback: { stage, reason }` y emite `engine:fallback`; `appBridge` devuelve `null` sin `window`.
- **Integridad de datos (N-30/N-31/N-32)**: huérfanos del grafo `< 2 %` (dato real 0 %), `taz-consistency` valida archivos/versión/changelog/decisiones y `golden-mapping.ts` vive en `shared/`.
- **CI y operación (Q-09/N-57)**: el job `eslint` declara `needs: [test]`; `chroma_data` y `redis_data` son volúmenes con nombre, `library`/`rag_data` siguen como bind mounts de contenido y `./logs` desaparece.
- **Grafo (N-48)**: `shared/louvain.ts` implementa movimiento local con `Σtot` por comunidad, agregación multinivel, semilla fija y modularidad real; `scripts/detect-communities.ts` lo consume. Test `louvain.test.ts`.

### 3.1.10 Revisión con consola del navegador (v3.2)

Correcciones derivadas de recorrer la app con el navegador (404, logo, botones inertes, responsive, deep links, a11y y relevancia del asistente):

- **Catálogo docente (bugs 40–41)**: `libraryService.getCourses()` solo devuelve metadatos; el detalle leía `modules[0].id` y caía en el ErrorBoundary. `server/knowledge/catalog.ts` normaliza `academia` + `campus` (incluidos los cursos c4–c32, que solo traen `questions`/`practicalTests`) y `GET /api/knowledge/courses` sirve 41 cursos con módulos. `getAcademiaCourses()` lo consume con fallback a metadatos.
- **Deep links (bugs 42 y 45)**: `/campus/:courseId` redirige a `/academia/:courseId` con `<Navigate replace>`; `/biblioteca/:docId` abre el modal, sincroniza la URL y vuelve al catálogo si el id no existe.
- **404 y metadatos (bug 48)**: `NotFoundSection`, `<Route path="*">` y `resolveRouteMeta()` devuelven título de "Página no encontrada" y conservan navbar/footer.
- **Navbar y marca (bug 46)**: nav en `lg`, menú hamburguesa accesible, buscador como `Link`, asistente con `toggleChat`, logo `Inca.png` (256×256) y favicon (64×64) generados con `sharp`.
- **Búsqueda del asistente (bug 43)**: el grafo compara palabra a palabra con distancia de edición ≤1 y stopwords (`paso/pasos/favor`); "bocashi" encuentra Bokashi y el bonus de tipo solo suma con coincidencia.
- **Reranker (bug 44)**: si el spread de scores es < 0.01 se conserva el ranking de recuperación; `/api/rag/*` deja de devolver `score: 1` y conserva ~0,7598.
- **A11y y contenido (bugs 47 y 49)**: un `h1` por vista, `role="switch"` en Ahorro de Datos, `aria-label` en flechas y buscadores, targets ≥24 px; `cleanQaText()` elimina `**` en Comunidad y el contador muestra "Cargando…".

### 3.1.11 Relevancia del RAG por idioma (v3.3)

El corpus es 100 % español, pero el modelo denso (`Xenova/bge-base-en-v1.5`, 768d) y el cross-encoder son ingleses. La revisión separó modelo, post-procesado y dataset:

- **Dataset (bug 50)**: el golden de 100 consultas apuntaba a un corpus legacy (solo 1 de 100 ids existía) y el script fijaba `all-MiniLM-L6-v2` (384d) contra vectores de 768d. Se reescribió `scripts/eval-rag-mrr.ts` y se creó `scripts/fixtures/rag-benchmark.json` (40 consultas verificadas).
- **Post-procesado (bugs 51–52)**: `applyBoosting` multiplicaba el coseno por etiquetas genéricas y hundía el MRR de 0.855 a 0.155; además el orden (RRF) y el score publicado (ponderado) salían de fórmulas distintas. Se eliminó el boosting y la fusión `0.5 · coseno + 0.5 · BM25` produce orden y score.
- **Duplicados (bug 53)**: el corpus de comunidad repite preguntas; se colapsan títulos normalizados tras fusionar (MRR 0.830, Hit@10 97.5 %).
- **Idioma (bug 54)**: en español el híbrido gana («bocashi paso a paso» devuelve el protocolo de Bokashi a 0.50 y el curso a 0.46). En inglés el denso acierta (MRR 0.619) pero el BM25 español lo baja a 0.486; `isLikelyEnglish()` aplica 0.8 denso / 0.2 BM25 y lo devuelve a 0.696.
- **No se reindexó**: `multilingual-e5-small` dio 0.831 denso y 0.825 híbrido frente a 0.855 / 0.823 de `bge-base-en`; sin ganancia y con coste de reindexado. Decisión en `docs/adr/009-rag-hibrido.md`.
- **Verificación**: tsc limpio, 247/247 tests (41 archivos), build 200,27 KB gzip y API real en fallback JSON (Chroma no disponible en este equipo).

### 3.2 Backend

| Tecnología | Versión | Propósito |
|---|---|---|
| Express | 5 | Servidor HTTP |
| TypeScript | 5.8 | Tipado estático |
| tsx | 4 | Ejecución TypeScript en servidor |
| Swagger UI | 5 | Documentación interactiva en `/api/docs` |
| Helmet | 8 | Seguridad HTTP headers |
| Zod | 4 | Validación de esquemas en todas las rutas |
| express-rate-limit | 8 | Rate limiting |
| @google/genai | 2 | Gemini API client |

### 3.3 Motor IA

| Componente | Ubicación | Propósito |
|---|---|---|
| KnowledgeEngine | `src/knowledge/engine.ts` | Motor multicapa: orquesta proveedores locales y remotos |
| AssistantOrchestrator | `src/assistant/orchestrator.ts` | Orquestador de consultas, memoria y respuesta |
| IProvider | `src/providers/IProvider.ts` | Interfaz de proveedor de conocimiento |
| MarkdownProvider | `src/providers/MarkdownProvider.ts` | Proveedor local: grafo + índice de datos |
| RAGProvider | `src/providers/RAGProvider.ts` | Proveedor remoto: pipeline RAG del servidor |
| KnowledgeGraph | `src/core/knowledge/graph.ts` | Grafo de ~1500 nodos con fuzzy matching |
| UnifiedIndex | `src/core/search/unifiedIndex.ts` | Índice normalizado de todas las fuentes |
| Pipeline RAG | `server/rag/` | Chunking → Embeddings (768d) → Vector store → Fusión híbrida denso + BM25 (sin boosting) |
| Gemini 2.0 Flash | `server/rag/answer.ts` | Generación de respuestas narrativas con TERRA routing + SFC compression |
| Auto-Learn | `src/services/ + server/` | Captura de Q&A: localStorage + auto-learned.json |
| TAZ | `TAZ/TAZ.md` | Memoria experiencial del agente v2.2.0: 16 patrones (11 Golden), 39 bugs documentados, 18 lecciones y 15 decisiones arquitectónicas. Persistencia local vía archivos markdown en `TAZ/`; consistencia validada por `npm run test:data`. |

---

## 4. API REST

### 4.1 Endpoints Públicos

| Método | Ruta | Propósito | Rate Limit |
|--------|------|-----------|------------|
| GET | `/api/status` | Health check | — |
| GET | `/api/knowledge/search` | Búsqueda unificada | 20/min |
| GET | `/api/search/unified` | Búsqueda híbrida del header (fachada del KnowledgeEngine) | — |
| GET | `/api/knowledge/list` | Listado de metadatos | — |
| GET | `/api/knowledge/courses` | Catálogo docente normalizado (academia + campus) con módulos | — |
| GET | `/api/knowledge/course/:id` | Contenido completo de un curso (questions, practicalTests, studyContent, farmerNote) desde `agricultura-antigua-export.json` | — |
| GET | `/api/knowledge/status` | Estado del motor | — |
| POST | `/api/knowledge/ask` | Consulta al asistente | 20/min |
| POST | `/api/knowledge/community-question` | Registra pregunta nueva de la comunidad (name, contactType, contact, question) | - |
| POST | `/api/knowledge/reindex` | Reindexar library/ | — |

**Nota:** Los endpoints legacy (`/api/courses`, `/api/documents`, `/api/recipes`, `/api/glossary`, `/api/search`, `/api/sitemap`, `/api/agrovoc`, `/api/ai-manifest`, `/api/recommend`) fueron eliminados en la migración Strangler Fig. El manifiesto completo (**22 entradas**) vive en `server/routes/status.ts` y se publica en Swagger UI; la tabla anterior resume las rutas de conocimiento.

---

## 5. Modelo de Datos

### 5.1 Estructura del Índice Maestro

`library/metadata/index.json` es el contrato central. Cada ítem sigue esta estructura:

```typescript
interface IndexItem {
  id: string;
  type: 'course' | 'course-advanced' | 'document' | 'glossary' | 'recipe' | 'manual' | 'research' | 'home-dataset';
  title: string;
  path: string;
  source: string;        // Origen legacy (referencia histórica)
  created_at: string;    // ISO date
  tags: string[];
  // Campos opcionales según tipo:
  description?: string;
  category?: string | string[];
  level?: string;
  author?: string;
  difficulty?: string;
  // Datos embebidos (inline JSON string para componentes home):
  recetas?: string;
  mitos?: string;
  pilares?: string;
  casos_exito?: string;
  glosario?: string;
  biblioteca?: string;
  comunidad_posts?: any[];
}
```

### 5.2 Volumen de Datos

| Fuente | Cantidad | Almacenamiento |
|---|---|---|
| Cursos base | 10 | Metadatos en índice (sin módulos) |
| Cursos avanzados | 32 | Metadatos en índice + contenido completo (questions 15/course, practicalTests 3/course, studyContent 15/course) restaurado desde `agricultura-antigua-export.json` vía `GET /api/knowledge/course/:id` |
| Documentos biblioteca | 10 (9 + home-biblioteca) | Markdown + metadatos + fullText inline |
| Recetas de bioinsumos | 3 | Inline JSON en índice |
| Glosario canónico | 1,383 términos (65 científicos) | `glosario-enriquecido-completo.json` |
| Glosario legacy (derivado) | 1,383 filas `{termino, definicion}` | `glosario-completo.json` (export generado) |
| Q&A Comunidad | 2,468 canónicas + 115 variantes | `comunidad-qa.json` (81 grupos con respuestas alternativas) |
| Nodos de Conocimiento (unificados) | 3,851 | `knowledge-nodes.json` |
| Relaciones semánticas | 29.916 | `knowledge-nodes.json` (campo `relations`; 11.310 unidireccionales) |
| Pilares fundamentales | 5 | Inline JSON en índice |
| Mitos | 9 | Inline JSON en índice |
| Números Clave | 8 | Inline JSON en índice |
| Casos de Éxito | 3 | Inline JSON en índice |
| Vectores RAG | 5,089 | `rag_data/vectors.json` (768d; benchmark 40 ES / 24 EN) |
| Auto-aprendido | Variable | `rag_data/auto-learned.json` + localStorage |
| **Total library/** | **72 ítems** | `library/metadata/index.json` |

> **Auditoría 2026-11-30:** los totales anteriores cuentan filas, no conceptos únicos. El glosario tiene 1.512 filas pero **1.383 términos únicos** y **5 representaciones completas + 1 subconjunto**; la comunidad tiene 2.934 filas pero **2.468 títulos únicos**. Ver `docs/knowledge-architecture/01-current-state-audit.md`.
>
> **F2 (2026-12-01):** el glosario canónico ya está colapsado a **1.383 filas** (0 duplicados). `glosario-completo.json` se conserva como export derivado. El grafo queda en 4.317 nodos y 34.332 relaciones; la comunidad Q&A sigue pendiente de F3.
>
> **F3 (2026-12-04):** la comunidad quedó en **2.468 filas canónicas** con **115 variantes** en 81 grupos (351 duplicados exactos retirados). El grafo baja a **3.851 nodos y 29.916 relaciones** al absorber las relaciones de los nodos repetidos; las comunidades se recalculan (9) y el índice RAG queda en **5.089 chunks**. Ver `docs/knowledge-architecture/03-plan-mejora.md` y `docs/knowledge-architecture/comunidad-divergencias.md`.

### 5.3 Servicios de Acceso a Datos

| Servicio | Tipo | Propósito |
|---|---|---|
| `library.service.ts` | API (async) | 16 getters para componentes React (getCourses, getDocuments, getGlossary, getRecetasHome, getCasosExito, getCommunityPosts, etc.) |
| `index-data.ts` | Import directo | Fuente única frontend desde `library/metadata/index.json`. Usado por core engine (unifiedIndex, taskPlanner, responseComposer, PanelContentView) y chunker legacy. |

---

## 6. Seguridad

Los 25 hallazgos de P0 están cerrados y verificados en ejecución (`docs/audit/P0-VERIFICACION-2026-11-15.md` §7–§8).

| Medida | Implementación |
|---|---|
| Sanitización XSS | `rehype-sanitize` en renderizado markdown del chat |
| HTTP Headers | Helmet (CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Permissions-Policy) + CSP propia en `nginx.frontend.conf` |
| Rate Limiting | 100 req/15min global, 5/min RAG answer; buckets por IP con `trust proxy` en producción |
| Validación de entrada | Zod en todas las rutas API + límites de body |
| Autenticación | Password gate para AI-Ready + `ADMIN_API_KEY` obligatoria en `/api/metrics` (producción) |
| CORS | Lista blanca por `ALLOWED_ORIGINS` (default `https://agriculturaantigua.com`) |
| Fail-fast de secretos | El servidor no arranca en producción sin `ADMIN_API_KEY`/`DATA_ENCRYPTION_KEY` válidas |
| Sin secretos en repositorio | API keys vía variables de entorno (`GEMINI_API_KEY`, `ADMIN_API_KEY`, `DATA_ENCRYPTION_KEY`) |
| Contenedores | ChromaDB y Redis solo en la red interna; Redis con `requirepass`; imágenes multi-stage sin root |
| Shutdown | `SIGTERM`/`SIGINT` cierran con `server.close()` y timeout de 10 s (sin cortar requests en vuelo) |

---

## 7. Pipeline RAG

### 7.1 Indexadores

| Indexador | Script npm | Fuente | Chunks | Estado |
|---|---|---|---|---|
| `indexer.ts` | `npm run rag:reindex` | `chunker.ts` (glosario 1,383 + comunidad 2,468 + cursos + recetas + pilares + mitos) | 5,089 | ✅ Completo (benchmark 40 ES / 24 EN) |
| `library-indexer.ts` | `npm run rag:library` | `library/metadata/index.json` → archivos .md | 1,023 | ⚠️ No usar: duplica glosario y biblioteca |

### 7.2 Flujo de Indexación (Library)

```
library/metadata/index.json (72 ítems)
        │
        ▼
library-indexer.ts → Parsea metadatos + contenido markdown
        │
        ▼
Chunking por párrafos (max 600 chars)
        │
        ▼
Embeddings Xenova/bge-base-en-v1.5 (768 dimensiones) — Xenova Transformers
        │
        ▼
Vector store (chroma.ts) → rag_data/vectors.json
        │
        ▼
Metadatos enriquecidos por chunk:
  title, type, category, tags, author, difficulty, pilares_summary, chunk_index
```

### 7.3 Flujo de Respuesta (RAG + Gemini)

```
Query del usuario
        │
        ▼
Búsqueda coseno (threshold ≥ 0.3) + filtros opcionales (type, tags)
        │
        ▼
Fusión híbrida denso+BM25: 0.5/0.5 ES, 0.8/0.2 EN; dedupe por título
        │
        ▼
SFC Compression → contexto comprimido (prioriza chunks más relevantes)
        │
        ▼
TERRA (system prompt con routing):
  - Pregunta conceptual → prioriza Glosario
  - Pregunta práctica → prioriza Comunidad
  - Citas: [Glosario] / [Comunidad]
  - Sugiere 1-2 nodos relacionados al final
        │
        ▼
Gemini 2.0 Flash → respuesta narrativa con fuentes
        │
        ▼
Fallback local si Gemini no disponible
```

### 7.4 Auto-Aprendizaje

```
Usuario califica respuesta como "buena"
        │
        ├─▶ Cliente: addLearnedQA() → localStorage
        │     └─▶ invalidateIndex() + invalidateGraph()
        │
        └─▶ POST /api/rag/learn (fire-and-forget, no bloqueante)
              └─▶ Servidor: guarda en auto-learned.json
                    └─▶ Reindex explícito via POST /api/rag/reindex
```

---

## 8. Tests y Calidad

| Tipo | Framework | Cantidad |
|---|---|---|
| Unitarios | Vitest + React Testing Library | **247 tests (41 archivos)** |
| UI y accesibilidad | Vitest + Testing Library | `ui-a11y.test.tsx` (8) + `resource-layer.test.tsx` (3) + `ui-ssr.test.tsx` (3) + `app-boundary.test.tsx` (1) |
| Motor y rutas | Vitest | `clarification-flow`, `goal-processor`, `messages`, `graph-build`, `response-composer`, `graph-search` (5), `route-meta` (4) |
| Catálogo docente | Vitest | `course-catalog.test.ts` (7): unión academia+campus, deduplicación, `studyContent` y Q&A → módulos |
| Contexto y servicios | Vitest | `brain-context.test.tsx`, `library-service.test.ts` y `core-runtime.test.ts` (cola, memoria, storage y `appBridge`) |
| RAG y operación | Vitest | `rag-timeout` (5), `rag-text` (10), `rag-telemetry` (5), `rag-reranker` (5), `rag-chunker-lazy` (3), `observability` (18), `seo-jsonld` (5), `ci-hardening` (7), `log-rotation` (5) y `ops-config` (6) |
| Front y movimiento | Vitest | `motion` (3), `front-hardening` (3) y `graph-serialize` (3) |
| Grafo | Vitest | `louvain.test.ts` (5): cliques, puente, determinismo, modularidad y entradas inválidas |
| Datos e integridad | Vitest | `golden-dataset`, `graph-integrity` y `taz-consistency` (`*.data.test.ts`) vía `npm run test:data` (24) |
| Evaluación RAG | `scripts/eval-ragas.ts` | 100 queries golden (glosario, receta, comunidad, course32, biblioteca, mito, pilar) |
| E2E | Playwright | 6 specs (arranque único API + front) |
| TypeScript | `tsc --noEmit` | 0 errores (build estable) |
| ESLint | `eslint src` | 0 errores; 313 avisos (71 de `jsx-a11y`) como deuda, tope 400 en CI |
| Cobertura | `@vitest/coverage-v8` | 31,98 % statements / 20,83 % branches / 25,64 % functions / 33,33 % lines (umbral activo 31/20/25/32) |

**Calidad garantizada por:**
- Quality gate en pipeline CI (lint, eslint, tests, datos, cobertura y build)
- Patrón Strangler Fig con validación por componente
- Fallback seguro (Gemini no disponible → respuesta local)
- Build de producción verificado: `index` 200,27 KB gzip + `dist/sitemap.xml` + `dist/og-default.jpg`

**Deuda conocida:** `npm audit` reporta 18 vulnerabilidades (3 moderate, 15 high) en devDependencies añadidas en la Etapa 3; no entran al bundle.

---

## 9. Despliegue

### 9.1 Comandos

```bash
npm run dev              # Frontend (Vite, :3000)
npm run api              # Backend (Express, :3001)
npm run api:dev          # Backend con watch
npm run build            # Build producción → dist/
npm run rag:library      # Indexar library/ (indexador nuevo, recomendado)
npm run rag:legacy       # Indexar con chunker legacy
npm run rag:reindex      # Alias de rag:legacy
npm run lint             # TypeScript check (tsc --noEmit)
npm run test             # Tests unitarios (vitest)
npm run test:data        # Tests de integridad: golden dataset, grafo, TAZ
npm run test:rag         # Evaluacion MRR del Golden Dataset
npm run test:e2e         # Tests E2E Playwright
npm run docs:sync        # Sincronizar documentacion automatica
```

### 9.2 Variables de Entorno

| Variable | Propósito |
|---|---|
| `GEMINI_API_KEY` | API key para Gemini 2.0 Flash |
| `PORT` / `API_PORT` | Puerto del servidor Express (default: 3001) |
| `SITE_URL` | Dominio canónico (default `https://agriculturaantigua.com`); alimenta sitemap, JSON-LD, Open Graph y Swagger |
| `ALLOWED_ORIGINS` | Lista blanca de CORS en producción |
| `ADMIN_API_KEY` | Clave obligatoria para `/api/metrics` en producción |
| `DATA_ENCRYPTION_KEY` | Clave de cifrado de datos sensibles (fail-fast en producción) |
| `REDIS_PASSWORD` | Contraseña de Redis en Docker Compose |
| `CORS_ORIGIN` | Origen permitido para CORS en desarrollo |
| `DISABLE_HMR` | Deshabilitar HMR en entornos headless |

---

## 10. Estructura del Repositorio

```
src/
├── main.tsx                     # Entry point
├── App.tsx                      # Componente raíz
├── components/                  # UI components
│   ├── Modal.tsx                # <dialog> nativo con focus trap
│   ├── AccessibilityToolbar.tsx # Única UI de tema/accesibilidad
│   ├── ResourceLayer.tsx        # Recurso con loading/error/reintento
│   ├── blocks/                  # PageRenderer, types
│   └── workspace/               # PanelContentView, widgets
├── core/                        # Motor interno
│   ├── appBridge.ts             # Puente UI con registro/cleanup
│   ├── engine/                  # GoalProcessor, IntentAnalyzer, TaskPlanner, ResponseComposer
│   ├── knowledge/               # Graph + fuzzy search
│   └── search/                  # UnifiedIndex
├── contexts/                    # AuthContext, BrainContext, ProgressContext, UIContext
├── hooks/                       # useKnowledge, useMediaQuery/useIsMobile
├── services/                    # library.service (16 getters), index-data
├── types/                       # knowledge, community, courses, users, biblioteca
├── constants/                   # routes, routeMeta, membership
├── utils/                       # formatters, storage
└── __tests__/                   # Vitest tests (13 archivos, 84 tests)

server/
├── index.ts                     # Express server
├── status.ts                    # Manifiesto de endpoints (fuente de Swagger)
├── swagger.ts                   # Swagger UI derivado del manifiesto
├── routes/                      # rag, knowledge
└── rag/                         # Pipeline RAG completo + similarity/reindex-progress

shared/
└── site.ts                      # SITE_URL, rutas y buildSitemap()

scripts/
└── generate-sitemap.ts          # postbuild → dist/sitemap.xml

library/
├── metadata/                    # index.json (72 ítems) + 8 datasets JSON (glosario, comunidad, grafo, portada)
└── content/                     # 71 archivos Markdown source (41 cursos, 11 artículos, 7 glosarios, 5 manuales, 4 recetas, 3 research)
```

---

## 11. Historial de Versiones

| Versión | Fecha | Cambios Principales |
|---------|-------|---------------------|
| 1.0.0 | 2026-06 | Lanzamiento inicial con motor goal-oriented |
| 1.3.0 | 2026-07 | Correcciones: duplicación de paneles, layers, compatibilidad ESM |
| 1.4.0 | 2026-07-19 | Migración Strangler Fig: UI → libraryService |
| 2.0.0 | 2026-07-20 | Cierre de Strangler Fig: src/data/ eliminado, fuente única en library/ |
| 2.1.0 | 2026-07-21 | Rediseño visual con estética 3D moderna (glassmorphism, bento grid, Framer Motion) |
| **2.2.0** | **2026-07-21** | **Grafo de Conocimiento + TERRA + Motor RAG robusto** — Comunidad QA (2,934 pares), glosario 65 términos científicos, unificación de nodos (4,446), relaciones semánticas (20,470), embedding optimizado (title+tags), boosting por tags/categoría, system prompt TERRA con routing glosario↔comunidad |
| **2.3.0** | **2026-07-28** | **Extracción de Conocimiento + TAZ v1.2 + Testing debt** — Documento A (agricultores, 11 KB, 10 secciones) y Documento B (desarrolladores, 6.7 KB, 6 secciones) extraídos de CONOCIMIENTO_COMPLETO.md. TAZ actualizado: 7 patrones, 13 bugs, 9 lecciones. Script `run_extraction.py` documentado como P-007 Golden. **Tests nuevos (16):** golden-dataset.test.ts, graph-integrity.test.ts, taz-consistency.test.ts. Scripts: `npm run test:data`, `npm run test:rag`, `npm run docs:sync`. **Golden dataset corregido:** 9/20 queries mal mapeadas reparadas. MRR real: 0.168 (+102% vs baseline erróneo). |
| **2.4.0** | **2026-07-28** | **Threshold 0.3 + tags coloquiales + MRR +103%** — Umbral de búsqueda reducido 0.5→0.3 en `chroma.ts:113` y `eval-rag-mrr.ts:73`. Tags coloquiales agregados a 25 nodos y sincronizados a 2,170 vectores para activar +30% boosting por tags. MRR: 0.168 → 0.3405 (+103%). Hit@1: 15%→25%, Hit@5: 20%→40%, Hit@10: 35%→50%. Pendiente: regenerar vectores completos (1,783 chunks perdidos por truncamiento durante reindex). |
| **2.5.0** | **2026-07-30** | **Rediseño UX con carousels + contenido de cursos restaurado** — Sidebar colapsable (`Sidebar.tsx`), Carousel reutilizable (`Carousel.tsx`), carousels en Home (7 secciones), Comunidad (por tema, 15 ítems max), Recursos (5 carousels) y Campus (Cursos por categoría: suelo, biofabrica, nutricion, clima, plagas). Flag `layoutNew` en `UIContext` controla el nuevo layout (`OldLayout`/`NewLayout`). Nuevo endpoint `GET /api/knowledge/course/:id` restaura questions/practicalTests/studyContent/farmerNote de los 32 cursos avanzados desde `agricultura-antigua-export.json`; el modal "Material de Estudio" consume este endpoint. |
| **2.6.0** | **2026-07-31** | **Tema visual cientifico + formulario de comunidad + heros mejorados** — Fondos degradados por pagina con paletas tematicas (acero, esmeralda, cabernet, eco, ocra, lila) y luces cristalinas (`bg-scientific-*`). Endpoint `POST /api/knowledge/community-question` + `QuestionForm` colapsable con selector de contacto (5 metodos), persistencia en `rag_data/user-questions.json`. Heroes con imagen a plena visibilidad (overlay transparente) en las 7 paginas; imagen de Campus reemplazada por centro educativo antiguo (verificada HTTP 200; la anterior daba 404). |
| **2.7.0** | **2026-11-17** | **Remediación P0–P4: Etapas 1 y 2** — P0 cerrado (25/25). Etapa 1: Chroma/Redis sin puertos públicos, Redis con `requirepass`, CSP en Nginx, reindex resumible sin doble conteo, dimensiones de embeddings validadas, `/api/metrics` protegido, shutdown ordenado, dominio único `SITE_URL` + `dist/sitemap.xml`, Swagger desde manifiesto. Etapa 2: tema único en `UIContext` (`dark-mode`, clave `agricultura-antigua-a11y`), `ErrorBoundary` sin mensajes técnicos, ARIA en Sidebar/chat/toolbar, overlays con `<dialog>` y focus trap, `h-dvh`, footer legible, `ResourceLayer` con estados y reintento, `appBridge` con cleanup. Tests 74 → **84**; build 198,35 KB gzip. |
| **2.8.0** | **2026-11-17** | **Remediación P0–P4: Etapa 3 (calidad y motor)** — `npm run lint` en dos capas con `jsx-a11y`, gate de cobertura (29/18/23/30), jobs `eslint`/`test-data`/`coverage`, `test:data` por patrón, Playwright con `webServer` en array y sin `sleep`, caché de red positiva/negativa/dedupe, `clarificationFlow` único, historial de chat a 60 mensajes, grafo con `shared-tag` y ventana acotada, caché de respuestas con `intent`. Tests 84 → **110** (19 archivos); cobertura 29,58 % stmts; build 198,82 KB gzip. |
| **2.9.0** | **2026-11-18** | **Remediación P0–P4: Etapa 4 (RAG, SEO y operación)** — `withTimeout`/`TimeoutError` con `AbortController` en Gemini (20 s) y Chroma (8 s); `slugifyId` con SHA-1 y `chunkText` compartido con metadata de troceo; histogramas Prometheus reales (`_bucket`, `+Inf`, `_sum`, `_count`) y tracing con `AsyncLocalStorage`; `og:image` 1200×630, JSON-LD único (Organization/WebSite estáticos + breadcrumb/WebPage por ruta) y Twitter Cards con `name`; CI con `permissions` mínimos, `concurrency`, trigger `tags: v*` y Docker/deploy solo en `main`/tags. Tests 110 → **152** (24 archivos); cobertura 29,70 % stmts; build 198,69 KB gzip. Audita: 65 cerrados / 3 parciales / 49 vigentes / 2 no verificables. |
| **3.0.0** | **2026-11-18** | **Remediación P0–P4: Etapa 5 (deuda residual P1/P3/P4)** — telemetría del fallback de Chroma (`rag_chroma_fallback_total`, `rag_chroma_available`) con degradación de `query`/`add`/`count` a JSON; `getLibraryData()` memoizado; reranker con import dinámico, timeout de 15 s y scores validados; `finally` en spans y cabeceras de traza opt-in; `graph-serialize.ts` sin campos de trabajo y reporte de integridad único; `LOG_FILE` con rotación y `rag-eval` a 60 min; `motion.ts` con movimiento reducido y CSS sin duplicados. Tests 152 → **186** (32 archivos); cobertura 29,77 % stmts / 31,15 % lines; build 198,75 KB gzip. Audita: 93 cerrados / 3 parciales / 21 vigentes / 2 no verificables. |
| **3.1.0** | **2026-11-19** | **Remediación P0–P4: Etapa 6 (calidad verificable y robustez)** — `ErrorBoundary` global y por ruta con `resetKey`; `MessageQueue` con `AbortSignal` y contadores en `useRef`; `feedbackStats` en estado; tests de cola, memoria y `setDebounced`; guardas SSR en `UIContext` y toggle de layout con `aria-pressed`; `engine:fallback` observable; huérfanos del grafo < 2 %, `taz-consistency` autorreferencial y `golden-mapping` en `shared/`; `eslint` tras `test`; volúmenes con nombre para Chroma/Redis; Louvain multinivel con modularidad real. Tests 186 → **221** (37 archivos); cobertura 31,98 % stmts / 20,83 % branches / 25,64 % funcs / 33,33 % lines; build 199,14 KB gzip. Audita: 109 cerrados / 2 parciales / 6 vigentes / 2 no verificables. |

---

## 12. Evaluación RAG (Golden Dataset)

> **Estado actual (2026-12-08):** esta sección es el histórico del golden legacy de 20 queries y **no es comparable** con el benchmark vigente. El benchmark actual usa **40 consultas ES y 24 EN** y mide recuperación densa e híbrida: **MRR 0.861 ES** (mejor RRF) y **MRR 0.667 EN** (mejor RRF; el adaptativo 0.8/0.2 da 0.633). El boosting se eliminó (hundía el MRR de 0.855 a 0.155); el `0.668` que aparece en documentos antiguos corresponde al golden de 100 queries y el `0.696` EN del ADR 009 es de 2026-11-29, anterior a F3. Ver `docs/knowledge-architecture/01-current-state-audit.md` §9 y §12.

Dataset de 20 queries (10 conceptuales, 10 prácticas). Evolución tras correcciones y ajustes.

### Línea base (v2.0)

| Métrica | Valor | Interpretación |
|---------|-------|----------------|
| MRR (threshold 0.5) | 0.0833 | Embeddings de summary técnico no capturan queries coloquiales |
| Hit@1 | 5% (1/20) | |
| Hit@5 | 10% (2/20) | |

**Diagnóstico original:** Chunks de glosario usaban `summary` técnico; 40% del golden dataset mapeado a fuentes incorrectas.

### Corrección 1: Golden dataset reparado + embedding title-ponderado (v2.3)

Se corrigieron 9/20 queries mal mapeadas (verificación contra `comunidad-qa.json` y glosario). El fix de `embeddingText` (`title + tags + title + summary`) ya estaba desplegado en `chunker.ts:191-193`.

| Métrica | Valor |
|---------|-------|
| MRR (0.5 threshold) | 0.1680 |
| Hit@1 | 15% (3/20) |
| Hit@5 | 20% (4/20) |
| Hit@10 | 35% (7/20) |

### Corrección 2: Threshold 0.3 + tags coloquiales (v2.4)

- Threshold de búsqueda reducido 0.5→0.3 en `chroma.ts:113` y `eval-rag-mrr.ts:73`
- Tags coloquiales agregados a 25 nodos clave (ej: `inoculantes`, `micorrizas`, `botrytis`, `germinacion`) para activar +30% boosting
- Tags sincronizados a 2,170 vectores en `vectors.json`

| Métrica | Valor | vs v2.3 |
|---------|-------|---------|
| **MRR** (threshold 0.3) | **0.3405** | +103% |
| Hit@1 | 25% (5/20) | +10pp |
| Hit@3 | 35% (7/20) | — |
| Hit@5 | 40% (8/20) | +20pp |
| Hit@10 | 50% (10/20) | +15pp |

**Queries con peor ranking:** `comunidad:qa-0793` (rank 304), `comunidad:qa-0983` (172), `comunidad:qa-0304` (139), `comunidad:qa-0043` (97), `glosario:micorrizas` (89). Causa: contenido corto en QA entries → embedding débil. El +30% boosting por tags compensa parcialmente.

**Archivos clave:** `rag_data/golden-dataset.json`, `scripts/eval-rag-mrr.ts`, `server/rag/chroma.ts`, `server/rag/chunker.ts`

---

## 13. Observaciones para Auditoría

1. **Fuente de contenido**: `library/metadata/index.json` es el catálogo central y el contrato de rutas, pero **no es la única fuente de datos**: el glosario vive en 5 representaciones completas + 1 subconjunto y la comunidad Q&A en 2 copias. La auditoría del 2026-11-30 cuantifica la duplicación (ver `docs/knowledge-architecture/01-current-state-audit.md`).
2. **Cero imports legacy**: `src/data/` fue eliminado (34 archivos, ~28,000 líneas). No hay imports activos desde esa ruta.
3. **API unificada**: los 22 endpoints activos se documentan en Swagger UI (`/api/docs`) a partir del manifiesto de `server/routes/status.ts`; un test compara ambas listas y no hay rutas fantasma.
4. **Seguridad por capas**: Helmet + CSP + rate limiting + Zod + sanitización XSS + sin secretos en repositorio.
5. **RAG híbrido**: Vector store + grafo fuzzy + proveedores locales/remotos combinados para máxima cobertura.
6. **Auto-aprendizaje**: El sistema retiene conocimiento nuevo sin reindexar manualmente (localStorage + servidor).
7. **Disponibilidad**: Fallback local garantiza operación incluso sin API key de Gemini.
8. **Evolución controlada**: Patrón Strangler Fig documentado con ADR-001 en `docs/adr/`. Cada fase fue validada individualmente.
9. **16 getters en libraryService**: Capa de abstracción completa para componentes React. Calidad garantizada por quality gate.
10. **5.089 vectores RAG sin boosting**: recuperación híbrida denso + BM25 (0.5/0.5 ES, 0.8/0.2 EN) con dedupe por título y threshold 0.3. Benchmark vigente (2026-12-08): MRR **0.861 ES** (mejor RRF, gate ≥ 0.811) / **0.667 EN** (gate ≥ 0.676 pendiente; el 0.696 del ADR 009 es anterior a F3 y se midió igual con los índices previos, así que F6 no lo movió). Índice sin duplicados de embedding (1.050 → 0) y con `updated_at`/`author` verificados por `rag:verify`.
11. **2.468 Q&A canónicas de comunidad** (+115 variantes enlazadas) categorizadas en 8 áreas (Suelos, Plagas, Biofertilizantes, Bioinsumos, Riego, Casos de Éxito, Intercambio de Semillas, General).
12. **1.383 términos de glosario** (fuente única, 0 duplicados) con Divulgación Progresiva: `simple_definition`, `technical_definition`, `key_concepts`, `difficulty` y `route`.
13. **Grafo de 3.851 nodos y 29.916 relaciones**: conexiones semánticas por solapamiento de tags y matching de conceptos clave.
14. **TERRA con routing inteligente**: System prompt diferencia preguntas conceptuales (glosario) de prácticas (comunidad), cita fuentes y sugiere nodos relacionados.
15. **Extracción de Conocimiento completada**: `CONOCIMIENTO_COMPLETO.md` (451 líneas) dividido en Documento A (11 KB, audiencia agricultores) y Documento B (6.7 KB, audiencia desarrolladores). Script `run_extraction.py` en la raíz del proyecto.
16. **TAZ v2.6.5**: 22 patrones reutilizables, 58 bugs históricos, 25 lecciones y 28 decisiones. Consistencia validada automáticamente vía `npm run test:data` (`taz-consistency`).
17. **Testing debt cubierta**: 3 archivos de test (16 tests) que validan integridad del golden dataset, consistencia del grafo y sincronización de TAZ. Scripts `npm run test:data` y `npm run test:rag`.
18. **P0 cerrado en ejecución**: 25/25 hallazgos de seguridad verificados (auth fail-fast, `trust proxy`, CSP, rate limiting real, límites de body y validación Zod). Evidencia en `docs/audit/P0-VERIFICACION-2026-11-15.md`.
19. **Etapa 1 (bloqueantes)**: Chroma y Redis sin puertos públicos, Redis con `requirepass`, CSP en Nginx, reindex por lotes resumible sin doble conteo, dimensiones de embeddings validadas, `/api/metrics` protegido, shutdown ordenado, dominio único y sitemap generado en build.
20. **Etapa 2 (front end y accesibilidad)**: tema único en `UIContext` (clase `dark-mode`, clave `agricultura-antigua-a11y` con migración), `ErrorBoundary` sin mensajes técnicos, ARIA en Sidebar/chat/toolbar, overlays con `<dialog>` nativo y focus trap, `h-dvh`, footer legible, `ResourceLayer` con estados y reintento, puente de UI con cleanup.
21. **Verificación v2.7.0**: `npm run lint` limpio, **84/84 tests** (13 archivos), build 198,35 KB gzip + `dist/sitemap.xml`; smoke en navegador con una sola clave de storage, clase `dark-mode` aplicada/retirada y sin errores de UI.
22. **Límites conocidos**: `docker compose up` y `nginx -t` no se pudieron ejecutar en el equipo de desarrollo (Docker no instalado); falta una pasada axe/Lighthouse y focus trap con teclado real en móvil. Quedan abiertos F-01 (duplicación de layouts), F-09 (reduced motion), N-15 (Suspense pendiente), N-16 (no verificable) y H-06 (SSR/localStorage).
23. **Pipeline de docs**: `npm run docs:sync` genera `agricultural_knowledge/README.md` automáticamente desde metadatos del proyecto.
24. **MRR mejorado +103%**: Threshold 0.5→0.3 + tags coloquiales en 25 nodos elevaron MRR de 0.168 a 0.3405. El embeddingText con título ponderado (desplegado en v2.2) resultó más efectivo que el reindex completo. Queda pendiente regenerar vectores completos (5,708) para recuperar 1,783 chunks perdidos por truncamiento.
25. **Rediseño UX con carousels (v2.5)**: Navegación inspirada en Spotify con sidebar colapsable y carousels horizontales por tema en Inicio, Comunidad, Recursos y Campus. Feature-flag `layoutNew` permite A/B entre el layout legacy y el nuevo.
26. **Contenido de cursos restaurado (v2.5)**: El gap de datos heredado del Strangler Fig (cursos sin questions/studyContent) se resolvió con `GET /api/knowledge/course/:id` leyendo `agricultura-antigua-export.json`, sin duplicar datos en `library/`.

27. **Tema visual cientifico (v2.6)**: Cada pagina con fondo degradado tematico (acero, esmeralda, cabernet, eco, ocra, lila) y luces cristalinas (orbes, sparkles, grid) mediante clases `bg-scientific-*` y paletas `--color-*` en `@theme`. Selectores `:is()` comparten animaciones entre todas las variantes.
28. **Formulario de comunidad (v2.6)**: `POST /api/knowledge/community-question` valida 5 metodos de contacto y persiste sin BOM en `rag_data/user-questions.json`; `QuestionForm` colapsable integra el flujo sin reindexar el RAG.
