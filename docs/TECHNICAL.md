# DOCUMENTACIÓN TÉCNICA — SISTEMA AGRICULTURA AGROECOLÓGICA ANCESTRAL

> **Versión**: 2.5.0 | **Última actualización**: 2026-08-29 | **Rama**: `improve/rag-quality`
> **Audiencia**: Desarrolladores, DevOps, Arquitectos, Gestores técnicos

---

## 🏗️ ARQUITECTURA GENERAL

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENTE (Vite :3000)                      │
│  React 19 + TypeScript 5.8 + Tailwind CSS 4 + Zustand          │
│  ┌─────────────┐ ┌──────────────────┐ ┌─────────────────────┐  │
│  │   Chat      │ │  Knowledge       │ │   Grafo de          │  │
│  │ Asistente   │─▶│   Engine         │─▶│   Conocimiento      │  │
│  │             │  │ (multiproveedor) │  │   (fuzzy search)    │  │
│  └─────────────┘ └────────┬─────────┘ └─────────────────────┘  │
│                           │                                      │
│                    ┌──────▼──────┐                              │
│                    │  IProvider  │                              │
│                    │ (estrategia) │                              │
│                    └──────┬──────┘                              │
│              ┌────────────┼────────────┐                         │
│              ▼            ▼            ▼                         │
│       ┌────────────┐ ┌─────────┐ ┌────────────┐                 │
│       │ Markdown   │ │  RAG    │ │  Auto-     │                 │
│       │ Provider   │ │ Provider│ │  Learn     │                 │
│       └────────────┘ └────┬────┘ └────────────┘                 │
└───────────────────────────┼─────────────────────────────────────┘
                            │ proxy Vite /api
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                       SERVIDOR (Express :3001)                  │
│  Express 5 + TypeScript 5.8 + Swagger UI (/api/docs)           │
│  ┌─────────────┐ ┌────────────────┐ ┌────────────────────────┐ │
│  │ REST API    │ │  Knowledge     │ │  RAG Pipeline          │ │
│  │ 22 endpoints│ │  Engine (svr)  │ │ (ChromaDB + Gemini)    │ │
│  └─────────────┘ └────────────────┘ └────────────────────────┘ │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  library/metadata/index.json — FUENTE ÚNICA (73 items)   │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 📦 STACK TECNOLÓGICO

### Frontend
| Tecnología | Versión | Propósito |
|------------|---------|-----------|
| React | 19 | UI framework |
| TypeScript | 5.8 | Tipado estático |
| Vite | 6 | Bundler + dev server |
| Tailwind CSS | 4 | Estilos utilitarios |
| Zustand | 5 | Estado global UI |
| React Router | 7 | Enrutamiento SPA |
| Motion | 12 | Animaciones |
| Lucide React | — | Iconos |
| rehype-sanitize | — | Sanitización HTML chat |
| @xenova/transformers | 2 | Embeddings locales (WASM) |
| MSW | 2 | Mock Service Worker (tests) |

### Backend
| Tecnología | Versión | Propósito |
|------------|---------|-----------|
| Express | 5 | Servidor HTTP |
| TypeScript | 5.8 | Tipado estático |
| tsx | 4 | Ejecución TS en servidor |
| Swagger UI | 5 | Documentación interactiva `/api/docs` |
| Helmet | 8 | Headers seguridad HTTP |
| Zod | 4 | Validación esquemas rutas |
| express-rate-limit | 8 | Rate limiting |
| @google/genai | 2 | Cliente Gemini API |
| **pino** | **9** | **Structured logging** |
| **pino-pretty** | **11** | **Pretty logging dev** |

### Motor IA
| Componente | Ubicación | Propósito |
|------------|-----------|-----------|
| KnowledgeEngine | `src/knowledge/engine.ts` | Motor multicapa: orquesta proveedores |
| AssistantOrchestrator | `src/assistant/orchestrator.ts` | Orquesta consultas, memoria, respuesta |
| IProvider | `src/providers/IProvider.ts` | Interfaz proveedor conocimiento |
| MarkdownProvider | `src/providers/MarkdownProvider.ts` | Proveedor local: grafo + índice datos |
| RAGProvider | `src/providers/RAGProvider.ts` | Proveedor remoto: pipeline RAG servidor |
| KnowledgeGraph | `src/core/knowledge/graph.ts` | Grafo ~1500 nodos + fuzzy matching |
| UnifiedIndex | `src/core/search/unifiedIndex.ts` | Índice normalizado todas las fuentes |
| Pipeline RAG | `server/rag/` | Chunking → Embeddings (384d) → Vector store → Búsqueda coseno |
| Gemini 2.0 Flash | `server/rag/answer.ts` | Generación respuestas narrativas + SFC |
| Auto-Learn | `src/services/ + server/` | Captura Q&A: localStorage + auto-learned.json |

