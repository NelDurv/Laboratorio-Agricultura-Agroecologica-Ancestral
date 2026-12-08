# ADR-002: Vector Store dual - ChromaDB (HNSW) + JSON fallback

## Contexto
El vector store anterior era JSON plano (`rag_data/vectors.json`, ~50MB) con búsqueda coseno lineal O(n). No escalable, sin filtros metadata eficientes.

## Decisión
Migrar a ChromaDB real (HNSW, persistente) con fallback automático a JSON si ChromaDB no está disponible.

## Consecuencias
- ✅ Búsqueda HNSW ~O(log n) vs O(n) lineal
- ✅ Filtros metadata nativos (typeFilter, tagFilter)
- ✅ Persistencia nativa + backup/restore
- ✅ Fallback transparente a JSON (cero downtime)
- ⚠️ Dependencia externa (Docker/ChromaDB server)
- ⚠️ Memoria adicional para HNSW index

## Estado
Completado v2.4.0 (2026-08-29) - ChromaDB client + fallback implementado