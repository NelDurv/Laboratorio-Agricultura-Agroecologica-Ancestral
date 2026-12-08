# Patrones — TAZ

> Scores de confianza: 0.0-1.0. Golden ≥ 0.9, Alta ≥ 0.7, Media ≥ 0.4, Baja < 0.4.

---

## Frontend

### P-001: Arquitectura de Capas vs Paneles
| Campo | Detalle |
|---|---|
| **Confianza** | 0.95 (Golden) |
| **Contexto** | Aplicaciones con UI que muestra recursos desde un asistente conversacional |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Layer = temporal, Panel = persistente. Si un recurso ya tiene workspace panel (`open-panel` task en el plan), no crear layer. Coordinar ambos sistemas para evitar duplicación. |
| **Implementación** | `buildLayers()` filtra resourceIds que tienen `open-panel` tasks (`responseComposer.ts:123-131`) |
| **Alternativas fallidas** | Eliminar layers por completo (se pierde UX de vista rápida); eliminar panels (se pierde persistencia) |

### P-002: Vista de detalle reusable (Layer + Panel)
| Campo | Detalle |
|---|---|
| **Confianza** | 0.60 (Media) |
| **Contexto** | Componentes `*View` y `*PanelView` son virtualmente idénticos |
| **Proyectos** | agricultura-antigua |
| **Descripción** | `ResourceLayer.tsx` y `PanelContentView.tsx` tienen CourseView/CoursePanelView, DocumentView/DocumentPanelView, etc. Cambiar uno implica cambiar el otro. |
| **Propuesta** | Extraer a componentes compartidos en `src/components/shared/` |
| **Riesgo** | Refactor grande; validar que no rompa la separación layer vs panel |

### P-003: Búsqueda semántica con fallback
| Campo | Detalle |
|---|---|
| **Confianza** | 1.0 (Golden) |
| **Contexto** | Cualquier sistema con grafo de conocimiento |
| **Proyectos** | agricultura-antigua |
| **Descripción** | `getNode(id)` → lookup exacto por ID. `searchNodes(query)` → búsqueda textual + semántica. No son intercambiables. Siempre preferir `getNode()` cuando se tiene un ID exacto. |
| **Implementación** | `const node = getNode(resourceId) ?? searchNodes(resourceId)[0]` |
| **Alternativas fallidas** | Usar `searchNodes()` para lookup por ID (devuelve el mejor match textual, no el ID exacto) |

## Backend

### P-004: Endpoints pesados fuera del request handler
| Campo | Detalle |
|---|---|
| **Confianza** | 0.90 (Golden) |
| **Contexto** | APIs que realizan operaciones computacionalmente intensivas |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Operaciones como `runIndexer()` (~3863 embeddings) no deben ejecutarse dentro de un POST handler. Responder inmediatamente y delegar a procesos separados o endpoints explícitos. |
| **Implementación** | POST /api/rag/learn responde sin reindex. POST /api/rag/reindex para reindex explícito. |
| **Alternativas fallidas** | Reindex síncrono (timeout de minutos); reindex asíncrono con worker (complejidad adicional innecesaria) |

### P-006: PYTHONIOENCODING para scripts con Unicode en Windows
| Campo | Detalle |
|---|---|
| **Confianza** | 0.95 (Golden) |
| **Contexto** | Python scripts en Windows PowerShell que imprimen emoji o caracteres Unicode |
| **Proyectos** | agricultura-antigua |
| **Descripción** | La terminal de Windows usa cp1252 por defecto, que no soporta emoji (✅🎉🔍) ni muchos caracteres Unicode. `print()` con emoji lanza `UnicodeEncodeError`. |
| **Implementación** | `$env:PYTHONIOENCODING='utf-8'; python script.py` en PowerShell, o eliminar emoji de `print()`. Alternativa: usar logging sin emoji. |
| **Alternativas fallidas** | `chcp 65001` (no siempre funciona); eliminar emoji manual (pierde feedback visual) |

