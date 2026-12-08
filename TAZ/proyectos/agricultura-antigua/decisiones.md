# Decisiones — Agricultura Antigua

> Registro de decisiones arquitectónicas clave con contexto, opciones y resultado.

---

## D-001: Layer vs Workspace Panel

| Campo | Detalle |
|---|---|
| **Contexto** | El asistente mostraba dos ventanas con el mismo contenido |
| **Problema** | `buildLayers()` y `createWorkspace()` apuntaban al mismo resourceId |
| **Opciones** | (a) Eliminar layers, solo workspace (b) Eliminar workspace, solo layers (c) Coordinar ambos |
| **Decisión** | (c) Coordinar: `buildLayers()` filtra resourceIds que ya tienen `open-panel` en el plan |
| **Resultado** | Una ventana por recurso. Si hay panel, no hay layer. |
| **Confianza** | 0.95 — Probado y funciona |

---

## D-002: Búsqueda por ID exacto vs textual

| Campo | Detalle |
|---|---|
| **Contexto** | Al hacer clic en sugerencia "Abrir X", se abría un recurso diferente |
| **Problema** | `openResourceLayer()` usaba `searchNodes(resourceId)` que es búsqueda textual |
| **Opciones** | (a) Solo `getNode()` (b) `getNode()` con fallback a `searchNodes()` |
| **Decisión** | (b) `getNode(id) ?? searchNodes(id)[0]` |
| **Resultado** | Lookup exacto primero, búsqueda como respaldo |
| **Confianza** | 1.0 — Fix definitivo |

---

## D-003: Reindexación asíncrona en POST /learn

| Campo | Detalle |
|---|---|
| **Contexto** | POST /api/rag/learn tardaba minutos en responder |
| **Problema** | Llamaba a `runIndexer()` que genera ~3863 embeddings (~1s c/u) |
| **Opciones** | (a) Reindex síncrono (b) Reindex asíncrono (c) No reindexar |
| **Decisión** | (c) Responder sin reindex. Reindex explícito via POST /api/rag/reindex |
| **Resultado** | Endpoint responde en < 100ms |
| **Confianza** | 0.90 — Sacrifica actualización automática por rendimiento |

---

## D-004: ESM sobre CommonJS

| Campo | Detalle |
|---|---|
| **Contexto** | Server crasheaba con `__dirname is not defined` |
| **Problema** | `"type": "module"` en package.json — `__dirname` no existe en ESM |
| **Opciones** | (a) Cambiar a CommonJS (b) Usar `fileURLToPath` (c) Usar `import.meta.dirname` (Node 21+) |
| **Decisión** | (b) `fileURLToPath(import.meta.url)` |
| **Resultado** | Compatible con Node 18+ |
| **Confianza** | 1.0 — Estándar de la industria |

---

## D-005: Glosario modular vs archivo único

| Campo | Detalle |
|---|---|
| **Contexto** | Glosario creció de ~8 a ~1512 términos |
| **Problema** | Archivo único `herramientas.ts` era inmanejable |
| **Opciones** | (a) Un solo archivo gigante (b) Varios archivos por tema (c) Base de datos |
| **Decisión** | (b) 6 archivos modulares en `src/data/glosario/` |
| **Resultado** | Mantenible, cada archivo < 800 líneas |
| **Confianza** | 1.0 — Clara mejora de organización |

---

## D-006: Auto-aprendizaje vía localStorage + servidor

| Campo | Detalle |
|---|---|
| **Contexto** | Necesidad de que el asistente aprenda de feedback de usuarios |
| **Problema** | Sin feedback, el asistente no mejoraba con el uso |
| **Opciones** | (a) Solo servidor (b) Solo cliente (c) Cliente + servidor |
| **Decisión** | (c) Dual: localStorage inmediato + POST /api/rag/learn fire-and-forget |
| **Resultado** | Respuesta inmediata al usuario + persistencia servidor |
| **Confianza** | 0.85 — El dual puede causar inconsistencias temporales |

---

## D-007: Tema visual por página con paletas `@theme` + luces cristalinas

| Campo | Detalle |
|---|---|
| **Contexto** | v2.6 — las páginas tenían fondo uniforme; el proyecto perdió el look "científico/ancestral" |
| **Problema** | Fondo genérico sin identidad visual; cada página sin personalidad temática |
| **Opciones** | (a) Un solo tema global (b) Tema por página con clases dedicadas (c) Themes intercambiables en runtime |
| **Decisión** | (b) Paletas `--color-*` en `@theme` + clases `.bg-scientific-*` por página; selectores `:is(.orb, .sparkle, .grid)` comparten animaciones |
| **Resultado** | 7 fondos temáticos (steel, jade, cabernet, eco, ocra, lila) con luces cristalinas; heroes a plena visibilidad |
| **Confianza** | 0.85 — Probado en build; costo de mantenimiento bajo (variables + una clase por página) |

