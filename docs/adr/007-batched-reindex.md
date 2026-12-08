# ADR-007: Reindexado por lotes resumible (Batched Reindex)

## Contexto
El reindexado completo (5,708 chunks, embeddings 768d) toma ~40 min y fallaba por timeout de shell. No había forma de reanudar tras fallo.

## Decisión
Script `scripts/reindex-batched.ts` que:
- Procesa en lotes de 50 chunks
- Guarda progreso en `rag_data/reindex-progress.json`
- Reanuda desde último lote completado
- Limpia progreso al terminar

## Consecuencias
- ✅ Reindexado completo exitoso: 5,708 chunks → 5,492 vectores
- ✅ Resiliente a interrupciones (timeout, OOM, red)
- ✅ Progreso visible (ETA, chunks/s)
- ✅ Comando `npm run rag:reindex:batched`
- ✅ Fallback JSON automático si ChromaDB no disponible

## Estado
Completado v2.4.0 (2026-08-29)