### P-007: Regex raw string en Python: `\n` vs `\\n`
| Campo | Detalle |
|---|---|
| **Confianza** | 1.0 (Golden) |
| **Contexto** | Cualquier script Python que use `re.search()` con raw strings `r"..."` |
| **Proyectos** | agricultura-antigua |
| **Descripción** | En `r"..."`, `\n` es un salto de línea real. `\\n` es la cadena literal de dos caracteres: backslash + n. Usar `\\n` en una raw string hace que el regex busque el texto `\n` en lugar de un newline. |
| **Implementación** | `re.search(r"sección(.*?)\n## ", content, re.DOTALL)` — con `\n` simple. Nunca duplicar el backslash dentro de raw strings. |
| **Alternativas fallidas** | No usar raw string y escapar manualmente (menos legible); usar `re.escape()` (no aplica) |

### P-005: ESM compatibility
| Campo | Detalle |
|---|---|
| **Confianza** | 1.0 (Golden) |
| **Contexto** | Proyectos Node con `"type": "module"` en package.json |
| **Proyectos** | agricultura-antigua |
| **Descripción** | En ESM no existen `__dirname`, `require`, `module.exports`. Usar `fileURLToPath(import.meta.url)` para rutas absolutas. |
| **Implementación** | `const __dirname = path.dirname(fileURLToPath(import.meta.url))` |
| **Alternativas fallidas** | Cambiar a CommonJS (pierde compatibilidad con ecosistema moderno); `import.meta.dirname` (solo Node 21+) |

### P-008: Fondos temáticos científicos con paletas `@theme` + `:is()`
| Campo | Detalle |
|---|---|
| **Confianza** | 0.85 (Alta) |
| **Contexto** | Apps con varias páginas/secciones que necesitan identidad visual distinta |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Cada página define una paleta `--color-*` en `@theme` y una clase `.bg-scientific-*` que pinta fondo degradado + luces cristalinas (`.orb`, `.sparkle`, `.grid`). Usar selectores `:is()` para compartir animaciones/posicionamientos entre variantes y solo variar colores. |
| **Implementación** | `index.css`: variables en `@theme`; `.bg-scientific-steel`, `.bg-scientific-jade`, etc. con `:is(.orb, .sparkle, .grid)`. |
| **Alternativas fallidas** | Una clase única por página con copiar-pegar de luces (duplica ~200 líneas por página); animaciones inline (no reutilizables) |

### P-009: Verificar HTTP 200 de imágenes externas antes de usarlas
| Campo | Detalle |
|---|---|
| **Confianza** | 0.90 (Golden) |
| **Contexto** | Heroes con imágenes de fondo externas (Unsplash, etc.) |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Una URL de imagen externa puede existir pero devolver 404 (foto borrada), dejando el hero invisible o roto. Antes de incluirlas, verificar la respuesta con un GET (ej. `curl -I` o `Invoke-WebRequest`). |
| **Implementación** | Verificación HTTP 200 al añadir/cambiar imágenes de hero; se reemplazó la imagen de Campus (404) por centro educativo antiguo. |
| **Alternativas fallidas** | Confiar en que la URL fue vista en el navegador antes (404 puede ocurrir luego); fallback visual genérico (pierde identidad) |

### P-010: Preferencias de UI en un único contexto con clase canónica
| Campo | Detalle |
|---|---|
| **Confianza** | 0.95 (Golden) |
| **Contexto** | Apps con tema claro/oscuro, tamaño de fuente y preferencias globales |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Si cada componente gestiona su propio tema aparecen clases divergentes (`.dark` vs `.dark-mode`) y claves de `localStorage` duplicadas. El estado debe vivir en un solo contexto, aplicarse en un `useEffect` y usar exactamente la clase que consume el CSS. |
| **Implementación** | `UIContext` expone `{ darkMode, fontSize, underlineLinks }`; un efecto hace `classList.toggle('dark-mode')`, `a11y-underline-links` y `fontSize`; clave única `agricultura-antigua-a11y` con migración de la heredada `darkMode`; la toolbar solo consume el contexto. |
| **Alternativas fallidas** | Estado local en cada toolbar (se desincroniza al montar dos); dos claves de storage (una gana y la otra queda obsoleta); usar `.dark` de Tailwind cuando el CSS propio espera `.dark-mode` |