---

## D-008: Persistir preguntas de comunidad en JSON con endpoint propio

| Campo | Detalle |
|---|---|
| **Contexto** | Formulario "nueva pregunta" en Comunidad |
| **Problema** | No existía ruta para guardar preguntas de usuarios; CommunityQ&A era solo lectura |
| **Opciones** | (a) Reusar POST /api/rag/learn (b) Endpoint dedicado `/api/knowledge/community-question` |
| **Decisión** | (b) Endpoint dedicado con validación de 5 métodos de contacto (uno obligatorio), persistencia en `rag_data/user-questions.json` con `fs.writeFileSync` + newline final (sin BOM en Windows) |
| **Resultado** | 201 con la pregunta guardada; `QuestionForm` colapsable en la página Comunidad |
| **Confianza** | 0.90 — Validación y persistencia probadas |

---

## D-009: Middleware de seguridad centralizado + validación declarativa por ruta

| Campo | Detalle |
|---|---|
| **Contexto** | Remediación P0 (`docs/audit/P0-VERIFICACION-2026-11-15.md`): bypass de auth, body sin límite, rate limit inexistente |
| **Problema** | Cada router reimplementaba auth, límites y parseo; el bypass en `/reindex` y `/learn` nació de un import mal resuelto entre `rag.ts` y `knowledge.ts` |
| **Opciones** | (a) Middleware inline por ruta (b) Middlewares compartidos en `server/middleware/` + esquemas Zod por endpoint |
| **Decisión** | (b) `auth.ts` (API key), `rate-limit.ts` (express-rate-limit con MemoryStore y límites por env) y Zod con `max()` en cada body; `express.json` global a 100 KB |
| **Resultado** | 401 sin `x-api-key`, 429 con `Retry-After`, 413 por encima de 100 KB y 400 con detalle de campo; sin ciclos de import (`rag ↔ knowledge`) |
| **Confianza** | 0.95 — Verificado en ejecución (cabeceras `X-RateLimit-*`, 413 y 429 reales) |

---

## D-010: Dominio canónico único `agriculturaantigua.com` + `SITE_URL`

| Campo | Detalle |
|---|---|
| **Contexto** | Los informes P4 (N-64/N-68/N-69) detectaron cuatro dominios distintos: `.org` en `prerender.ts` y `SEOHead.tsx`, `.com` en `index.html`/`StructuredData`, `.app` en Swagger y `sitemap-index.xml` inexistente en `robots.txt` |
| **Problema** | Cada artefacto (sitemap, JSON-LD, Open Graph, Swagger) declaraba un dominio diferente; los crawlers recibían señales contradictorias |
| **Opciones** | (a) Fijar `.com` en cada archivo (b) Fuente única `shared/site.ts` con `SITE_URL` y helpers de sitemap |
| **Decisión** | (b) `SITE_URL` (default `https://agriculturaantigua.com`) en `shared/site.ts`; `prerender.ts`, `status.ts`, `generate-sitemap.ts`, Swagger y `.env.example` lo consumen; `robots.txt` apunta a `/sitemap.xml` y el build lo genera con `postbuild` |
| **Resultado** | Un solo dominio en build, runtime y documentos; `npm run build` produce `dist/sitemap.xml`; 5 tests de consistencia (`site-config.test.ts`) |
| **Confianza** | 0.95 — Build y tests verificados; falta validar con Search Console |

---

## D-011: Swagger derivado del manifiesto de endpoints

| Campo | Detalle |
|---|---|
| **Contexto** | N-21: Swagger documentaba 17 endpoints de una API anterior; `/api/status` ya listaba las rutas reales |
| **Problema** | Dos listas mantenidas a mano se desincronizan en cada router nuevo |
| **Opciones** | (a) Seguir editando `swagger.ts` a mano (b) Generar `paths` desde `API_ENDPOINTS` y añadir solo los detalles |
| **Decisión** | (b) `server/swagger.ts` recorre `API_ENDPOINTS`; un mapa `DETAILS` añade summary, parámetros y errores por `METHOD path`; un test compara ambos conjuntos en los dos sentidos |
| **Resultado** | 20 endpoints documentados y 0 rutas fantasma; `/api/docs` responde 200 y la CSP específica de Swagger sigue intacta |
| **Confianza** | 1.0 — Test de manifiesto + verificación HTTP |

