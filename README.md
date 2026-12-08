# Agricultura Agroecologica Ancestral

Plataforma educativa web de agricultura organica con asistente conversacional inteligente.
Stack: React 19 + TypeScript 5 + Vite 6 + Tailwind CSS 4 + Express 5 + **ChromaDB (HNSW)** + **bge-base-en-v1.5 (768d)** + **Pino/Prometheus/Tracing** + **GitHub Actions CI/CD** + **Docker** + Gemini.

---

## Inicio rapido

```bash
npm install --legacy-peer-deps
npm run dev          # Frontend (Vite, :3000)
npm run api          # Backend (Express, :3001)
npm run api:dev      # Backend con watch
```

## Documentacion del Sistema

| Documento | Descripcion |
|-----------|-------------|
| [Informe Tecnico](INFORME_TECNICO.md) | Documentacion tecnica completa **v3.2.0** |
| [Mapa de Conocimiento](agricultural_knowledge/docs/mapa-conocimiento-agroecologico.md) | Documento A - para agricultores y educadores (11 KB, 10 secciones) |
| [Documentacion Tecnica RAG](agricultural_knowledge/docs/documentacion-tecnica-rag.md) | Documento B - para desarrolladores (6.7 KB, 6 secciones) |
| [TAZ - Memoria del Agente](TAZ/TAZ.md) | Memoria experiencial v2.2.0 (16 patrones, 39 bugs, 18 lecciones, 15 decisiones) |
| [Revision P1-P4](docs/audit/REVISION-P1-P4-2026-11-17.md) | Estado de la auditoria y evidencia de las Etapas 1-6 |
| [Verificacion P0](docs/audit/P0-VERIFICACION-2026-11-15.md) | Cierre verificado de los 25 hallazgos de seguridad |
| [Auditoria de duplicacion y cobertura](docs/knowledge-architecture/01-current-state-audit.md) | Estado real de duplicacion entre almacenes (30-11-2026) + [inventario JSON](docs/knowledge-architecture/02-duplication-inventory.json) |
| [Plan de mejora](docs/knowledge-architecture/03-plan-mejora.md) | Fases F0-F7 para consolidar fuentes canonicas, con gates y rollback |

## Estado Actual (2026-11-30)

