# ADR-001: Migrar embeddings a bge-base-en-v1.5 (768d)

## Contexto
El modelo anterior `Xenova/all-MiniLM-L6-v2` (384 dimensiones) producía MRR 0.133 y Hit@1 10%, muy por debajo del objetivo (>0.5 MRR, >40% Hit@1).

## Decisión
Migrar a `Xenova/bge-base-en-v1.5` (768 dimensiones) + cross-encoder re-ranking (`Xenova/ms-marco-MiniLM-L-6-v2`).

## Consecuencias
- ✅ MRR 0.133 → 0.668 (+403%)
- ✅ Hit@1 10% → 60% (+500%)
- ✅ Hit@5 15% → 75% (+400%)
- ⚠️ Modelo 4.7x más grande (~420MB vs ~90MB)
- ⚠️ Latencia de embedding ~2-3x mayor
- ✅ Re-ranking compensa precisión vs velocidad

## Estado
Completado v2.4.0 (2026-08-29)