---

## D-012: Overlays con `<dialog>` nativo y puente de UI con cleanup

| Campo | Detalle |
|---|---|
| **Contexto** | N-17/F-05 (overlays móviles sin `role="dialog"` ni focus trap) y N-07/F-03 (`window.__brain*` escrito en render, sin cleanup) |
| **Problema** | Reimplementar un focus trap a mano es propenso a errores; los globals de render sobreviven al desmontaje y acoplan el motor a `window` |
| **Opciones** | (a) `div` con `role="dialog"` + trap manual (b) `<dialog>` nativo con `showModal()` (c) Mantener los globals y limpiarlos a mano |
| **Decisión** | (b) `src/components/Modal.tsx` monta `<dialog>`, llama `showModal()` (focus trap, Escape y bloqueo de fondo nativos) y cierra en el cleanup. Para el puente, `src/core/appBridge.ts` registra `openResource` en un `useEffect` y devuelve su cleanup; la navegación pasa por `setNavigator` del contexto y ya no hay `window.__brainNavigate` |
| **Resultado** | Ambos overlays móviles son diálogos modales reales; el motor sigue pudiendo abrir recursos sin acoplarse al componente; 7 tests de UI + 3 de `ResourceLayer` |
| **Confianza** | 0.9 — Verificado en jsdom y smoke en navegador; el focus trap nativo requiere una pasada manual con teclado en móvil |

---

## D-013: JSON-LD estático para entidades globales y dinámico solo por ruta

| Campo | Detalle |
|---|---|
| **Contexto** | N-62/N-63: no había `og:image` y `Organization`/`WebSite` se declaraban dos veces (HTML estático + `StructuredData.tsx`) |
| **Problema** | Las entidades globales no cambian por ruta; inyectarlas en cliente duplica `@id` y depende de JS para el SEO básico |
| **Opciones** | (a) Todo en cliente con `StructuredData` (b) Todo en `index.html` con prerender (c) Entidades globales en HTML + breadcrumb/WebPage por ruta en cliente |
| **Decisión** | (c) `index.html` mantiene Organization y WebSite; `StructuredData.tsx` inyecta solo `BreadcrumbList` y `WebPage` y actualiza `og:image`/`twitter:image`; `public/og-default.jpg` es la imagen 1200×630 |
| **Resultado** | 2 bloques JSON-LD estáticos en `dist/index.html`, sin duplicados; la tarjeta social tiene imagen y los tests verifican bytes/dimensiones del JPEG |
| **Confianza** | 0.95 — Test de DOM + build verificado |

---

## D-014: Logs a archivo opt-in con rotación al arranque

| Campo | Detalle |
|---|---|
| **Contexto** | D-12: `logger.ts` creaba `logs/` pero Pino escribía solo a stdout; no había forma de persistir logs ni de evitar que un archivo creciera sin límite |
| **Problema** | Crear un directorio que nadie usa da una falsa sensación de auditoría; escribir siempre a archivo en desarrollo ensucia el repo |
| **Opciones** | (a) Escribir siempre a `logs/app.log` (b) Mantener solo stdout (c) Archivo opt-in con `LOG_FILE` y rotación por tamaño |
| **Decisión** | (c) Sin `LOG_FILE` todo va a stdout (con `pino-pretty` en desarrollo); con `LOG_FILE` se escribe JSON a disco y, al arrancar, `rotateLogFile()` renombra el archivo si supera `LOG_MAX_BYTES` (5 MB por defecto) |
| **Resultado** | `logs/` ya no se crea por artefacto; la rotación tiene fs inyectable y 5 tests; `transport` y `destination` no se mezclan |
| **Confianza** | 0.9 — Decisión de operación; la rotación real en producción no se ejecutó aquí |

---

## D-015: Volúmenes con nombre para estado, bind mounts para contenido

| Campo | Detalle |
|---|---|
| **Contexto** | N-57: `docker-compose.yml` declaraba volúmenes con nombre (`chroma_data`, `redis_data`, `rag_data`, `library`, `logs`) pero todos los servicios usaban rutas del host (`./chroma_data`, `./redis_data`, etc.) |
| **Problema** | Los bind mounts de estado runtime dependen de la ruta y los permisos del host; los volúmenes declarados nunca se usan y confunden la operación |
| **Opciones** | (a) Todo bind mount (b) Todo volumen con nombre (c) Volúmenes con nombre para estado runtime y bind mounts solo para contenido versionado |
| **Decisión** | (c) `chroma_data` y `redis_data` pasan a volúmenes con nombre; `rag_data` y `library` siguen como bind mounts porque son contenido que se inspecciona y se resiembra; `./logs` desaparece porque los logs van a stdout salvo `LOG_FILE` (D-014) |
| **Resultado** | Todos los volúmenes declarados se usan; el estado de Chroma/Redis sobrevive sin depender del cwd del host; test en `ops-config.test.ts` |
| **Confianza** | 0.85 — Validado por configuración y test; `docker compose up` no se ejecutó aquí (Docker no instalado) |