### P-011: Caché de red con ventana positiva, ventana negativa y dedupe en vuelo
| Campo | Detalle |
|---|---|
| **Confianza** | 0.9 (Alta) |
| **Contexto** | Servicios de datos que llaman a una API propia desde muchos componentes (biblioteca, cursos, glosario) |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Cachear solo los aciertos deja el peor caso: con la API caída, cada componente reintenta y multiplica los errores en consola y la carga. Un wrapper `fetchJson` debe cachear también el fallo durante una ventana corta y compartir la promesa en vuelo para que N llamadas simultáneas hagan una sola petición. |
| **Implementación** | `library.service.ts`: `positiveCache` (60 s), `negativeCache` (15 s), `inflight` (Map de promesas), `clearCache()` para tests; todos los getters pasan por `fetchJson`. 4 tests en `library-service.test.ts`. |
| **Alternativas fallidas** | `fetch` directo en cada getter (N-27); cachear solo éxitos (tormenta de reintentos con la API caída); memorizar la promesa sin borrarla en `finally` (los fallos se quedan pegados para siempre) |

### P-012: Timeouts explícitos con `AbortController` y error tipado
| Campo | Detalle |
|---|---|
| **Confianza** | 0.95 (Golden) |
| **Contexto** | Servicios que llaman a APIs externas o bases de datos desde un handler HTTP |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Una promesa sin timeout puede no resolver nunca: el request queda abierto, el pool se llena y el fallback nunca se activa porque no hay error. El patrón es envolver cada llamada externa en `withTimeout(label, run, ms)`, pasar la señal al SDK cuando lo soporte y lanzar un `TimeoutError` identificable para decidir el fallback. |
| **Implementación** | `server/rag/timeout.ts`: `TimeoutError` con `label`/`timeoutMs`, `withTimeout` con `Promise.race`, `controller.abort()` y `unref()` del timer; presupuestos por entorno (`GEMINI_TIMEOUT_MS`, `CHROMA_TIMEOUT_MS`). El SDK de Gemini recibe `config.abortSignal` y el log distingue `timeout` de `error`. |
| **Alternativas fallidas** | `Promise.race` sin abortar la señal (la petición sigue viva y se cobra); timeout global por request (no distingue la operación culpable); confiar en el timeout del cliente (el servidor sigue trabajando) |

### P-013: Datos estáticos en HTML, datos por ruta en cliente
| Campo | Detalle |
|---|---|
| **Confianza** | 0.9 (Alta) |
| **Contexto** | SEO de SPA con React: metadatos que deben existir antes de ejecutar JavaScript y metadatos que dependen de la ruta |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Las entidades globales (`Organization`, `WebSite`) no cambian por ruta: si se declaran en `index.html` se sirven sin JS y no hay que volver a inyectarlas. Solo lo dependiente de la ruta (`BreadcrumbList`, `WebPage`) debe generarse en cliente. Duplicar ambas capas produce entidades repetidas con el mismo `@id`. |
| **Implementación** | `index.html` con los dos bloques JSON-LD, `og:image` y Twitter Cards; `StructuredData.tsx` inyecta solo breadcrumb y WebPage y actualiza las metas de imagen. Los tests comparan el HTML estático y el DOM resultante. |
| **Alternativas fallidas** | Inyectar todo en cliente (los crawlers sin JS no ven nada); inyectar todo en el HTML (no hay breadcrumb por ruta); dejar `SEOHead` y `StructuredData` compitiendo por las mismas etiquetas |