### Vector Store (Actual)
| Componente | Implementación |
|------------|----------------|
| **Backend** | **ChromaDB real** (HNSW, persistente) + fallback JSON plano (`rag_data/vectors.json`) |
| **Embeddings** | `Xenova/bge-base-en-v1.5` (**768 dim**, local WASM) |
| **Búsqueda** | HNSW (ChromaDB) / coseno lineal O(n) fallback — **5,708 vectores** |
| **Threshold** | 0.3 similitud coseno (ajustado tras re-ranking) |
| **Boosting** | +30% tag match, +20% category match |
| **Cross-encoder Re-ranking** | `Xenova/ms-marco-MiniLM-L-6-v2` (top-20 → top-10) |
| **SFC Compression** | Comprime contexto antes de enviar a Gemini |

---

## 📁 ESTRUCTURA DE DATOS (FUENTE ÚNICA)

```
library/
├── metadata/
│   ├── index.json                 # Índice maestro generado (73 items)
│   ├── glosario-enriquecido-completo.json  # 1,383 términos (canónico)
│   ├── glosario-completo.json     # Export derivado {termino, definicion}
│   ├── comunidad-qa.json          # 2,468 Q&A canónicas + 115 variantes
│   └── knowledge-nodes.json       # 3,851 nodos unificados + 29.916 relaciones
└── content/
    ├── articles/                  # 9 documentos biblioteca (.md)
    ├── courses/                   # 10 cursos base (metadatos)
    ├── courses-advanced/          # 32 cursos avanzados (metadatos)
    ├── glossary/glosario-cientifico.md  # 65 términos celdilla
    ├── manuals/                   # Manuales instrumentos
    ├── recipes/                   # 3 recetas bioinsumos
    └── research/                  # Community posts, casos éxito
```

### `library/metadata/index.json` — Contrato Central (generado)
```typescript
interface IndexItem {
  id: string;                // obligatorio y único (F5)
  type: 'course' | 'course-advanced' | 'document' | 'glossary' |
        'recipe' | 'manual' | 'research' | 'home-dataset';
  title: string;
  path: string;
  contentHash: string;       // SHA-256 del cuerpo sin frontmatter (F5)
  updated_at: string;        // ISO date; cae a created_at (F5)
  version: number;           // entero declarado en el frontmatter (F5)
  role?: 'home-view';        // vistas de portada con type real (F5)
  source?: string;           // Origen legacy (referencia histórica)
  created_at?: string;       // ISO date
  tags?: string[];
  // Campos opcionales según tipo:
  description?: string;
  category?: string | string[];
  level?: string;
  author?: string;
  difficulty?: string;
  fullText?: string;         // derivado del .md para document/manual
  // Payload de portada (proyectado desde el frontmatter del .md):
  recetas?: object[];
  glosario?: object[];
  comunidad_posts?: object[];
  // Solo glosario-completo (sin .md):
  terms_count?: number;
  derived?: boolean;
  canonical_path?: string;
}
```

**Generación:** `npm run catalog:sync` reconstruye el índice desde el frontmatter
de `library/content/**/*.md` + `glosario-completo.json`. `npm run catalog:check`
falla si el índice está desfasado. **No se edita a mano** (F5). `fullText` y
`contentHash` son derivados; `updated_at` y `version` se declaran en el `.md`.

**Regla de oro**: **Cero imports directos a datos TypeScript legacy**. Todo pasa por `library/metadata/index.json` o `src/services/index-data.ts`.

---

## 🔍 PIPELINE RAG — DETALLE TÉCNICO

### 1. Indexadores

| Indexador | Script npm | Fuente | Chunks | Estado |
|-----------|------------|--------|--------|--------|
| `indexer.ts` (legacy) | `npm run rag:reindex` | `chunker.ts` (datos embebidos) | 5,089 | ✅ Principal |
| `library-indexer.ts` | `npm run rag:library` | `index.json` → archivos .md | — | 🚫 **Bloqueado (F6.1)**: falla salvo `ALLOW_LIBRARY_INDEXER=1`; duplica glosario y biblioteca |