---

## D-016: El catálogo docente se normaliza en el servidor desde `export.json`

| Campo | Detalle |
|---|---|
| **Contexto** | `/academia/:id` reventaba: `libraryService.getCourses()` solo devuelve metadatos del índice (`id`, `title`, `level`) y la vista espera `modules` |
| **Problema** | El contenido real está en `agricultura-antigua-export.json`: 9 cursos en `academia` (con módulos), 32 en `campus` (c3 con `studyContent`, c4–c32 solo con `questions`/`practicalTests`) y 10 documentos |
| **Opciones** | (a) Añadir `modules` al índice de metadatos (b) Parsear los Markdown de `library/content` en el cliente (c) Endpoint que normalice el export a un view-model |
| **Decisión** | (c) `server/knowledge/catalog.ts` construye `CatalogCourse[]` a partir de academia+campus, convierte Q&A y prácticas en módulos y `GET /api/knowledge/courses` lo sirve con caché de 5 min. `getAcademiaCourses()` lo consume y cae a metadatos si el endpoint falla |
| **Resultado** | 41/41 cursos con al menos un módulo; `/campus/suelo-vivo` → `/academia/suelo-vivo` abre el aula con sus 4 módulos; 7 tests en `course-catalog.test.ts` |
| **Confianza** | 1.0 — Endpoint verificado (41 cursos) y vista renderizada en navegador |

---

## D-017: `/campus/:courseId` redirige a Academia

| Campo | Detalle |
|---|---|
| **Contexto** | La ruta `/campus/:courseId` existía pero `CampusSection` no lee `useParams`, así que el enlace mostraba el catálogo como si nada |
| **Problema** | Duplicar la vista de detalle en Campus obliga a mantener dos aulas; el detalle ya vive en `AcademiaSection` |
| **Opciones** | (a) Implementar el detalle en Campus (b) Redirigir a `/academia/:id` (c) Eliminar la ruta y devolver 404 |
| **Decisión** | (b) `CampusCourseRedirect` usa `<Navigate replace>`; un id inexistente acaba en `/academia` sin romper el ErrorBoundary |
| **Resultado** | Un solo aula que mantener; deep links antiguos siguen funcionando |
| **Confianza** | 1.0 — Verificado en navegador con `suelo-vivo` (workspace) y c4 (catálogo) |

---

## D-018: No cambiar el modelo de embeddings ni reindexar todavía

| Campo | Detalle |
|---|---|
| **Contexto** | El RAG del servidor devuelve "humedad en el almacenamiento" para "bocashi paso a paso": `Xenova/bge-base-en-v1.5` es un modelo inglés y comprime las similitudes (0.73 vs 0.55) |
| **Problema** | Cambiar a un modelo multilingüe exige reindexar 5 492 vectores y validar el corpus; el re-ranking tampoco discrimina porque la pipeline `text-classification` devuelve `score: 1` (logit real ≈ -9) |
| **Opciones** | (a) Cambiar modelo + reindexar ahora (b) Arreglar solo el síntoma de los scores y documentar la deuda (c) Quitar el re-ranking |
| **Decisión** | (b) `rerankResults` conserva el ranking de recuperación cuando el spread es < 0.01; el modelo y el índice no se tocan. La relevancia multilingüe queda como deuda explícita |
| **Resultado** | `/api/rag/*` deja de devolver `score: 1` y conserva ~0.7598; el asistente del cliente ya responde sobre Bokashi porque usa el grafo local (P-018) |
| **Confianza** | 1.0 en el fix del score; 0.4 en la relevancia del servidor (deuda pendiente) |

---

## D-019: RAG híbrido (denso + BM25) y fuera el boosting