- Rediseno UX inspirado en Spotify: sidebar colapsable + carousels por tema
- Nuevo layout controlado por flag `layoutNew` (localStorage)
- Carousels en Inicio, Comunidad, Recursos y Campus (Cursos)
- Endpoint nuevo `GET /api/knowledge/course/:id` que restaura questions/practicalTests/studyContent de los 32 cursos avanzados desde `agricultura-antigua-export.json`
- Formulario de "nueva pregunta" en Comunidad: endpoint `POST /api/knowledge/community-question` + formulario colapsable con selector de contacto (correo, WhatsApp, Telegram, TikTok, Instagram) que persiste en `rag_data/user-questions.json`
- Rediseno visual cientifico: cada pagina con degradado tematico, luces y brillos cristalinos (orbes + sparkles + grid) via clases `.bg-scientific-*` en `src/index.css`
- **RAG Quality Overhaul v2.4.0**: ChromaDB real (HNSW) + fallback JSON, embeddings **bge-base-en-v1.5 (768d)**, re-ranking cross-encoder opt-in (`RAG_RERANKER=true`)
- **Platform Hardening v2.5.0**: Observabilidad completa (Pino, Prometheus, tracing), **Tema oscuro/claro**, **Búsqueda unificada header**, **CI/CD GitHub Actions**, **Docker multi-stage + compose prod/dev**, Nginx config
- **Métricas RAG (benchmark actual)**: MRR **0.861** ES (40 consultas, mejor RRF, gate ≥ 0.811) y **0.667** EN (24 consultas, gate ≥ 0.676 pendiente); el 0.668 corresponde al golden legacy de 100 consultas
- **Golden dataset**: **100 queries** anotadas en `rag_data/golden-dataset.json` (legacy, no comparable con el benchmark actual)
- Motor RAG con **5.089 vectores** indexados (768d), **0 duplicados de embedding** y recuperación híbrida denso+BM25 (sin boosting)
- Grafo de conocimiento: **1 nodo huérfano (0,03%)**, **3.830/3.851 en componente principal**; **9 comunidades Louvain** recalculadas tras F3
- **Reindexado por lotes resumible**: `npm run rag:reindex:batched` (guarda progreso)
- **Tests integridad grafo**: `npm run graph-integrity` (Jaccard, componentes, Louvain)
- **Observabilidad**: Logging Pino, Métricas Prometheus (`/api/metrics`), Tracing distribuido, Health check (`/api/health`)
- **CI/CD**: GitHub Actions pipeline (lint→eslint→test→test-data→coverage→e2e→rag-eval→build→docker→deploy-staging)
- **Docker**: Multi-stage builds, docker-compose prod/dev, Nginx config
- **Tema y accesibilidad**: fuente unica en `UIContext` (clase `dark-mode`, clave `agricultura-antigua-a11y`) y una sola `AccessibilityToolbar` montada en el layout
- **Búsqueda unificada**: Header con autocomplete, navegación teclado, resultados enriquecidos
- Glosario: **1.383 términos** en una sola fuente (`glosario-enriquecido-completo.json`); `glosario-completo.json` y los 6 `.md` de `library/content/glossary/` son artefactos derivados (`npm run glossary:export` y `npm run glossary:md`)
- Comunidad Q&A: **2.468 canónicas + 115 variantes** enlazadas (351 duplicados exactos retirados); informe en [comunidad-divergencias.md](docs/knowledge-architecture/comunidad-divergencias.md)
- Tests: **323** (Vitest, 47 archivos, incluye 74 de integridad de datos) + 6 E2E (Playwright)
- **Calidad y motor (v2.8)**: ESLint con `jsx-a11y` en CI, gate de cobertura, jobs `test-data` y `eslint`, Playwright con arranque unico, cache de red y de respuestas coherente, grafo con relacion `shared-tag`, clarificaciones unificadas e historial de chat acotado a 60 mensajes
- **RAG, SEO y operacion (v2.9)**: timeouts con `AbortController` (Gemini 20 s, Chroma 8 s), `slugifyId` estable con hash y chunking unico, histogramas Prometheus reales, tracing con `AsyncLocalStorage`, `og:image` 1200×630, JSON-LD sin duplicados y CI con permisos minimos
- **Deuda residual P1/P3/P4 (v3.0)**: fallback de Chroma con metricas y sin 500, `chunker` con carga perezosa, reranker con timeout y scores validados, `finally` en spans, grafo sin campos de trabajo, `LOG_FILE` con rotacion, movimiento reducido y CSS sin duplicados
- **Calidad verificable y robustez (v3.1)**: `ErrorBoundary` global y por ruta, cola de mensajes con `AbortSignal` real, contadores por instancia, guardas SSR en `UIContext`, toggle de layout accesible, `engine:fallback` observable, TAZ autorreferencial, `eslint` tras `test`, volumenes con nombre para Chroma/Redis y Louvain multinivel validado
- Evaluación RAG automatizada: benchmark de 40 consultas ES / 24 EN (MRR, Hit@K); el golden de 100 queries es legacy y no comparable
- Seguridad: `npm audit` con 18 vulnerabilidades en devDependencies (0 en el bundle), respuestas API sin `error.message`/`stack` (solo logs), Helmet + CORS restringido + rate limiting
- **Accesibilidad**: overlays con `<dialog>` nativo y focus trap, ARIA en sidebar/chat/toolbar, `ErrorBoundary` sin mensajes técnicos, `h-dvh` y footer legible
- Lint limpio (0 errores TS, 0 errores ESLint)
- Build de producción: `index` 199,14 KB gzip + `dist/sitemap.xml` + `dist/og-default.jpg`
- TAZ: memoria del agente con consistencia validada (v2.2.0)

## Auditoría de duplicación y cobertura (2026-11-30)

Auditoría de solo lectura sobre los 9 almacenes de `library/metadata/`, los 71 Markdown y el índice RAG. Resultados completos en [01-current-state-audit.md](docs/knowledge-architecture/01-current-state-audit.md) e inventario machine-readable en [02-duplication-inventory.json](docs/knowledge-architecture/02-duplication-inventory.json).