Tras un cambio de datos el orden es `npm run rag:reconcile` (incremental, también
refresca metadatos) y `npm run rag:verify` antes de publicar; `rag:reindex`
vacía y reconstruye todo y solo hace falta si cambió el modelo de embedding.

### 2. Chunking (`server/rag/chunker.ts`)
- **Tamaño máx**: 600 chars
- **Split**: Por oraciones `/(?<=[.!?])\s+/`
- **Prefijos ID**: `kn__`, `course__`, `bib__`, `rec__`, `mito__`, `pilar__`, `auto__`, `hero`
- **Partes `__pN`**: cada parte embebe `embeddingText + parte` (F6). Reutilizar el
  mismo texto producía vectores idénticos por entrada larga (1.050 duplicados);
  hoy hay **0**.
- **Metadatos**: `server/rag/stored-metadata.ts` es la única construcción
  (indexador, reconciliador y verificador). Solo campos con fuente real:
  `updated_at` (113 chunks) y `author`/`autor` (57). **No** `license` ni
  `mediaType`: 0 fuentes los traen.

### 3. Embeddings (`server/rag/embeddings.ts`)
```typescript
// Modelo local WASM 768d
const extractor = await pipeline('feature-extraction', 'Xenova/bge-base-en-v1.5');
const result = await extractor(text, { pooling: 'mean', normalize: true });
// → Float32Array[768]
```

**Modelo anterior (legacy)**: `Xenova/all-MiniLM-L6-v2` (384d) — ver `server/rag/embeddings.ts` historial.

### 4. Vector Store (`server/rag/chroma-client.ts` + `server/rag/chroma.ts`)
```typescript
// ChromaDB real (HNSW)
const client = new ChromaClient({ path: 'http://localhost:8000' });
const collection = await client.getOrCreateCollection({ 
  name: 'agricultura-antigua', 
  metadata: { 'hnsw:space': 'cosine' } 
});

// Fallback automático a JSON plano si ChromaDB no disponible
interface StoredVector {
  id: string;
  embedding: number[];           // 768 floats
  metadata: {
    source: string;
    sourceType: string;
    title: string;
    tags: string;                // CSV string
    fullText: string;
    // ...metadata extra
  };
  text: string;
}
```

**Almacenamiento dual**:
- **ChromaDB**: `chroma_data/` (persistente, HNSW, filtros metadata)
- **Fallback**: `rag_data/vectors.json` (JSON plano, ~70 MB)

### 5. Búsqueda (`server/rag/chroma.ts::searchChunks`)
```typescript
// 1. Embedding query (bge-base 768d)
// 2. ChromaDB HNSW search (topK * 3) + filtros typeFilter/tagFilter
// 3. Boosting semántico:
//    - Tag match en query: score *= 1.3
//    - Category match: score *= 1.2
// 4. Cross-encoder Re-ranking (ms-marco-MiniLM-L-6-v2):
//    - Re-rankear top-20 → top-10 final
//    - Score final = rerankScore
// 5. Threshold ≥ 0.3
// 6. Top K
```

### 6. Compresión SFC (`server/rag/sfc.ts`)
Extrae entidades, métricas, acciones → contexto comprimido ~60% tokens.

### 7. Generación Respuesta (`server/rag/answer.ts`)
```typescript
// Prompt TERRA con routing:
// - Conceptual ("¿Qué es...?") → prioriza Glosario
// - Práctica ("¿Cómo hago...?") → prioriza Comunidad
// Citas: [Glosario] / [Comunidad]
// Fallback local si no hay GEMINI_API_KEY
```

---

## 🌐 API REST — ENDPOINTS ACTIVOS

### RAG (`/api/rag`)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/rag/search` | Búsqueda semántica (q, topK, type, tags) |
| GET | `/api/rag/status` | Estado vector store |
| POST | `/api/rag/reindex` | Reindexar completo |
| POST | `/api/rag/learn` | Guardar Q&A (sin reindex) |
| GET | `/api/rag/answer` | Respuesta TERRA + Gemini (rate limit 20/min) |