| Campo | Detalle |
|---|---|
| **Contexto** | D-018 dejó la relevancia del servidor como deuda. Al medir con un benchmark alineado al corpus, el denso solo da MRR 0.855, pero el boosting por etiqueta lo hundía a 0.155: «bocashi paso a paso» devolvía «humedad en el almacenamiento» |
| **Problema** | El coseno de un modelo inglés sobre texto español comprime las similitudes (0.5–0.8) y no separa lo relevante del ruido; el boosting amplificaba etiquetas genéricas en vez de corregir eso |
| **Opciones** | (a) Cambiar a un modelo multilingüe y reindexar (b) Quitar el boosting y quedarse con el denso (c) Quitar el boosting y añadir señal léxica en español |
| **Decisión** | (c) `searchChunks` combina top-3K densos + top-3K BM25 con `0.5 · coseno + 0.5 · BM25 normalizado`; el orden y el score salen de la misma fórmula y se colapsan títulos repetidos. BM25 con tokenización española y expansión a distancia ≤ 1 para términos raros |
| **Resultado** | MRR 0.155 → 0.830, Hit@10 40 % → 97.5 %. «bocashi paso a paso» devuelve primero el protocolo de Bokashi (0.50) y el curso (0.46) |
| **Confianza** | 0.9 — medido en 40 consultas en español; el caso inglés se cubre en D-021 |

---

## D-020: No migrar a un embedding multilingüe

| Campo | Detalle |
|---|---|
| **Contexto** | La intuición tras D-018 era que un modelo inglés explicaba la mala relevancia en español |
| **Problema** | `multilingual-e5-small` exige reindexar 5 492 vectores y mantener un modelo extra |
| **Opciones** | (a) Migrar a e5-small 384d (b) Mantener bge-base-en 768d y dejar el modelo configurable por entorno |
| **Decisión** | (b) Se re-embebió el corpus con e5-small y se midió: MRR 0.831 denso (vs 0.855 de bge-en) y 0.825 en híbrido (vs 0.823). Sin ganancia, con coste de reindexado. `EMBEDDING_MODEL`, `EMBEDDING_DIM` y los prefijos `query:`/`passage:` quedan en entorno por si se quiere repetir la comparación |
| **Resultado** | Se evita una reindexación completa; el benchmark permite repetir la decisión con otro modelo en ~20 min |
| **Confianza** | 0.85 — un benchmark de 40 consultas; el multilingüe podría ganar con consultas en inglés o fuera del vocabulario del corpus |

---

## D-021: Peso de la fusión adaptado al idioma de la consulta

| Campo | Detalle |
|---|---|
| **Contexto** | D-019 fijó 0.5 denso / 0.5 BM25. Con un benchmark en inglés se vio que el BM25 español solo aporta cognados y baja el MRR de 0.619 (denso) a 0.486 |
| **Problema** | Bajar el peso léxico para todos rompería «bocashi paso a paso», que depende de la coincidencia exacta en español |
| **Opciones** | (a) Mantener 0.5/0.5 y documentar la pérdida en inglés (b) Peso fijo 0.8/0.2 para todos (c) Peso según el idioma detectado en la consulta |
| **Decisión** | (c) `isLikelyEnglish(query)` (marcadores `the/how/what/is/and` frente a `el/de/que/con`) elige 0.5/0.5 en español y 0.8/0.2 en inglés. Es una heurística de dos casos, no un detector general |
| **Resultado** | Español igual (MRR 0.830, Hit@10 97.5 %); inglés 0.486 → 0.696, por encima del denso puro (0.619) pero lejos del 0.830 en español. El techo del inglés sigue siendo el modelo, no la fusión |
| **Confianza** | 0.85 — 24 consultas en inglés; el benchmark no cubre consultas mixtas («cómo hago compost tea») |

---

## D-022: Glosario canónico con export derivado y sin tocar los .md

| Campo | Detalle |
|---|---|
| **Contexto** | La auditoría de 2026-11-30 encontró 1.512 filas para 1.383 términos: 110 grupos con `technical_definition` idéntica y 6 con variantes editoriales |
| **Problema** | Colapsar el JSON es mecánico, pero los `.md` tienen 1.562 encabezados (1.512 canónicos + 50 entradas enriquecidas) y no son un derivado limpio |
| **Opciones** | (a) Colapsar y borrar el legacy y los `.md` (b) Colapsar el canónico, regenerar el legacy como export y posponer los `.md` (c) Dejar todo como está |
| **Decisión** | (b) El canónico `glosario-enriquecido-completo.json` queda en 1.383 filas; `glosario-completo.json` se regenera como export `{termino, definicion}`; los `.md` no se tocan hasta una decisión editorial. Las 6 divergencias se exportan completas a `docs/knowledge-architecture/glosario-divergencias.md` |
| **Resultado** | 116 grupos resueltos, 0 duplicados; `index-data.ts` y `/api/knowledge/list` leen el canónico; el grafo queda en 4.317 nodos con 0 huérfanos |
| **Confianza** | 0.9 — el colapso es determinista y reversible por git; las 6 divergencias requieren confirmación humana |

