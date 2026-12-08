# Informe Técnico - Agricultura Agroecológica Ancestral

**Versión de documentación:** 3.3.0
**Fecha:** 8 de diciembre de 2026
**Rama:** `main`
**Audiencia:** Desarrollo, DevOps, arquitectura y gestión técnica

## 1. Resumen ejecutivo

El Laboratorio de Agricultura Agroecológica Ancestral es una plataforma web que combina contenido editorial, navegación temática, búsqueda híbrida y un asistente conversacional. El sistema utiliza React en el cliente y Express en el servidor, con una capa de conocimiento estructurada y un pipeline RAG respaldado por ChromaDB o JSON.

El proyecto integra datos consolidados, grafo de conocimiento, observabilidad, seguridad HTTP, pruebas automatizadas y despliegue mediante Docker y GitHub Actions.

## 2. Arquitectura

```text
+-------------------------------------------------------------+
| Cliente React / Vite                                        |
| React 19 | TypeScript | Zustand | Router | conocimiento UI |
| Knowledge Engine -> Markdown/RAG providers -> Workspace     |
+-------------------------------+-----------------------------+
                                | /api
                                v
+-------------------------------------------------------------+
| Servidor Express                                            |
| Rutas REST | motor de conocimiento | búsqueda y observación |
| RAG -> embeddings 768d -> ChromaDB/HNSW -> Gemini           |
+-------------------------------+-----------------------------+
                                |
                                v
+-------------------------------------------------------------+
| Biblioteca documental                                      |
| library/content/ | library/metadata/ | rag_data/ | grafo    |
+-------------------------------------------------------------+
```

## 3. Componentes principales

| Capa | Implementación |
|------|----------------|
| Frontend | React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4 |
| Estado | Zustand y contextos React |
| Cliente | Knowledge Engine, MarkdownProvider, RAGProvider |
| Servidor | Express 5, Zod, Helmet, rate limiting |
| RAG | Chunking, embeddings Xenova 768d, ChromaDB y fallback JSON |
| Generación | Gemini mediante `@google/genai` |
| Observabilidad | Pino, métricas Prometheus y tracing |
| Contenido | `library/content/` y `library/metadata/` |
| Pruebas | Vitest, Testing Library y Playwright |

## 4. Modelo de datos y fuentes

La fuente editorial está organizada en `library/content/`. El índice generado `library/metadata/index.json` reúne 73 elementos y contiene identidad estable, hash de contenido, fecha de actualización y versión.

### Artefactos consolidados

- `library/metadata/glosario-enriquecido-completo.json`: 1.383 términos canónicos.
- `library/metadata/comunidad-qa.json`: 2.468 preguntas canónicas y 115 variantes enlazadas.
- `library/metadata/knowledge-nodes.json`: 3.851 nodos y 29.916 relaciones.
- `public/knowledge-graph.json`: 3.935 nodos y 39.203 aristas; grafo de Biblioteca regenerado con `npm run build:graph`.
- `rag_data/vectors.json`: índice vectorial local de respaldo.
- `dist/knowledge-graph.json`: copia del artefacto público del grafo incluida en el build.

El índice del catálogo se genera con `npm run catalog:sync` y se valida con `npm run catalog:check`.

## 5. Pipeline RAG

1. Leer las fuentes consolidadas mediante el chunker.
2. Generar textos de embedding sin duplicar partes.
3. Crear vectores con `Xenova/bge-base-en-v1.5` a 768 dimensiones.
4. Consultar ChromaDB con HNSW y cosine.
5. Aplicar respaldo JSON si ChromaDB no está disponible.
6. Opcionalmente aplicar el reranker cross-encoder.
7. Componer la respuesta y citar el origen disponible.

Comandos operativos:

- `npm run rag:reconcile`: actualización incremental de vectores y metadatos.
- `npm run rag:verify`: comprobación de IDs, texto y metadatos.
- `npm run rag:reindex:batched`: reconstrucción completa resumible.
- `npm run rag:chroma:init`: inicialización de la colección ChromaDB.
- `npm run rag:chroma:reindex`: reconstrucción completa en ChromaDB.

## 6. API

Las rutas principales quedan agrupadas por:

- `/api/knowledge/*`: consulta, estado, cursos y registros de comunidad.
- `/api/rag/*`: búsqueda, respuesta, aprendizaje e indexación.
- `/api/courses/*`, `/api/documents/*` y `/api/recipes/*`: catálogos.
- `/api/search/unified`: búsqueda híbrida usada por la interfaz.
- `/api/health`: estado básico del proceso.
- `/api/metrics`: métricas Prometheus protegidas según configuración.
- `/api/docs`: documentación Swagger.

Las entradas externas se validan con Zod. Los errores no deben devolver mensajes internos o trazas al cliente.

## 7. Seguridad

- Helmet y cabeceras HTTP restrictivas.
- CORS limitado a los orígenes configurados.
- Rate limiting global y específico para consultas RAG.
- Validación de rutas y payloads.
- Sanitización de Markdown renderizado.
- Secretos mediante variables de entorno.
- ChromaDB y Redis en la red interna de Docker.
- Respuestas de error genéricas y registro estructurado en servidor.

## 8. Observabilidad y operación

Pino registra eventos estructurados por subsistema. Los contadores, gauges e histogramas se exponen en `/api/metrics`. El tracing utiliza request, trace y span IDs durante la ejecución de las solicitudes.

El `docker-compose.yml` ofrece el despliegue de producción. El compose de desarrollo ofrece los servicios de desarrollo separados. La imagen evita exponer bases de datos internas al host.

## 9. Accesibilidad e interfaz

- Tema claro/oscuro y preferencia tipográfica gestionados desde `UIContext`.
- Barra de accesibilidad única y persistente.
- Navegación con ARIA y estados de expansión.
- `<dialog>` nativo para overlays y foco gestionado.
- `h-dvh` y estructuras responsivas.
- Error boundaries globales y por ruta.
- Estados de carga, éxito y error en recursos remotos.

## 10. Calidad y resultados

| Métrica | Resultado | Estado |
|---------|-----------|--------|
| Chunks RAG | 4.346 | Actual |
| Vectores duplicados | 0 | Concluido |
| Nodos del grafo | 3.851 | Actual |
| Relaciones del grafo | 29.916 | Actual |
| Nodos y aristas del grafo de Biblioteca | 3.935 / 39.203 | Actual |
| Nodos huérfanos | 1 (0.03 %) | Dentro del gate |
| Glosario canónico | 1.383 términos | Actual |
| Comunidad canónica | 2.468 + 115 variantes | Actual |
| MRR español, línea base F6 | 0.861 | Histórico |
| MRR inglés, línea base F6 | 0.667 | Histórico |
| MRR español, pipeline desplegado (40 consultas) | 0.866 | Gate CI cumplido (≥0.80) |
| Hit@5 / Hit@10 español | 0.900 / 0.950 | Gates CI cumplidos (≥0.90 / ≥0.90) |
| MRR inglés, pipeline desplegado (24 consultas) | 0.633 | Gate CI cumplido (≥0.60) |
| Hit@5 / Hit@10 inglés | 0.750 / 0.792 | Gates CI cumplidos (≥0.70 / ≥0.75) |

La medición desplegada se ejecutó sobre `rag_data/vectors.json` porque ChromaDB
no estaba disponible; usa el benchmark actual por idioma y no es directamente
comparable con la línea base histórica F6.

Las pruebas deben ejecutarse antes de publicar:

```bash
npm run lint
npm run test
npm run test:data
npm run build
npm run rag:verify
npm run catalog:check
npm run test:e2e
```

## 11. Limitaciones conocidas

- El benchmark inglés no alcanza todavía el objetivo definido.
- El despliegue real puede requerir configuraciones específicas de entorno.
- ChromaDB puede necesitar inicialización antes del primer reindexado.
- `GEMINI_API_KEY` es necesaria para respuestas generativas; sin ella se conserva el modo local de respaldo.
- Las instalaciones Docker deben configurar volúmenes y secretos antes de exposición.

## 12. Documentación relacionada

- [README](README.md)
- [Documentación técnica](docs/TECHNICAL.md)
- [Proceso de carga de conocimiento](docs/knowledge-architecture/04-proceso-carga-conocimiento.md)
- [Plan de mejora](docs/knowledge-architecture/03-plan-mejora.md)
- [Auditoría actual](docs/knowledge-architecture/01-current-state-audit.md)
- [Historial técnico](docs/HISTORIAL.md)