| Hallazgo | Evidencia |
|---|---|
| Glosario | 1.383 términos únicos → **7.660 entradas** en 5 representaciones completas + 1 subconjunto; 116 grupos repetidos, 129 filas extra |
| Comunidad Q&A | 2.934 filas → **2.468 títulos únicos**; 466 filas extra; 171 grupos repetidos, 81 con respuestas distintas |
| Grafo | 4.446 nodos / 4.317 IDs; 129 filas duplicadas; 35.467 relaciones (1.193 dirigidas repetidas, 263 auto-aristas, 18.232 sin `strength`) |
| Cliente | 1.591 nodos (35,8% del servidor); 0 de las 2.934 Q&A |
| RAG | 5.492 chunks; **361 con texto duplicado**; riesgo de doble indexación con `library-indexer.ts` |
| Catálogo | 72 ítems, 6 sin `id`, 0 con `contentHash`; 13 `.md` sin `id` |

**Estado tras F2 (2026-12-01):** el glosario canónico pasó de 1.512 filas a **1.383 términos únicos** (0 duplicados). `glosario-completo.json` y los 6 `.md` del glosario se regeneran desde el canónico (`npm run glossary:export` y `npm run glossary:md`); los `.md` bajan de 1.562 a **1.383 encabezados** y conservan las 50 entradas ricas. El grafo del cliente baja a **1.462 nodos**. Las 6 divergencias editoriales están en [glosario-divergencias.md](docs/knowledge-architecture/glosario-divergencias.md) y las 179 filas retiradas en el [archivo de rescate](docs/knowledge-architecture/archive/README.md).

**Estado tras F3 (2026-12-04):** `npm run community:dedupe` colapsó **351 duplicados exactos** y enlazó **115 variantes** en 81 grupos: 2.934 filas → **2.468 canónicas**. `knowledge-nodes.json` baja a **3.851 nodos y 29.916 relaciones** (absorbe las relaciones de los nodos retirados en el canónico), quedan **9 comunidades** y el RAG en **5.089 chunks** (84 reembebidos, 468 obsoletos). El informe editorial está en [comunidad-divergencias.md](docs/knowledge-architecture/comunidad-divergencias.md). Queda **1 huérfano** residual: `comunidad:qa-1456`, que era un clúster cerrado de cuatro duplicados de la misma pregunta.

**Estado tras F4–F5 (2026-12-05):** el grafo público queda con **0 auto-aristas** y **100 % de aristas con `strength`** (F4). El catálogo pasa a **73 ítems**, todos con `id`, `contentHash`, `updated_at` y `version`; se asignó identidad a los 13 `.md` que no la tenían y las 4 discrepancias de tipo se resolvieron con `type` real + `role: "home-view"` (F5). `library/metadata/index.json` ya **no se edita a mano**: lo genera `npm run catalog:sync` desde el frontmatter y los datasets, y `npm run catalog:check` detecta desfases. El proceso completo está en [04-proceso-carga-conocimiento.md](docs/knowledge-architecture/04-proceso-carga-conocimiento.md).

**Estado tras F6 (2026-12-08):** `rag:library` quedó bloqueado (solo con `ALLOW_LIBRARY_INDEXER=1`), cada parte `__pN` embebe su propio texto y los **1.050 duplicados de embedding bajaron a 0**. El índice quedó en **5.089 chunks** y `npm run rag:verify` compara ahora IDs, textos **y metadatos**: `npm run rag:reconcile` los refresca sin reembeber. Metadatos solo con fuente real: `updated_at` en 113 chunks y `author` en 57; `license` y `mediaType` no existen en ninguna fuente. Benchmark: **ES 0.861** (gate ≥ 0.811 ✅) y **EN 0.667** (gate ≥ 0.676 ❌, medido igual con los índices previos: la caída desde el 0.696 del ADR 009 es anterior a F6 y coincide con la consolidación de F3).

**Conclusión:** el dashboard de “duplicados exactos: 0” sobre `.md` es un falso verde; la duplicación real está entre almacenes. Tras consolidar (F2–F6) la línea base RAG quedó en 0.861 ES / 0.667 EN y ya está reindexada.