### P-014: Degradación observable con fallback y telemetría
| Campo | Detalle |
|---|---|
| **Confianza** | 0.9 (Alta) |
| **Contexto** | Servicios con dependencia externa opcional (ChromaDB) y una alternativa local (JSON) que ya existe |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Un fallback que solo escribe en consola es deuda: el servicio sigue funcionando, pero nadie sabe que está degradado. Cada cambio a la alternativa debe (1) registrarse una sola vez con `warn`, (2) incrementar un contador con el motivo (`heartbeat`/`query`/`add`/`count`) y (3) actualizar un gauge de disponibilidad. La operación que falla debe continuar con la alternativa, no propagar el 500. |
| **Implementación** | `server/rag/telemetry.ts` (`recordChromaFallback`/`recordChromaAvailable`) y `activateFallback()` en `chroma-client.ts`; `rag_chroma_fallback_total{reason}` y `rag_chroma_available` visibles en `/api/metrics`. 5 tests. |
| **Alternativas fallidas** | Solo `console.log` (invisible para Prometheus y para el operador); reintentar Chroma en cada request (suma latencia al camino degradado); lanzar el error al cliente (convierte una degradación en una caída) |

### P-015: Cancelación real con señal y contadores por instancia
| Campo | Detalle |
|---|---|
| **Confianza** | 0.9 (Alta) |
| **Contexto** | Colas de trabajo en cliente (mensajes del asistente) donde una consulta nueva debe descartar la anterior |
| **Proyectos** | agricultura-antigua |
| **Descripción** | `cancelPending()` sin señal solo vacía la cola: la tarea en curso sigue ejecutándose y puede publicar un resultado viejo. La cancelación real pasa una `AbortSignal` a cada tarea, aborta la actual y rechaza las pendientes con `AbortError`; el consumidor ignora ese error. Los contadores de ids viven en `useRef` de la instancia, no en el módulo. |
| **Implementación** | `src/core/messaging/messageQueue.ts` (`enqueue(execute: (signal) => ...)`, `cancelPending()` con `controller.abort(reason)` y rechazo de la cola); `BrainContext` captura `AbortError` y usa `msgCounterRef`/`layerCounterRef`. 5 tests en `core-runtime.test.ts`. |
| **Alternativas fallidas** | Vaciar solo la cola (la tarea en curso termina y contamina el estado); un flag booleano consultado a mano (cada tarea debe recordar comprobarlo); contadores de módulo (dos montajes comparten ids y crecen sin límite) |

### P-016: Louvain multinivel con modularidad real
| Campo | Detalle |
|---|---|
| **Confianza** | 0.9 (Alta) |
| **Contexto** | Detección de comunidades sobre grafos de conocimiento de miles de nodos |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Un «Louvain» de una pasada que ignora `Σtot` no es Louvain: la ganancia favorece siempre a la comunidad con más peso entrante y la partición oscila. La implementación correcta mantiene `Σtot` e interno por comunidad, mueve nodos solo con ganancia positiva, agrega el grafo tras cada nivel y devuelve la partición con mejor modularidad. Una semilla fija hace el resultado reproducible. |
| **Implementación** | `shared/louvain.ts` (`localMoving` + `aggregate`) y `scripts/detect-communities.ts` con `seed: 42`; 5 tests con dos cliques, puente, grafo vacío, determinismo y entradas inválidas. |
| **Alternativas fallidas** | `Math.random()` por pasada (resultados no reproducibles); `Σtot = 0` (agrupa por grado entrante, no por modularidad); una sola pasada sin agregación (oscila entre particiones equivalentes) |

### P-017: Normalizar el contenido en el servidor antes de renderizarlo
| Campo | Detalle |
|---|---|
| **Confianza** | 0.95 (Golden) |
| **Contexto** | El mismo contenido llega en dos formas (módulos listos vs. `studyContent`/Q&A) y la UI asume una sola |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Cuando el índice de metadatos no contiene el cuerpo del recurso, el componente acaba leyendo `undefined[0]`. En vez de repartir guards por la vista, un endpoint de catálogo (`/api/knowledge/courses`) normaliza todas las fuentes a un view-model con `modules` y la vista consume una única forma. Los guards quedan solo como red de seguridad. |
| **Implementación** | `server/knowledge/catalog.ts` (`buildCoursesCatalog`), `GET /api/knowledge/courses`, `libraryService.getAcademiaCourses()` y fallback a metadatos si el endpoint falla. 7 tests en `course-catalog.test.ts`. |
| **Alternativas fallidas** | Añadir `modules` al `index.json` (duplica 11 MB de contenido y se desincroniza); parsear Markdown en el cliente (coste y formatos distintos); llenar la vista de `?.` (oculta el problema y deja cursos sin lecciones) |