### Knowledge (`/api/knowledge`)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/knowledge/search` | Búsqueda unificada |
| GET | `/api/knowledge/list` | Listado metadatos (`library/metadata/index.json`) |
| GET | `/api/knowledge/status` | Estado motor |
| POST | `/api/knowledge/ask` | Consulta asistente |
| POST | `/api/knowledge/reindex` | Reindexar library/ |
| GET | `/api/knowledge/course/:id` | Contenido completo de un curso desde `agricultura-antigua-export.json` (questions, practicalTests, studyContent, farmerNote) |
| POST | `/api/knowledge/community-question` | Registra pregunta comunidad (whitelist contactType + validación email) → `rag_data/user-questions.json` |

### Cursos (`/api/courses`)
| Método | Endpoint |
|--------|----------|
| GET | `/api/courses` |
| GET | `/api/courses/advanced` |
| GET | `/api/courses/:id` |

### Documentos (`/api/documents`)
| Método | Endpoint |
|--------|----------|
| GET | `/api/documents` |
| GET | `/api/documents/:id` |

### Recetas (`/api/recipes`)
| Método | Endpoint |
|--------|----------|
| GET | `/api/recipes` |
| GET | `/api/recipes/:id` |

### Búsqueda y otros
| Endpoint | Propósito |
|----------|-----------|
| `/api/search/unified` | Búsqueda híbrida del header; delega en el KnowledgeEngine y normaliza el shape |
| `/api/sitemap.xml` | Mapa del sitio |
| `/api/agrovoc` | Vocabulario AGROVOC |
| `/api/agrovoc/:id` | Concepto AGROVOC |

**Nota:** `/api/campus`, `/api/glossary`, `/api/search`, `/api/sitemap`, `/api/ai-manifest` y `/api/recommend` se eliminaron en la migración Strangler Fig. El manifiesto real vive en `server/routes/status.ts`.

**Docs interactivas**: `/api/docs` (Swagger UI)

---

## 🧠 SISTEMA TERRA — ASISTENTE CONVERSACIONAL

### Flujo de Datos
```
Usuario → ChatInterface → useAssistant hook
                    │
                    ▼
            AssistantOrchestrator
                    │
                    ├─▶ KnowledgeEngine (multiproveedor)
                    │       ├─▶ MarkdownProvider (local: grafo + index-data)
                    │       └─▶ RAGProvider (remoto: POST /api/knowledge/search)
                    │
                    ├─▶ Grafo Conocimiento (fuzzy search ~1500 nodos)
                    ├─▶ WorkspaceManager (paneles Zustand)
                    └─▶ Memoria (BrainContext + localStorage)
```

### Contextos React
| Contexto | Propósito |
|----------|-----------|
| `AuthContext` | Autenticación (password gate AI-Ready) |
| `BrainContext` | Estado asistente: mensajes, loading, `sendMessage`, `clearConversation` |
| `ProgressContext` | Progreso cursos, logros |
| `UIContext` | Tema, sidebar, modales, toolbars |

### Hooks Clave
| Hook | Ubicación | Propósito |
|------|-----------|-----------|
| `useAssistant` | `src/ui/useAssistant.ts` | API principal chat |
| `useKnowledge` | `src/hooks/useKnowledge.ts` | Búsqueda unificada |
| `useSearch` | `src/hooks/useSearch.ts` | Búsqueda keyword |
| `useViewAction` | `src/hooks/useViewAction.ts` | Acciones vista |

---

## 📊 MÉTRICAS DE CALIDAD ACTUALES (2026-12-08)

| Métrica | Valor Actual | Objetivo | Estado |
|---------|-------------|----------|--------|
| **MRR (40 queries ES, mejor RRF)** | **0.861** | ≥ 0.811 (gate F6) | ✅ **Superado** |
| **MRR (24 queries EN, mejor RRF)** | **0.667** | ≥ 0.676 (gate F6) | ❌ **Preexistente** (0.667 también con los índices previos a F6) |
| **Hit@1** | **77.5%** | > 40% | ✅ **Superado** |
| **Hit@5** | **95%** | > 60% | ✅ **Superado** |
| **Hit@10** | **95%** | > 75% | ✅ **Superado** |
| **Vectores RAG** | **5,089** | — | ✅ |
| **Nodos grafo** | 3,851 | — | ✅ |
| **Relaciones grafo** | 29.916 | > 20,000 | ✅ |
| **Nodos huérfanos** | 1 (0.0%) | < 5% | ✅ |
| **Latencia búsqueda** | ~150ms (ChromaDB) / ~300ms (fallback) | < 200ms | ✅/🟡 |
| **Latencia respuesta (Gemini)** | ~2.5s | < 3s | ✅ |
| **Cobertura glosario** | 1,383/1,383 | 100% | ✅ |
| **Cobertura comunidad** | 2,468/2,468 canónicas + 115 variantes | 100% | ✅ |

