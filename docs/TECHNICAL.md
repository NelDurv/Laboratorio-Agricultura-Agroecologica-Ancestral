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

Las recetas pueden provenir del dataset estructurado `home-recetas` o de un
documento Markdown individual `type: recipe` con cuerpo de al menos 80
caracteres. El catálogo deriva su `fullText`; RAG y búsqueda local indexan este
texto. Los IDs de recetas Markdown deben ser únicos frente al dataset
`home-recetas`; una colisión detiene la indexación en vez de duplicar contenido.

El chunker limita cada fragmento a 750 caracteres y divide documentos Markdown
por encabezados y páginas explícitamente marcadas. Los metadatos conservan ruta,
sección y número de fragmento; la página solo se indica si la fuente contiene
un marcador como `<!-- page: 14 -->`. Las citas del chat muestran esa ubicación.

Los documentos indexables de Biblioteca pueden declarar `related_resources`
con IDs exactos del catálogo. `catalog:check` rechaza IDs inexistentes, que no tengan nodo en el grafo, autorreferencias y duplicados; la búsqueda local convierte esos vínculos curados en relaciones `related` del grafo y la biblioteca los muestra. No se crean enlaces temáticos automáticos a partir de similitud textual.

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

1. La interfaz envía las preguntas factuales a `POST /api/knowledge/ask`; la ruta valida consulta y perfil.
2. `AssistantOrchestrator` recupera fragmentos una sola vez con `searchChunks`.
3. La política filtra resultados por puntuación mínima interna y anclaje léxico (título o varias coincidencias en el contenido).
4. Si no hay evidencia relacionada, devuelve abstención o pide contexto antes de invocar Gemini.
5. Si hay evidencia, el mismo conjunto filtrado alimenta el contexto, el fallback local y las citas verificables.

La respuesta comparte el contrato de `shared/assistant.ts`: estado (`answered`,
abstención, aclaración o `fallback-local`), perfil aplicado, citas y número de
fragmentos. Los perfiles `beginner`, `technical` y `community` modifican la
presentación, no la recuperación ni la decisión de evidencia. El score interno
no se muestra como probabilidad. El benchmark de política y abstención está en
`scripts/fixtures/rag-answer-benchmark.json` y se ejecuta con
`npm run test:rag-answers`; es una comprobación determinista de casos, no una
calibración estadística universal.

El chat mantiene `GoalProcessor` para acciones locales y navegación; las
preguntas factuales usan la API. Si el servicio falla, la interfaz informa el
fallo y ofrece la respuesta local básica, sin simular un estado de respuesta RAG.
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
npm run test:rag-answers
npm run test:coverage
npm run test:e2e
npm run build
npm run rag:verify
npm run catalog:check
```

Vitest cubre unidades, contratos e integridad de datos. Playwright cubre navegación y flujos críticos.

## Preparación de conocimiento

`npm run knowledge:prepare -- --input=archivo.txt` acepta Markdown o texto
plano de hasta 1 MB y crea un borrador Markdown bajo `knowledge-drafts/`.
También acepta transcripciones `.vtt` y `.srt`, conserva cada intervalo de
tiempo en el texto y admite los tipos de catálogo `audio` y `video`. No procesa
archivos multimedia binarios ni realiza transcripción automática. Se pueden
indicar `--title`, `--type`, `--source`, `--author`, `--id` y `--output`.
El comando valida el tipo y el ID frente al catálogo, no modifica el original y
rechaza salidas dentro de `library/`. La herramienta no extrae PDF/DOCX, no
publica ni actualiza catálogo, grafo o vectores; una persona debe revisar el
borrador y seguir el proceso editorial antes de incorporarlo a la fuente
canónica.

## Docker

```bash
docker compose up -d
docker compose down

docker compose -f docker-compose.dev.yml up -d
```

Los servicios de datos deben conservarse en redes internas y volúmenes con nombre.

## Estado verificable

- RAG: 4.346 chunks.
- Grafo canónico RAG (`knowledge-nodes.json`): 3.851 nodos y 29.916 relaciones.
- Grafo de Biblioteca (`public/knowledge-graph.json`): 3.935 nodos y 39.203 aristas; se regenera con `npm run build:graph`.
- Glosario: 1.383 términos canónicos.
- Comunidad: 2.468 preguntas canónicas y 115 variantes.
- MRR español del pipeline desplegado: 0.866 (40 consultas).
- MRR inglés del pipeline desplegado: 0.633 (24 consultas).
- Hit@5 / Hit@10: ES 0.900 / 0.950; EN 0.750 / 0.792.
- Ambas evaluaciones cumplen los gates configurados en CI.
- Duplicados de embedding: 0.

## Referencias

- [Informe técnico](../INFORME_TECNICO.md)
- [README](../README.md)
- [Plan de mejora](knowledge-architecture/03-plan-mejora.md)
- [Proceso de carga](knowledge-architecture/04-proceso-carga-conocimiento.md)
- [Historial](HISTORIAL.md)