### P-018: Búsqueda fuzzy acotada por palabra
| Campo | Detalle |
|---|---|
| **Confianza** | 0.9 (Alta) |
| **Contexto** | Búsqueda local sobre fichas y glosarios en español, sin embeddings |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Comparar el token contra el texto completo (`field.includes(token)`) hace que cualquier subcadena de 3 letras coincida y que las muletillas ("paso a paso") dominen el ranking. Tokenizar el campo, comparar palabra a palabra y permitir una distancia de edición ≤1 tolera erratas y transliteraciones (`bocashi`≈`Bokashi`) sin falsos positivos. Los tipos "ricos" solo suman si ya hubo coincidencia. |
| **Implementación** | `src/core/knowledge/graph.ts` (`toWords`, `tokenInWords`, `withinOneEdit`, `scoreNode`), stopwords `paso/pasos/favor`; 5 tests en `graph-search.test.ts`. |
| **Alternativas fallidas** | Bigramas sobre el texto completo (diluye la señal y sube glosarios irrelevantes); `includes` directo (falsos positivos); umbral más bajo (empeora la precisión) |

### P-019: Fusión denso + BM25 con un único criterio de orden y score

| Campo | Detalle |
|---|---|
| **Confianza** | 0.9 (Alta) |
| **Contexto** | RAG sobre corpus en español con un embedding inglés; el coseno comprime las similitudes (0.5–0.8) y no separa lo relevante del ruido |
| **Proyectos** | agricultura-antigua |
| **Descripción** | La señal densa aporta sinónimos y paráfrasis; BM25 aporta coincidencia exacta de términos, nombres propios y transliteraciones. Fusionar con pesos fijos (0.5/0.5) sobre el top-3K de cada señal corrige el caso en que el coseno reparte 0.7 entre documentos irrelevantes. Clave: **el orden y el score deben salir de la misma fórmula**. Ordenar por RRF y publicar otra puntuación deja listas incoherentes (30 % antes que 53 %) y rompe los umbrales de la UI. |
| **Implementación** | `server/rag/chroma.ts` (fusión), `server/rag/lexical.ts` (`Bm25Index`, `tokenizeEs`, `fuseRrf`), `server/rag/chroma-client.ts` (`getAllChunks` + caché invalidada al indexar). Benchmark `scripts/fixtures/rag-benchmark.json`; 9 tests en `rag-hybrid.test.ts`. |
| **Alternativas fallidas** | Boosting multiplicativo por etiqueta (MRR 0.155); orden RRF con score ponderado (incoherente); BM25 solo (0.815, pierde paráfrasis); re-ranking cross-encoder inglés (`score: 1` para todo) |

### P-020: Medir antes de cambiar el modelo de embeddings

| Campo | Detalle |
|---|---|
| **Confianza** | 0.95 (Golden) |
| **Contexto** | Corpus en español servido por un modelo inglés; la intuición dice «cambiar a multilingüe» |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Antes de reindexar miles de vectores hay que separar tres causas: (a) el modelo, (b) el post-procesado del ranking, (c) el dataset de evaluación. En este caso el golden estaba obsoleto y el post-procesado (boosting por etiqueta) destruía el orden; el modelo inglés transfería razonablemente bien al español y el multilingüe no lo superó en el benchmark. Cambiar el modelo sin medir habría costado una reindexación completa sin ganancia. |
| **Implementación** | `scripts/eval-rag-mrr.ts` con `--model`/`--dim` y caché de corpus por modelo; comparación bge-base-en 768d (0.855 denso) vs multilingual-e5-small 384d (0.831). ADR `docs/adr/009-rag-hibrido.md`. |
| **Alternativas fallidas** | Cambiar a multilingüe por intuición (reindexar 5 492 vectores sin mejora); confiar en el MRR documentado (no reproducible: golden de otro corpus) |