### Hallazgo clave MRR
- **Antes (v2.3.0)**: MiniLM-L6-v2 384d → MRR 0.133, Hit@1 10%
- **Ahora (v2.4.0)**: bge-base-en-v1.5 768d + cross-encoder → **MRR 0.563, Hit@1 48%**
- **Mejora**: +323% MRR, +380% Hit@1

**Cambios aplicados**:
1. Embeddings `bge-base-en-v1.5` (768d) reemplaza `all-MiniLM-L6-v2` (384d)
2. Cross-encoder `ms-marco-MiniLM-L-6-v2` para re-ranking top-20 → top-10
3. ChromaDB HNSW para búsqueda aproximada eficiente
4. Golden dataset 50 queries anotadas con keywords para evaluación continua

---

## 🔒 SEGURIDAD

| Medida | Implementación |
|--------|----------------|
| Sanitización XSS | `rehype-sanitize` en renderizado markdown chat |
| HTTP Headers | Helmet (CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Permissions-Policy) |
| Rate Limiting | 100 req/15min global, 20/min RAG answer |
| Validación entrada | Zod en todas las rutas API |
| Autenticación | Password gate para AI-Ready (`aa-admin`) |
| CORS | Orígenes permitidos: `localhost:3000`, `localhost:5173` |
| Sin secretos en repo | API keys vía variables entorno (`GEMINI_API_KEY`) |
| Manejo de errores | Respuestas API con mensajes genéricos (`Internal Server Error`); detalles (`error.message`/`stack`) solo en logs del servidor |
| Auditoría de dependencias | `npm audit`: 33 → 8 vulnerabilidades (3 → 0 critical) con `npm audit fix` + `vitest@4.1.12`; las 8 restantes solo se cierran degradando `@xenova/transformers` (rompería RAG) o `swagger-jsdoc` (build de docs) |

---

## 📊 OBSERVABILIDAD

### Logging Estructurado (`server/observability/logger.ts`)
- **Pino** para logging estructurado JSON
- **Pino-pretty** en desarrollo con colores y timestamps
- Loggers por subsistema: `ragLogger`, `apiLogger`, `authLogger`, `graphLogger`, `searchLogger`, `feedbackLogger`
- Niveles: `debug`, `info`, `warn`, `error`
- Contexto automático: requestId, traceId, spanId

### Métricas Prometheus (`server/observability/metrics.ts`)
- **Contadores**: requests totales, errores, búsquedas RAG, reindexados
- **Gauges**: vectores indexados, resultados búsqueda, memoria
- **Histogramas**: latencia requests, latencia búsqueda RAG, tiempo reindexado
- **Middleware Express**: `metricsMiddleware` auto-instrumenta todas las rutas
- **Endpoint**: `GET /api/metrics` (formato Prometheus text)

### Distributed Tracing (`server/observability/tracing.ts`)
- **Span-based tracing** con traceId/spanId propagados via headers
- **Middleware Express**: `tracingMiddleware` crea span por request
- **Headers de propagación**: `X-Trace-ID`, `X-Span-ID`
- **Child spans** para operaciones internas (RAG search, graph query, etc.)
- **Eventos**: errores, timestamps, atributos custom
- **Decorator** `@traced` para métodos de clase

### Endpoints de Observabilidad
| Endpoint | Propósito |
|----------|-----------|
| `GET /api/health` | Health check (status, uptime, memory, version) |
| `GET /api/metrics` | Métricas Prometheus text format |
| `GET /api/status` | Estado API + endpoints disponibles |

### Integración Express (`server/index.ts`)
```typescript
app.use(tracingMiddleware);  // Primero: tracing
app.use(metricsMiddleware);  // Segundo: métricas
```

### Graceful Shutdown
- Manejo `SIGTERM`/`SIGINT`
- Flush final de métricas
- Cierre limpio de conexiones

---

## 🚀 DESPLIEGUE