> **Actualización (F2.5, 2026-12-01):** los `.md` ya son derivados. Se verificó
> que las 50 entradas ricas se reproducen desde el canónico y se regeneraron con
> `npm run glossary:md`; ver D-023.

---

## D-023: Los glosarios Markdown son artefactos derivados del canónico

| Campo | Detalle |
|---|---|
| **Contexto** | F2.5 dejó abierta la duda de si regenerar los `.md` perdería las 50 entradas ricas de `glosario-cientifico.md` |
| **Problema** | Los `.md` tenían 1.562 encabezados (179 duplicados) y un texto que no siempre coincidía con el canónico |
| **Opciones** | (a) Dejarlos intactos (b) Regenerarlos perdiendo las entradas ricas (c) Regenerarlos desde el canónico conservando el formato rico |
| **Decisión** | (c) `scripts/export-glossary-markdown.ts` reconstruye los 6 `.md` desde `glosario-enriquecido-completo.json`; las 50 ricas se emiten con `simple_definition`, `technical_definition`, `key_concepts` y `route`, y los tags se completan |
| **Resultado** | 1.562 → 1.383 encabezados, 0 duplicados, 50 ricas intactas, 3 tags completados; las 179 filas retiradas y los 66 textos anteriores quedan en `docs/knowledge-architecture/archive/glosario-md-2026-12-01.json` (`retained: false`) |
| **Confianza** | 0.95 — el generador es determinista e idempotente (`glossary:md:check`), y `glossary-markdown.data.test.ts` fija el contrato |

---

## D-024: El proceso de carga se documenta como contrato operativo, no como guía

| Campo | Detalle |
|---|---|
| **Contexto** | Terra solo ve lo que está en `index.json`, en `knowledge-nodes.json` o en los vectores; un archivo en disco sin registrar es invisible |
| **Problema** | No existía un procedimiento único que dijera dónde vive cada tipo de dato, en qué formato y cómo verificar que llegó al asistente |
| **Opciones** | (a) Guía narrativa en el README (b) Documento operativo con etapas, formatos y puertas de verificación (c) Automatizar la carga con un formulario |
| **Decisión** | (b) `docs/knowledge-architecture/04-proceso-carga-conocimiento.md`: 11 etapas (0–10), mapa de almacenes, formatos por tipo, comandos de verificación y plan de reversión |
| **Resultado** | Un único documento enlazado desde el plan de mejora; distingue almacén canónico de derivados y advierte de los tres errores caros (editar derivados, regenerar nodos con `unify`, reindexar sin copia) |
| **Confianza** | 0.9 — cada paso se contrastó con `chunker.ts`, `knowledge.ts`, `chroma.ts` y los tests de contrato; queda pendiente automatizar la validación de una carga |

---

## D-025: `fullText` se deriva de los `.md` con un comando y los manuales entran al RAG

| Campo | Detalle |
|---|---|
| **Contexto** | Diez documentos y cinco manuales tenían el cuerpo en el `.md` y `fullText` vacío; el chunker solo indexaba `type: document` |
| **Problema** | Terra veía título y descripción, no el contenido; llenar el campo a mano repetía el error y no había ninguna verificación |
| **Opciones** | (a) Copiar el texto a mano en `index.json` (b) Leer el `.md` en cada arranque del chunker (c) Derivar `fullText` con un comando, cubrirlo con un test de catálogo e indexar manuales con cuerpo |
| **Decisión** | (c) `npm run library:fulltext` lee el `.md`, quita frontmatter y Markdown y aplana los volcados JSON; el chunker incluye `manual` cuando hay `fullText` y omite portadas |
| **Resultado** | 14 ítems sincronizados; 5.551 vectores (antes 5.521); los documentos y manuales se recuperan por su contenido; `test:data` 51/51 y MRR 0.830 sin regresión |
| **Confianza** | 0.92 — el comando es idempotente, el test de catálogo detecta el desfase y `rag:reconcile` permite aplicar sin reindexado completo |

---

## D-026: El grafo se valida por invariantes y `strength` se calcula al construir

