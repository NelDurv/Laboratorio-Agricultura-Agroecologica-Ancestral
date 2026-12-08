# ADR-006: Golden Dataset 100 queries + RAGAS Evaluation

## Contexto
La evaluación RAG era ad-hoc (20 queries), sin dataset versionado, sin métricas continuas. MRR 0.133 no se mejoraba sin baseline estable.

## Decisión
1. Crear `rag_data/golden-dataset.json` con 100 queries anotadas (keywords, expected_type, expected_tags)
2. Script `scripts/eval-ragas.ts` para MRR, Hit@1/5/10 con matching semántico por keywords
3. Evaluación continua en CI/CD

## Consecuencias
- ✅ Baseline estable: MRR 0.668, Hit@1 60%, Hit@5 75%, Hit@10 79%
- ✅ 100 queries balanceadas por tipo (glosario, receta, comunidad, course32, biblioteca, mito, pilar)
- ✅ Matching por keywords + normalización Unicode (acentos)
- ✅ Reportes JSON versionados con timestamp
- ✅ Comando `npm run test:ragas` para CI/CD
- ⚠️ Requiere mantenimiento manual del dataset

## Estado
Completado v2.4.0 (2026-08-29)