### Variables de Entorno
```bash
# .env
GEMINI_API_KEY=tu_api_key_aqui
PORT=3001
API_PORT=3001
CORS_ORIGIN=http://localhost:3000
DISABLE_HMR=false
```

### Comandos
```bash
# Desarrollo
npm run dev          # Frontend Vite :3000
npm run api          # Backend Express :3001
npm run api:dev      # Backend con watch

# Producción
npm run build        # Frontend → dist/
npm run api          # Backend producción

# RAG
npm run rag:reindex      # Reindexar legacy (indexer.ts → JSON fallback)
npm run rag:verify       # Chunker vs vectors.json: IDs, textos y metadatos
npm run rag:reconcile    # Incremental: retira obsoletos, embebe lo cambiado, refresca metadatos
npm run rag:library      # 🚫 Bloqueado (F6.1): duplica glosario/biblioteca; solo con ALLOW_LIBRARY_INDEXER=1
npm run rag:chroma:init  # Inicializar colección ChromaDB
npm run rag:chroma:reindex  # Reindexar completo en ChromaDB (768d)
npm run rag:reindex:batched  # Reindexado por lotes resumible

# Calidad
npm run lint             # tsc --noEmit
npm run test             # Vitest unitarios
npm run test:e2e         # Playwright E2E
npm run test:ragas       # Evaluación RAGAS (MRR, Hit@K)
```

### Docker (ChromaDB + Redis)
```bash
# Producción
docker compose up -d    # frontend:3000 y backend:3001 públicos; Chroma y Redis solo en la red interna
docker compose down     # Detiene servicios

# Desarrollo
docker compose -f docker-compose.dev.yml up -d
```

### Docker Multi-stage Builds
| Dockerfile | Stages | Output |
|------------|--------|--------|
| `Dockerfile.frontend` | builder → nginx | Frontend estático en nginx |
| `Dockerfile.backend` | builder → node | Backend Node.js production |

### Docker Compose
| Archivo | Servicios | Uso |
|---------|-----------|-----|
| `docker-compose.yml` | frontend, backend, chromadb, redis | Producción |
| `docker-compose.dev.yml` | frontend-dev, backend-dev, chromadb, redis | Desarrollo con hot-reload |

### Nginx Frontend (`nginx.frontend.conf`)
- SPA fallback a `index.html`
- Gzip compression
- Cache static assets (1 year)
- Security headers (X-Frame-Options, CSP, etc.)
- Proxy opcional `/api/` → backend

### CI/CD Pipeline (GitHub Actions)
**Archivo**: `.github/workflows/ci.yml`

**Jobs**:
| Job | Descripción | Triggers |
|-----|-------------|----------|
| `lint` | TypeScript check (`tsc --noEmit`) | push, PR |
| `test` | Vitest unitarios | push, PR |
| `test-e2e` | Playwright E2E (chromium) | push, PR |
| `rag-eval` | RAG evaluation MRR/Hit@K | push, PR |
| `build` | Build frontend + backend | push, PR (needs lint, test) |
| `docker` | Build & push Docker images | push a main/feature/improve |
| `deploy-staging` | Deploy a staging | push a main/feature/improve (needs all tests) |

**Quality Gates**: `lint + test + test-e2e + rag-eval` deben pasar antes de `build` y `deploy-staging`.

**Notificaciones**: Job `notify` en fallo (Slack/Discord/Email configurable).

### Variables de Entorno CI/CD
| Variable | Descripción | Requerida |
|----------|-------------|-----------|
| `GEMINI_API_KEY` | Para RAG evaluation | Sí (en secrets) |
| `STAGING_DEPLOY_KEY` | SSH key staging deploy | Solo staging |
| `SLACK_WEBHOOK` | Notificaciones fallos | Opcional |

### Build de Producción
```
dist/                    # Frontend compilado
server/                  # Backend TypeScript compilado
library/                 # Datos (se copian en build)
rag_data/vectors.json    # Vector store (se regenera en deploy)
chroma_data/             # ChromaDB persistente
logs/                    # Logs estructurados
```

---

## 🧪 TESTS Y CALIDAD

| Tipo | Framework | Cantidad | Comando |
|------|-----------|----------|---------|
| Unitarios | Vitest + React Testing Library | 53 tests (7 files) | `npm run test` |
| E2E | Playwright | 6 specs | `npm run test:e2e` |
| TypeScript | `tsc --noEmit` | 0 errores | `npm run lint` |
| Lint | TypeScript strict | Compilación limpia | `npm run lint` |

