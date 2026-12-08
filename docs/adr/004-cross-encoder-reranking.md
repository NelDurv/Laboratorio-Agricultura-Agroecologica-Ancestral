# ADR-004: Cross-encoder re-ranking post-retrieval

## Contexto
El retrieval por embeddings (bi-encoder) tiene limitaciones: optimiza similitud coseno, no relevancia real para la query. Top-K a menudo incluye resultados semánticamente similares pero no relevantes.

## Decisión
Añadir cross-encoder (`Xenova/ms-marco-MiniLM-L-6-v2`) para re-rankear top-20 → top-10 final.

## Consecuencias
- ✅ MRR 0.563 → 0.668 (+19%) solo con re-ranking
- ✅ Hit@1 48% → 60% (+25%)
- ✅ Hit@5 66% → 75% (+14%)
- ⚠️ Latencia adicional ~50-100ms por query
- ⚠️ Modelo adicional en memoria (~120MB)
- ✅ Solo re-rankear top-20 minimiza overhead

## Estado
Completado v2.4.0 (2026-08-29)