| Campo | Detalle |
|---|---|
| **Contexto** | `public/knowledge-graph.json` tenía 14 auto-aristas y 16.706 aristas sin `strength`; los conteos del plan (4.317 nodos) ya no describían el grafo real (1.467 nodos tras F1/F2) |
| **Problema** | Un test que fija conteos envejece con cada alta; las auto-aristas venían de etiquetas repetidas con distinta capitalización y nadie las detectaba; sin `strength` no se puede ordenar ni filtrar por relevancia |
| **Opciones** | (a) Fijar los conteos esperados en los tests (b) Limpiar solo el artefacto publicado a mano (c) Corregir el generador y validar invariantes estables en tests unitarios y sobre el artefacto |
| **Decisión** | (c) `addEdge` descarta `sourceId === targetId`; `entriesToNodes` deduplica por `id`; `strength` es obligatorio (1 en curadas, Jaccard completo de etiquetas en inferidas); los tests comprueban IDs únicos, 0 auto-aristas, 0 pares repetidos y `strength` en (0, 1] |
| **Resultado** | 16.706 → 16.729 aristas: 14 auto-aristas retiradas y 37 conexiones recuperadas al no duplicar etiquetas en el índice; 0 duplicados, 100 % con `strength`, 1.467 IDs únicos; `test:data` 56/56; el artefacto pasó de 3.289 a 3.568 KB por el campo nuevo |
| **Confianza** | 0.95 — los invariantes se comprueban en el generador y en el artefacto publicado; los conteos ya no se congelan. Queda pendiente limpiar las 121 auto-relaciones y 484 duplicadas de `knowledge-nodes.json`, que no afectan al chunker |

> **Actualización (2026-12-04):** la limpieza de `knowledge-nodes.json` se ejecutó con D-027: 121 auto-relaciones y 474 pares duplicados retirados, y comunidades recalculadas para los 4.317 nodos.

---

## D-027: Limpiar `knowledge-nodes.json` con un filtro idempotente y recalcular después

| Campo | Detalle |
|---|---|
| **Contexto** | El grafo servidor tenía 34.332 relaciones: 121 auto-relaciones, 474 pares `(id, type)` repetidos y 55 nodos sin `communityLabel`; había 80 comunidades de una ejecución anterior a las últimas altas |
| **Problema** | Regenerar con `unify-knowledge-nodes.ts` + `generate-relations.ts` borra las relaciones enriquecidas (Lección 19); editar a mano no es reproducible; los duplicados y auto-lazos sesgan el grado y la partición de Louvain |
| **Opciones** | (a) Regenerar desde las fuentes canónicas (b) Limpiar el JSON a mano (c) Filtrar el derivado con un comando idempotente y recalcular comunidades después |
| **Decisión** | (c) `npm run graph:clean` retira auto-relaciones, duplicados por `(id, type)` y referencias rotas conservando la mayor `strength`; `npm run graph:communities` recalcula Louvain (semilla 42) y asigna etiqueta a todos los nodos. Ambos admiten `--dry-run`; el segundo también `--file` |
| **Resultado** | 34.332 → 33.737 relaciones (595 retiradas: 121 auto + 474 duplicadas); segunda pasada con 0 cambios; 80 → 14 comunidades, modularidad 0.5737 y 0/4.317 sin etiqueta; `test:data` 58/58 con tests que fallan si vuelven las aristas inválidas |
| **Confianza** | 0.93 — el filtro preserva todo lo que no es inválido y es idempotente; la partición de comunidades cambia porque el grafo cambió, pero es derivada y no la consume el cliente |

---

## D-028: Comunidad Q&A con canónico + variantes, y migración de aristas en el mismo comando

| Campo | Detalle |
|---|---|
| **Contexto** | `comunidad-qa.json` tenía 2.934 filas para 2.468 preguntas: 351 duplicados exactos y 115 respuestas distintas de la misma pregunta; los nodos `comunidad:*` replicaban la duplicación y el RAG indexaba todas las variantes como chunks sueltos |
| **Problema** | Borrar las 466 filas extra pierde matices; regenerar los nodos borra las relaciones curadas (Lección 19); indexar cada variante como chunk duplica resultados en el top-K (Bug 53); limpiar solo el JSON deja el grafo apuntando a nodos retirados |
| **Opciones** | (a) Eliminar todas las filas repetidas (b) Mantenerlas y deduplicar en consulta (c) Canónico + `variants`, migrando nodos y relaciones en el mismo paso |
| **Decisión** | (c) `npm run community:dedupe` conserva la primera fila como canónica, colapsa duplicados exactos, enlaza las respuestas distintas en `variants` y migra `knowledge-nodes.json`: retira los nodos repetidos, une etiquetas, absorbe sus relaciones (deduplicando por `(id, tipo)` y evitando auto-relaciones) y reasigna las entrantes. El `content` del nodo incluye las variantes para el RAG |
| **Resultado** | 2.934 → 2.468 filas (351 exactas + 115 variantes en 81 grupos); 4.317 → 3.851 nodos y 33.737 → 29.916 relaciones; 14 → 9 comunidades y 1 huérfano residual; 5.551 → 5.087 chunks con 84 reembebidos y 468 retirados; MRR 0.861; `test:data` 66/66 y `npm run test` 314/314 |
| **Confianza** | 0.94 — el comando es idempotente y verifica que cada fila canónica tenga nodo; el orden canónico es el del archivo, así que promover otra respuesta es cambiar el orden y volver a ejecutar |