**Siguiente paso:** [plan de mejora](docs/knowledge-architecture/03-plan-mejora.md) — 8 fases (F0 red de seguridad, F1 datasets, F2 glosario, F3 comunidad, F4 grafo, F5 catálogo, F6 RAG, F7 cliente) con gates verificables.

## Remediación P0–P4 (v3.0.0)

| Etapa | Alcance | Evidencia |
|-------|---------|-----------|
| P0 | 25/25 hallazgos de seguridad: auth, `trust proxy`, CSP, rate limiting, body limits y Zod | [P0-VERIFICACION](docs/audit/P0-VERIFICACION-2026-11-15.md) |
| Etapa 1 | Chroma/Redis internos, CSP en Nginx, reindex resumible, embeddings validados, métricas protegidas, dominio único y sitemap | [Revision P1-P4 §10](docs/audit/REVISION-P1-P4-2026-11-17.md) |
| Etapa 2 | Tema único, boundaries, ARIA, `<dialog>`, `h-dvh`, `ResourceLayer` con estados y puente de UI con cleanup | [Revision P1-P4 §11](docs/audit/REVISION-P1-P4-2026-11-17.md) |
| Etapa 3 | ESLint + `jsx-a11y`, umbrales de cobertura, jobs `test-data`/`eslint`, Playwright con arranque único, caché de red/respuestas, `shared-tag`, clarificaciones y límite de historial | [Revision P1-P4 §12](docs/audit/REVISION-P1-P4-2026-11-17.md) |
| Etapa 4 | Timeouts en Gemini/Chroma, `slugifyId` con hash, chunking compartido, histogramas Prometheus, `AsyncLocalStorage`, `og:image`, JSON-LD único y CI con permisos mínimos | [Revision P1-P4 §13](docs/audit/REVISION-P1-P4-2026-11-17.md) |
| Etapa 5 | Telemetría del fallback de Chroma, `chunker` perezoso, reranker con timeout/scores validados, `finally` en spans, grafo limpio, `LOG_FILE` con rotación, movimiento reducido y CSS sin duplicados | [Revision P1-P4 §14](docs/audit/REVISION-P1-P4-2026-11-17.md) |
| Etapa 6 | Boundaries global y por ruta, cola con `AbortSignal`, contadores en `useRef`, guardas SSR, toggle de layout accesible, `engine:fallback`, umbral de huérfanos, TAZ autorreferencial, `eslint` tras `test`, volúmenes con nombre y Louvain multinivel | [Revision P1-P4 §15](docs/audit/REVISION-P1-P4-2026-11-17.md) |

Tras las seis etapas: **109 cerrados, 2 parciales, 6 vigentes y 2 no verificables** de 119 entradas P1–P4. La deuda restante es acotada: duplicación de layouts (F-01), `col-span` dinámica (F-07), estilos hardcodeados (F-12), tests de contrato (Q-05), SSR sin streaming (N-66) y deploy real (D-02); los parciales son Q-01 (cobertura) y Q-04 (pasada axe).

## Rediseno Visual Cientifico (v2.6)

Cada pagina del sitio usa un fondo degradado tematico con luces y brillos cristalinos (orbes flotantes animados, sparkles parpadeantes y grid tecnologico). Implementado en `src/index.css` con clases `bg-scientific-*`:

| Pagina | Paleta | Clase CSS |
|--------|--------|-----------|
| Inicio | Azul grisaceo (acero) | `bg-scientific` |
| Campus | Verde esmeralda claro + beige arena | `bg-scientific-jade` |
| Biblioteca | Rojo vino (cabernet) + arena gris | `bg-scientific-cabernet` |
| Recursos | Verde jade + ocre + arcilla + marfil | `bg-scientific-eco` |
| Comunidad (FAQ) | Ocre + lapislazuli + hueso + topo | `bg-scientific-ocra` |
| Instituciones | Morado + menta + azul | `bg-scientific-lila` |