### P-021: Peso de la fusión según el idioma de la consulta

| Campo | Detalle |
|---|---|
| **Confianza** | 0.9 (Alta) |
| **Contexto** | Corpus en español con señal léxica española y señal densa inglesa; llegan consultas en ambos idiomas |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Una señal léxica atada al idioma del corpus ayuda cuando la consulta está en ese idioma y estorba cuando no lo está: en inglés solo encuentra cognados (`transpiration` ≈ «transpiración») y arrastra documentos irrelevantes. Medido: el híbrido 0.5/0.5 baja el inglés de 0.619 (denso) a 0.486; con 0.8 denso / 0.2 BM25 sube a 0.696 sin mover el español. La detección no necesita un modelo: basta con marcadores (`the/how/what/is/and` vs `el/de/que/con`). |
| **Implementación** | `isLikelyEnglish(query)` en `server/rag/lexical.ts`; pesos `DENSE_WEIGHT_ES/LEXICAL_WEIGHT_ES` y `_EN` en `server/rag/chroma.ts`; benchmark `scripts/fixtures/rag-benchmark-en.json` (24 consultas). |
| **Alternativas fallidas** | Bajar el peso del BM25 para todos (perdía el caso «bocashi» en español); detectar idioma con librería (coste y dependencia para dos casos); ignorar el problema (consultas en inglés devolvían ruido de comunidad) |

### P-022: Validar un grafo derivado por invariantes, no por una instantánea

| Campo | Detalle |
|---|---|
| **Confianza** | 0.9 (Alta) |
| **Contexto** | Grafos construidos en runtime a partir de índices de contenido (cursos, biblioteca, glosario, comunidad) y publicados como `knowledge-graph.json` |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Los conteos cambian con cada alta de contenido, así que un test que fija «X nodos y Y aristas» envejece mal. Los invariantes sí son estables: IDs únicos, sin auto-aristas, sin pares repetidos, y `strength` numérico en (0, 1] en el 100 % de las aristas. Las auto-aristas no siempre vienen de una relación curada: una etiqueta repetida con distinta capitalización (`Cromosoma` + `cromosoma`) mete el mismo ID dos veces en el índice de etiquetas y el par `i<j` se conecta consigo mismo. Normaliza las etiquetas a un `Set` y descarta `sourceId === targetId` en el constructor de aristas. |
| **Implementación** | `src/core/knowledge/graph.ts` (`addEdge`, `jaccard`), `src/core/search/unifiedIndex.ts` (`entriesToNodes` deduplica por `id`), tests en `graph-build.test.ts` y `graph-integrity.data.test.ts` (este último valida el artefacto publicado). |
| **Alternativas fallidas** | Fijar conteos exactos (se rompen con cada alta); confiar solo en el artefacto sin probar `buildEdges` (oculta la causa); calcular `strength` en la UI (cada consumidor lo haría distinto) |

### P-023: Canónico + variantes para deduplicar contenido editorial sin perder matices

| Campo | Detalle |
|---|---|
| **Confianza** | 0.94 (Alta) |
| **Contexto** | Corpus de preguntas/respuestas donde el mismo título aparece varias veces: unas con la respuesta idéntica y otras con respuestas distintas |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Tratar todos los repetidos como duplicados borra matices; tratarlos todos como únicos infla el índice. Separa los dos casos por título normalizado y respuesta normalizada: los duplicados exactos se colapsan y las respuestas distintas se enlazan como `variants` de una fila canónica. El derivado (nodos del grafo) se migra en el mismo comando: se retiran los nodos repetidos, se absorben sus etiquetas y relaciones en el canónico (deduplicando por `(id, tipo)` y evitando auto-relaciones), se reasignan las aristas entrantes y el texto indexable conserva las variantes. |
| **Implementación** | `scripts/dedupe-community.ts` (`community:dedupe`), `variants` en `comunidad-qa.json` y en el nodo, informe en `docs/knowledge-architecture/comunidad-divergencias.md` y test `src/__tests__/community-qa.data.test.ts`. |
| **Alternativas fallidas** | Borrar todas las filas repetidas (pierde respuestas); deduplicar solo en consulta (el índice y el grafo siguen inflados); regenerar los nodos con `unify-knowledge-nodes.ts` (borra las relaciones curadas); indexar cada variante como chunk suelto (duplica el top-K) |