---

## D-029: `index.json` generado desde el frontmatter, con identidad y hash

| Campo | Detalle |
|---|---|
| **Contexto** | El catálogo tenía 73 ítems escritos a mano por tres scripts distintos; 6 sin `id`, 13 `.md` sin identidad, 0 con `contentHash`, `updated_at` o `version`, 4 tipos divergentes entre `.md` y catálogo y 3 títulos distintos |
| **Problema** | Sin un dueño único, cada script podía dejar el índice en un estado diferente; sin hash no se podía detectar un cambio ni un duplicado exacto; y los tipos divergentes hacían que una ficha fuera `home-dataset` en su frontmatter y `document` en el catálogo |
| **Opciones** | (a) Seguir parcheando el JSON a mano (b) Generar el índice desde el árbol de archivos sin frontmatter (c) Frontmatter como fuente y un único generador determinista con hash |
| **Decisión** | (c) `npm run catalog:sync` reconstruye `index.json` desde `library/content/**/*.md` + los datasets; exige `id`, `type` y `title`; deriva `contentHash` (SHA-256 del cuerpo normalizado), `fullText` para documentos/manuales y `updated_at`/`version` desde el frontmatter; las portadas usan su tipo real + `role: "home-view"`; `glosario-completo` se sintetiza desde su canónico. `catalog:check` falla si el índice está desfasado. `export-glossary-markdown` y `sync-library-fulltext` dejan de escribir el índice |
| **Resultado** | 73/73 con `id`, `contentHash`, `updated_at` y `version`; 13 `.md` con identidad; 4 tipos y 3 títulos alineados; 0 hashes duplicados; `test:data` 66/66, suite 322/322, `lint:types` limpio y `graph:integrity` 0 rotas; API con 73 ítems y 8 glosarios |
| **Confianza** | 0.95 — el generador es determinista (orden por ruta y hash del cuerpo), idempotente (`--check` sin cambios) y el test recalcula el hash y compara el frontmatter, así que una edición manual del JSON o un `.md` sin regenerar se detectan |

## D-030: F6 sin rollback ante un gate en rojo, y metadatos de índice solo con fuente real

| Campo | Detalle |
|---|---|
| **Contexto** | F6 reindexaba el RAG con el fix de las partes `__pN` (1.050 duplicados de embedding) y el plan mandaba rollback si el benchmark caía bajo el gate (ES ≥ 0.811, EN ≥ 0.676). El español pasó con 0.861, pero el inglés quedó en 0.667 |
| **Problema** | Revertir por un gate en rojo sin saber si el cambio lo causó devuelve el mismo número y esconde la causa real; y construir los metadatos del índice “para tenerlos” introduce campos sin fuente que después nadie puede corregir |
| **Opciones** | (a) Rollback a `vectors.json` anterior y reintentar más tarde (b) Mantener el índice, medir el mismo benchmark sobre los respaldos previos y abrir la deuda si la caída es anterior (c) Ajustar pesos de fusión hasta pasar el gate inglés |
| **Decisión** | (b), con evidencia: el benchmark EN se corrió contra `vectors-pre-f6.json` y `vectors-pre-f5.json` y dio **0.667 también** (y ES 0.861 en los tres), así que F6 es neutro y el 0.696 del ADR 009 es anterior a F3. Sin rollback, sin tocar pesos (se miden, no se adivinan) y con la caída EN registrada como deuda. En metadatos: solo campos con fuente real (`updated_at` de catálogo/timestamp, `author`), **sin** `license` ni `mediaType`, y en un único constructor (`buildStoredMetadata`) que usan indexar, reconciliar y verificar |
| **Resultado** | ES 0.861 (gate ✅), EN 0.667 (gate ❌ preexistente y documentado), 0 duplicados de embedding, índice 5.089/5.089 con metadatos al día (`rag:reconcile` los refresca sin reembeber), `test:data` 74/74 y suite 323/323 |
| **Confianza** | 0.9 — la atribución es reproducible: cualquier persona puede volver a correr `test:rag -- --vectors=<respaldo>` y obtener el mismo 0.667 |