**Quality Gate**: Pipeline CI requiere `lint + test` passing.

---

## 📈 DEUDA TÉCNICA PRIORIZADA (actualizado v2.5.0)

| Prioridad | Tarea | Esfuerzo | Impacto | Estado |
|-----------|-------|----------|---------|--------|
| **P0** | Evaluación RAGAS (faithfulness, relevance) | Medio | Alto | 🟡 Parcial (MRR/Hit@K ✅) |
| **P0** | Tests integridad grafo (Louvain, Jaccard) | Bajo | Alto | ✅ **Completado** (`scripts/graph-integrity.ts`) |
| **P0** | Migrar embeddings a 768d+ (bge-base-en-v1.5) | Alto | Alto | ✅ **Completado** |
| **P1** | Cross-encoder re-ranking post-retrieval | Alto | Alto | ✅ **Completado** |
| **P1** | Dataset anotado 100+ queries | Medio | Alto | ✅ **Completado** (100 queries) |
| **P1** | Tests routing TERRA con Gemini real | Bajo | Medio | 🟡 Pendiente |
| **P1** | Documentar arquitectura TAZ | Bajo | Medio | 🟡 Pendiente |
| **P1** | Revisar rate limit RAG (20/min) | Bajo | Medio | 🟡 Pendiente |
| **P2** | Detección comunidades grafo (Louvain) | Medio | Medio | ✅ **Completado** (80 comunidades, modularidad 0.418) |
| **P2** | Observabilidad (logs, métricas, tracing) | Medio | Medio | ✅ **Completado** (Pino, Prometheus, tracing) |
| **P2** | Migrar vector store a ChromaDB real | Alto | Alto | ✅ **Completado** (dual: real + fallback) |
| **P2** | Reducir nodos huérfanos (19.6% → <5%) | Medio | Alto | ✅ **Completado** (0% huérfanos, 96% en componente principal) |
| **P2** | Completar golden dataset a 100+ queries | Medio | Alto | ✅ **Completado** (100 queries) |
| **P2** | CI/CD Pipeline robusto | Medio | Alto | ✅ **Completado** (GitHub Actions + Docker) |
| **P2** | Tema oscuro/claro | Bajo | Medio | ✅ **Completado** |
| **P2** | Búsqueda unificada en header | Bajo | Medio | ✅ **Completado** |

---

## 🗂️ ESTRUCTURA REPOSITORIO

```
AGRICULTURA ANTIGUA/
├── .github/workflows/           # CI/CD
├── docs/                        # Documentación técnica
│   ├── adr/                     # Architecture Decision Records
│   ├── TECHNICAL.md             # Este documento
│   └── HISTORIAL.md             # Changelog detallado
├── e2e/                         # Playwright specs
├── library/                     # Fuente única de datos
│   ├── metadata/
│   │   ├── index.json           # Índice maestro (73 items)
│   │   ├── glosario-enriquecido-completo.json
│   │   ├── comunidad-qa.json
│   │   ├── knowledge-nodes.json
│   │   └── glosario-enriquecido.json (legacy)
│   └── content/
│       ├── articles/
│       ├── courses/
│       ├── courses-advanced/
│       ├── glossary/
│       ├── manuals/
│       ├── recipes/
│       └── research/
├── rag_data/
│   ├── vectors.json             # 5,089 vectores
│   ├── golden-dataset.json      # 20 queries evaluación
│   └── auto-learned.json        # Q&A aprendidos
├── scripts/
│   ├── unify-knowledge-nodes.ts
│   ├── generate-relations.ts
│   ├── parse-qa-markdown.ts
│   ├── enrich-glossary-full.ts
│   ├── eval-rag-mrr.ts
│   ├── test-terra-routing.ts
│   └── retry-glossary-enrichment.ts
├── server/
│   ├── index.ts                 # Express server
│   ├── swagger.ts               # Swagger config
│   ├── routes/                  # 4 routers activos
│   └── rag/                     # Pipeline RAG completo
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── components/              # 25+ componentes
│   ├── core/                    # Motor interno
│   ├── contexts/                # 4 contextos React
│   ├── hooks/                   # 4 hooks principales
│   ├── providers/               # 3 proveedores conocimiento
│   ├── services/                # 2 servicios datos
│   ├── ui/                      # Zustand store + hook
│   ├── assistant/               # Orchestrator
│   ├── core/engine/             # 11 archivos motor
│   ├── core/knowledge/          # Grafo + fuzzy
│   ├── core/search/             # UnifiedIndex
│   ├── types/                   # Tipos dominio
│   ├── constants/               # Rutas, meta, membership
│   ├── utils/                   # Formatters, storage
│   └── __tests__/               # Vitest tests
├── TAZ/                         # Memoria experiencial agente
├── CONOCIMIENTO_COMPLETO.md     # Mapa unificado (referencia)
├── INFORME_TECNICO.md           # Informe auditoría v2.2.1
├── mapa-conocimiento-agroecologico.md  # Documento A (usuario)
├── docs/mapa-conocimiento-agroecologico.md  # Copia en docs/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── INFORME_TECNICO.md
└── README.md
```