Los heros muestran la imagen de fondo a plena visibilidad (overlay transparente) manteniendo la legibilidad del texto. La imagen del hero de Campus se reemplazo por una de centro educativo antiguo (arquitectura gotica, verificada HTTP 200).

## Layout Nuevo (Carousels)

Activa el layout nuevo desde la consola del navegador:

```js
localStorage.setItem("layoutNew", "true"); location.reload();
```

- **Sidebar colapsable**: `src/components/Sidebar.tsx` (64px / 220px), estado en `UIContext`
- **Carousel reutilizable**: `src/components/Carousel.tsx` (scroll horizontal, arrows, snap, "Ver todos")
- **Paginas carousel**: HomeSection (7 secciones), ComunidadSection (por tema, 15 items max), RecursosSection (5 carousels), CampusSection (Cursos por tema: suelo, biofabrica, nutricion, clima, plagas)

## Comandos Clave

| Comando | Que hace |
|---------|----------|
| `npm run dev` | Iniciar Vite dev server (puerto 3000) |
| `npm run build` | Build produccion a `dist/` |
| `npm run api` | Iniciar Express API (puerto 3001) |
| `npm run lint` | TypeScript + ESLint (`lint:types` + `lint:eslint`) |
| `npm run test` | Ejecutar Vitest tests (323) |
| `npm run test:coverage` | Tests con gate de cobertura |
| `npm run test:data` | Tests de integridad: golden dataset, grafo y TAZ (`*.data.test.ts`) |
| `npm run build:graph` | Reconstruir `public/knowledge-graph.json` |
| `npm run catalog:sync` | Regenerar `library/metadata/index.json` desde frontmatter + datasets |
| `npm run catalog:check` | Fallar si el catálogo está desfasado (CI) |
| `npm run rag:reindex` | Reindexar pipeline RAG (legacy JSON fallback) |
| `npm run rag:verify` | Comparar chunker vs `rag_data/vectors.json` (IDs, textos y metadatos) |
| `npm run rag:reconcile` | Retirar obsoletos, embeber solo lo cambiado y refrescar metadatos |
| `npm run rag:chroma:init` | Inicializar colección ChromaDB |
| `npm run rag:chroma:reindex` | Reindexar completo en ChromaDB (768d embeddings) |
| `npm run rag:reindex:batched` | Reindexado por lotes resumible (guarda progreso) |
| `npm run test:ragas` | Evaluación RAGAS (MRR, Hit@K, 100 queries) |
| `npm run graph-integrity` | Tests integridad grafo (Jaccard, componentes, Louvain) |
| `python run_extraction.py` | Extraer Documentos A y B desde CONOCIMIENTO_COMPLETO.md |
| `npm run test:e2e` | Tests E2E Playwright |

## Docker (ChromaDB + Redis)

```bash
# Producción
docker compose up -d    # frontend:3000 y backend:3001 públicos; Chroma y Redis solo en la red interna
docker compose down     # Detiene servicios

# Desarrollo
docker compose -f docker-compose.dev.yml up -d
```

## CI/CD Pipeline

```bash
# GitHub Actions workflow en .github/workflows/ci.yml
# Jobs: lint → eslint → test → test-data → coverage → test-e2e → rag-eval → build → docker → deploy-staging
```

## API Nueva

| Metodo | Ruta | Proposito |
|--------|------|-----------|
| GET | `/api/knowledge/course/:id` | Contenido completo de un curso (questions, practicalTests, studyContent, farmerNote) desde `agricultura-antigua-export.json` |
| POST | `/api/knowledge/community-question` | Registra una pregunta nueva de la comunidad (name, contactType, contact, question) y la persiste en `rag_data/user-questions.json` |
| GET | `/api/knowledge/list` | Listado de metadatos desde `library/metadata/index.json` |
| GET | `/api/knowledge/status` | Estado del motor de conocimiento |
| POST | `/api/knowledge/ask` | Consulta al asistente (orchestrator completo) |
| GET | `/api/health` | Health check (status, uptime, memory, version) |
| GET | `/api/metrics` | Métricas Prometheus (contadores, gauges, histogramas) |
| GET | `/api/search/unified` | Búsqueda híbrida del header (markdown + RAG; resultados normalizados para la UI) |