### P-024: Un solo generador determinista para el catálogo, con identidad y hash

| Campo | Detalle |
|---|---|
| **Confianza** | 0.93 (Alta) |
| **Contexto** | Catálogos de contenido que crecen por scripts sucesivos: cada script agrega o parchea ítems y el índice termina con campos que solo conoce quien lo escribió |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Si el catálogo tiene más de un escritor, deja de ser reproducible y nadie sabe qué cambió. El arreglo es declarar el `.md` (frontmatter) como fuente y el índice como artefacto: un único comando lo reconstruye entero, ordena los ítems de forma estable y deriva `contentHash` (SHA-256 del cuerpo normalizado), `fullText`, `updated_at` y `version`. El hash convierte “¿cambió?” en una comparación barata y detecta duplicados exactos; `--check` convierte el derivado en una puerta de CI. Las excepciones sin `.md` (un export derivado) se sintetizan con su canónico declarado, no se pegan a mano. |
| **Implementación** | `scripts/sync-catalog.ts` (`catalog:sync` / `catalog:check`) y `scripts/lib/catalog.ts`; parser mínimo de frontmatter en `scripts/lib/frontmatter.ts`; texto plano compartido en `scripts/lib/markdown-text.ts`; test `catalog-contract.data.test.ts` que recalcula el hash y compara el frontmatter. |
| **Alternativas fallidas** | Seguir parcheando el JSON script a script (dos escritores, deriva silenciosa); generar el catálogo desde el árbol de archivos sin frontmatter (pierde categorías y tipos); hash del archivo completo incluyendo frontmatter (cambia al tocar metadatos que no son contenido); confiar en `generated_at` como marca de cambio (fecha de ejecución, no del contenido) |

### P-025: Un solo constructor de metadatos de índice, con el verificador usando el mismo

| Campo | Detalle |
|---|---|
| **Confianza** | 0.85 (Alta) |
| **Contexto** | Índices derivados (vectorial, catálogo, grafo) donde el lector y el verificador reconstruyen el registro por su lado: cualquier campo nuevo puede quedar en uno y no en el otro sin que nada lo diga |
| **Proyectos** | agricultura-antigua |
| **Descripción** | Los metadatos de cada vector se construían en dos sitios (`chroma.ts` al indexar y `reconcile-rag-vectors.ts` al reconstruir), así que un campo nuevo llegaba al índice de forma desigual y el verificador ni siquiera lo miraba. El arreglo es extraer una única función (`buildStoredMetadata`) y usarla en los tres puntos —indexar, reconciliar, verificar— de modo que `rag:verify` compare exactamente lo que `indexChunks` escribiría. Como el embedding depende del texto y no de los metadatos, `rag:reconcile` puede refrescarlos sin reembeber: el costo de alinear el índice baja de minutos a segundos. Añadir solo campos con fuente real (`updated_at`, `author`); un campo sin fuente es una mentira que después no se puede corregir. |
| **Implementación** | `server/rag/stored-metadata.ts` (`buildStoredMetadata`), usado por `server/rag/chroma.ts`, `scripts/reconcile-rag-vectors.ts` y `scripts/verify-rag-vectors.ts` (que informa `metadatos desfasados` y falla si hay alguno). |
| **Alternativas fallidas** | Tres copias del mismo objeto literal (deriva silenciosa al añadir un campo); comparar contra una instantánea guardada en vez de recalcularla (enmascara los cambios reales); añadir campos “por si acaso” (`license`, `mediaType`) sin fuente que los declare |

