# Documentación Técnica

**Proyecto:** Laboratorio de Agricultura Agroecológica Ancestral
**Versión:** 3.3.0
**Fecha:** 8 de diciembre de 2026
**Rama:** `main`

## Arquitectura

```text
Cliente (Vite :3000)
  React | TypeScript | Knowledge Engine | UI
                    |
                    | /api
                    v
Servidor (Express :3001)
  REST | RAG | grafo | métricas | autenticación
                    |
                    v
ChromaDB / fallback JSON / Gemini
```

## Frontend

- React 19.0
- TypeScript 5.8
- Vite 6
- Tailwind CSS 4
- React Router 7
- Zustand 5
- Motion 12
- Lucide React
- Testing Library y Playwright

Puntos de entrada principales:

- `src/main.tsx`
- `src/App.tsx`
- `src/layouts/Layout.tsx`
- `src/assistant/orchestrator.ts`
- `src/core/engine/`
- `src/services/`
- `src/providers/`

## Backend

- Express 5
- Zod 4
- Helmet 8
- CORS
- express-rate-limit
- Pino
- Swagger UI
- `@google/genai`

Puntos de entrada principales:

- `server/index.ts`
- `server/routes/`
- `server/knowledge/`
- `server/rag/`
- `server/observability/`
- `server/middleware/`

## Fuente de conocimiento

```text
library/
  content/
    articles/
    courses/
    glossary/
    manuals/
    recipes/
    research/
  metadata/
    index.json
    glosario-enriquecido-completo.json
    comunidad-qa.json
    knowledge-nodes.json
```

`library/metadata/index.json` se genera desde el frontmatter y los datasets. No debe modificarse manualmente.

Comandos:

```bash
npm run catalog:sync
npm run catalog:check
npm run client:index
npm run client:index:check
npm run docs:sync
```

## Pipeline RAG

| Componente | Implementación |
|------------|----------------|
| Modelo de embeddings | `Xenova/bge-base-en-v1.5` |
| Dimensión | 768 |
| Vector store | ChromaDB HNSW, cosine |
| Respaldo | `rag_data/vectors.json` |
| Chunking | Texto compartido en `server/rag/chunker.ts` |
| Re-ranking | Cross-encoder MiniLM opcional |
| Generación | Gemini mediante `@google/genai` |

Secuencia:

1. Leer el catálogo y los datos consolidados.
2. Crear fragmentos con identidad estable.
3. Calcular embeddings.
4. Consultar ChromaDB o usar el índice JSON.
5. Comprimir o combinar contexto.
6. Generar una respuesta con referencias disponibles.

## Comandos RAG

```bash
npm run rag:reconcile
npm run rag:verify
npm run rag:reindex
npm run rag:reindex:batched
npm run rag:chroma:init
npm run rag:chroma:reindex
```

No se debe usar `rag:library` sin controlar la bandera `ALLOW_LIBRARY_INDEXER=1`, pues esa ruta puede duplicar fuentes ya consolidadas.

## API

| Grupo | Propósito |
|-------|-----------|
| `/api/knowledge` | Catálogo, consulta, cursos y comunidad |
| `/api/rag` | Buscar, responder, aprender e indexar |
| `/api/courses` | Cursos base y avanzados |
| `/api/documents` | Documentos |
| `/api/recipes` | Recetas |
| `/api/search/unified` | Búsqueda unificada del encabezado |
| `/api/health` | Estado del proceso |
| `/api/metrics` | Métricas Prometheus |
| `/api/docs` | Swagger UI |

## Seguridad

- Helmet y política de seguridad en el servidor y Nginx.
- CORS restringido.
- Rate limiting.
- Validación Zod.
- Límites de tamaño de request.
- Sin API keys o secretos versionados.
- Respuestas genéricas ante errores.
- ChromaDB y Redis no públicos en Docker.

## Observabilidad

- Logging JSON estructurado con Pino.
- Métricas con contadores, gauges e histogramas.
- Tracing con IDs de request, trace y span.
- Health check y logs por subsistema.
- Rotación de archivos configurable mediante `LOG_FILE`.

## Pruebas y calidad

```bash
npm run lint
npm run test
npm run test:data
npm run test:coverage
npm run test:e2e
npm run build
npm run rag:verify
npm run catalog:check
```

Vitest cubre unidades, contratos e integridad de datos. Playwright cubre navegación y flujos críticos.

## Docker

```bash
docker compose up -d
docker compose down

docker compose -f docker-compose.dev.yml up -d
```

Los servicios de datos deben conservarse en redes internas y volúmenes con nombre.

## Estado verificable

- RAG: 5.089 chunks.
- Grafo: 3.851 nodos y 29.916 relaciones.
- Glosario: 1.383 términos canónicos.
- Comunidad: 2.468 preguntas canónicas y 115 variantes.
- MRR español: 0.861.
- MRR inglés: 0.667, con mejora pendiente.
- Duplicados de embedding: 0.

## Referencias

- [Informe técnico](../INFORME_TECNICO.md)
- [README](../README.md)
- [Plan de mejora](knowledge-architecture/03-plan-mejora.md)
- [Proceso de carga](knowledge-architecture/04-proceso-carga-conocimiento.md)
- [Historial](HISTORIAL.md)
