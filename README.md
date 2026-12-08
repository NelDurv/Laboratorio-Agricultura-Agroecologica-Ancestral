# Laboratorio Respaldo Terra

Plataforma educativa y asistente conversacional sobre agricultura agroecológica ancestral. Integra React, Express, búsqueda híbrida RAG, un grafo de conocimiento y una biblioteca documental editable.

## Estado del proyecto

- Fecha de referencia: 8 de diciembre de 2026
- Rama principal: `main`
- Aplicación: React 19, TypeScript 5.8 y Vite 6
- API: Express 5 y TypeScript
- Conocimiento: ChromaDB/HNSW con respaldo vectorial JSON
- Embeddings: `Xenova/bge-base-en-v1.5` a 768 dimensiones
- Observabilidad: Pino, Prometheus y tracing distribuido
- Despliegue: Docker, Docker Compose y GitHub Actions

## Arquitectura breve

```text
Navegador
  -> React + Knowledge Engine + grafo local
  -> REST API de Express
  -> Pipeline RAG + ChromaDB/JSON + Gemini
  -> library/ como fuente documental
```

El contenido del catálogo se mantiene en `library/`, con metadatos generados por catálogo y Markdown como fuente editorial. Los índices RAG se generan a partir de las fuentes verificadas y no se deben editar manualmente.

## Inicio rápido

Requisitos: Node.js compatible con el proyecto y npm.

```bash
npm install --legacy-peer-deps
npm run dev
```

En otra terminal:

```bash
npm run api
```

- Frontend: `http://localhost:3000`
- API: `http://localhost:3001`
- Documentación Swagger: `http://localhost:3001/api/docs`
- Health check: `http://localhost:3001/api/health`

## Comandos principales

| Comando | Uso |
|---------|-----|
| `npm run dev` | Servidor de desarrollo Vite |
| `npm run api` | Servidor Express |
| `npm run api:dev` | Servidor Express con recarga |
| `npm run build` | Compilar el sitio y generar el sitemap |
| `npm run lint` | Validar tipos y ESLint |
| `npm run test` | Ejecutar pruebas Vitest |
| `npm run test:data` | Validar datasets, grafo y TAZ |
| `npm run test:e2e` | Ejecutar pruebas Playwright |
| `npm run test:rag-answers` | Validar abstención y evidencia de respuestas |
| `npm run catalog:sync` | Regenerar el índice del catálogo |
| `npm run catalog:check` | Comprobar sincronización del catálogo |
| `npm run knowledge:prepare -- --input=archivo.txt` | Crear un borrador local sin publicarlo |
| `npm run knowledge:prepare -- --input=transcripcion.vtt --type=video` | Preparar una transcripción de audio/video con tiempos |
| `npm run rag:reconcile` | Actualizar incrementalmente el índice RAG |
| `npm run rag:verify` | Verificar IDs, textos y metadatos del RAG |
| `npm run rag:reindex:batched` | Reindexar por lotes con progreso resumible |

El chat usa `POST /api/knowledge/ask` para preguntas factuales: una recuperación
compartida alimenta la política de evidencia, las citas y la respuesta. Si la
evidencia no es suficiente, Terra se abstiene; una calificación de respuesta no
incorpora contenido automáticamente. El preparador solo genera borradores fuera
de `library/`; la revisión y publicación siguen siendo manuales.

## Docker

```bash
docker compose up -d
docker compose down
```

El entorno de desarrollo puede iniciarse con:

```bash
docker compose -f docker-compose.dev.yml up -d
```

## Estado de conocimiento

- Índice RAG: 4.346 chunks
- Recetas Markdown `type: recipe` con cuerpo útil: indexadas en RAG y búsqueda local; IDs duplicados con `home-recetas` se rechazan
- Transcripciones `.vtt`/`.srt` preparadas como borradores Markdown `type: audio` o `video`: al aprobarlas e incorporarlas, RAG y búsqueda local conservan las marcas de tiempo; no se procesan archivos binarios
- Relaciones entre recursos: `related_resources` enlaza IDs de recursos indexables; el catálogo valida referencias a nodos del grafo y la biblioteca muestra los vínculos curados sin inferirlos automáticamente
- Fragmentación RAG: hasta 750 caracteres, conserva sección y ruta; muestra página solo cuando el Markdown declara `<!-- page: N -->`
- Grafo canónico RAG (`knowledge-nodes.json`): 3.851 nodos y 29.916 relaciones
- Grafo de Biblioteca (`public/knowledge-graph.json`): 3.935 nodos y 39.203 aristas; se regenera con `npm run build:graph`
- Glosario: 1.383 términos canónicos
- Comunidad: 2.468 preguntas canónicas y 115 variantes enlazadas
- Catálogo: 73 elementos con identidad y hash de contenido
- Evaluación RAG desplegada: MRR 0.866 ES y 0.633 EN (40 consultas ES, 24 EN)

Ambos resultados cumplen los gates vigentes de CI. Las cifras detalladas y su metodología están en el [Informe Técnico](INFORME_TECNICO.md).

## Documentación

- [Informe técnico](INFORME_TECNICO.md)
- [Documentación técnica](docs/TECHNICAL.md)
- [Mapa de conocimiento](docs/mapa-conocimiento-agroecologico.md)
- [Proceso de carga de conocimiento](docs/knowledge-architecture/04-proceso-carga-conocimiento.md)
- [Plan de mejora](docs/knowledge-architecture/03-plan-mejora.md)
- [Memoria TAZ](TAZ/TAZ.md)
- [Historial técnico](docs/HISTORIAL.md)

## Variables relevantes

Configuración de ejemplo:

```bash
cp .env.example .env
```

Las claves sensibles deben mantenerse fuera del repositorio, especialmente `GEMINI_API_KEY`. ChromaDB y Redis no deben exponerse públicamente.