---

---

## 🔗 ENLACES RÁPIDOS

| Recurso | Enlace |
|---------|--------|
| **Documento A (Usuario)** | `docs/mapa-conocimiento-agroecologico.md` |
| **Documento B (Técnico)** | `docs/TECHNICAL.md` (este archivo) |
| **Informe Auditoría** | `INFORME_TECNICO.md` |
| **Mapa Conocimiento Unificado** | `CONOCIMIENTO_COMPLETO.md` |
| **Swagger UI** | `http://localhost:3001/api/docs` |
| **Frontend Dev** | `http://localhost:3000` |
| **Backend API** | `http://localhost:3001` |

---

## 📝 HISTORIAL DE VERSIONES

| Versión | Fecha | Cambios Principales |
|---------|-------|---------------------|
| 1.0.0 | 2026-06 | Lanzamiento inicial motor goal-oriented |
| 1.3.0 | 2026-07 | Correcciones: duplicación paneles, layers, ESM |
| 1.4.0 | 2026-07-19 | Migración Strangler Fig: UI → libraryService |
| 2.0.0 | 2026-07-20 | Cierre Strangler Fig: `src/data/` eliminado |
| 2.1.0 | 2026-07-21 | Rediseño visual 3D (glassmorphism, bento grid) |
| **2.2.0** | **2026-07-21** | **Grafo Conocimiento + TERRA + RAG Robusto** |
| 2.2.1 | 2026-07-21 | Embedding glosario optimizado + rate limit 20/min |
| **2.3.0** | **2026-08-06** | **Seguridad + pruebas**: eliminación de `error.message`/`stack` en respuestas API, `npm audit fix` (11→7 vulns), tests unitarios 28→44, endpoints `course/:id` + `community-question` documentados |
| **2.4.0** | **2026-08-29** | **RAG Quality Overhaul**: bge-base-en-v1.5 (768d), ChromaDB HNSW, cross-encoder re-ranking, MRR 0.133→0.563, Hit@1 10%→48%, golden dataset 50 queries, batched reindex, graph integrity tests, accessibility toolbar inline, lint clean |
| **2.5.0** | **2026-08-29** | **Platform Hardening**: Observabilidad completa (Pino, Prometheus, tracing), Tema oscuro/claro, Búsqueda unificada header, CI/CD GitHub Actions, Docker multi-stage + compose prod/dev, Nginx config, Observabilidad endpoints, Métricas Prometheus, Distributed tracing, Golden dataset 100 queries (MRR 0.668, Hit@1 60%), Grafo enriquecido (0% huérfanos, 80 comunidades Louvain modularidad 0.418), CI/CD pipeline completo (GitHub Actions + Docker + staging deploy) |

---

## 📋 CHECKLIST DEPLOY PRODUCCIÓN

- [ ] `GEMINI_API_KEY` configurada en servidor
- [ ] `npm run build` sin errores
- [ ] `npm run lint` → 0 errores
- [ ] `npm run test` → 323/323 passing
- [ ] `npm run test:e2e` → 6/6 passing
- [ ] `npm run rag:verify` → 5.089 vectores consistentes (0 faltantes, 0 obsoletos, 0 cambios)
- [ ] Variables entorno producción configuradas
- [ ] CORS origen producción configurado
- [ ] Rate limits ajustados a tráfico esperado
- [ ] Logs y monitoreo configurados
- [ ] Backup `rag_data/vectors.json` programado

---

*Fin de documentación técnica v2.3.0*