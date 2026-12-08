# ADR-009: RAG híbrido y revisión del idioma de los modelos

**Fecha:** 2026-11-24
**Estado:** Aceptado
**Contexto:** relevancia del RAG del servidor (corpus y consultas en español; embeddings y cross-encoder en inglés)

## Problema

El pipeline usaba `Xenova/bge-base-en-v1.5` (inglés) y `Xenova/ms-marco-MiniLM-L-6-v2` (cross-encoder inglés) sobre un corpus íntegramente en español. La hipótesis era que el desajuste de idioma explicaba respuestas como “humedad en el almacenamiento” para “¿cómo preparo bocashi paso a paso?”.

Antes de cambiar modelo e índice se midió:

1. El golden dataset de `rag_data/golden-dataset.json` **ya no corresponde al corpus**: solo 1 de 100 entradas tiene un `relevant_id` que exista en el índice actual (`kn__glosario:*`, `course32__c*`, etc.). El script `test:rag` además fijaba `all-MiniLM-L6-v2` (384d) contra vectores de 768d y leía un esquema antiguo (`expected`/`source`). El MRR 0.563 documentado **no era reproducible**.
2. Se creó `scripts/fixtures/rag-benchmark.json` (40 consultas en español, ids verificados contra el índice) y se reescribió `scripts/eval-rag-mrr.ts` para medir denso, léxico e híbrido con `matchesRelevantId` de `shared/golden-mapping`.

## Medición

40 consultas en español, 5.492 chunks, top-10:

| Configuración | MRR@10 | Hit@1 | Hit@3 | Hit@10 |
|---|---:|---:|---:|---:|
| Denso `bge-base-en-v1.5` (768d) | **0.855** | 82.5 % | 87.5 % | 90.0 % |
| Denso + boosting anterior (`chroma.ts`) | 0.155 | 7.5 % | 17.5 % | 40.0 % |
| Léxico BM25 español | 0.815 | 75.0 % | 85.0 % | 92.5 % |
| Denso `multilingual-e5-small` (384d, reindexado) | 0.831 | 77.5 % | 87.5 % | 92.5 % |
| `multilingual-e5-small` + boosting anterior | 0.103 | 5.0 % | 10.0 % | 30.0 % |
| Híbrido RRF sobre el corpus completo | 0.855 | 80.0 % | 90.0 % | 97.5 % |
| Pipeline real (30 densos + 30 léxicos) → RRF | 0.848 | 77.5 % | 92.5 % | 97.5 % |
| Pipeline real → orden RRF + score ponderado | 0.846 | 77.5 % | 92.5 % | 95.0 % |
| Pipeline real → ponderado 0.7 / 0.3 | 0.819 | 75.0 % | 90.0 % | 92.5 % |
| Pipeline real → ponderado 0.6 / 0.4 | 0.817 | 75.0 % | 92.5 % | 92.5 % |
| Pipeline real → ponderado 0.5 / 0.5 | 0.823 | 75.0 % | 92.5 % | 95.0 % |
| **Pipeline real → 0.5 / 0.5 sin títulos repetidos (implementado en español)** | **0.830** | 75.0 % | **92.5 %** | **97.5 %** |

24 consultas en inglés sobre el mismo corpus español:

| Configuración | MRR@10 | Hit@1 | Hit@3 | Hit@10 |
|---|---:|---:|---:|---:|
| Denso `bge-base-en-v1.5` | **0.619** | 58.3 % | 58.3 % | 79.2 % |
| Léxico BM25 español | 0.224 | 16.7 % | 25.0 % | 33.3 % |
| Pipeline 0.5 / 0.5 | 0.475 | 41.7 % | 45.8 % | 70.8 % |
| Pipeline 0.5 / 0.5 sin títulos repetidos | 0.486 | 41.7 % | 50.0 % | 70.8 % |
| **Pipeline peso adaptativo (0.8 denso / 0.2 BM25 en inglés)** | **0.696** | 66.7 % | 70.8 % | 79.2 % |

Conclusiones:

- **El modelo inglés no es el problema principal en español.** `bge-base-en` transfiere razonablemente al español y supera al multilingüe `e5-small` en este corpus. Cambiar de modelo exigía reindexar 5.492 vectores sin ganancia medible.
- **El boosting era el problema real.** `score *= 1.3` por etiqueta y `*= 1.2` por categoría sobre un coseno de 0.5–0.9 reordenaba el resultado: cualquier consulta con “avanzado”, “glosario”, “suelo”… disparaba el multiplicador. De 0.855 a 0.155 de MRR.
- **La señal léxica aporta en español.** BM25 sube Hit@10 y, fusionada, corrige términos que el denso no separa (nombres propios, siglas, transliteraciones como `bocashi`/`bokashi`).
- **En inglés la señal léxica estorba.** BM25 en español solo encuentra cognados sueltos (`transpiration` ≈ «transpiración») y arrastra documentos irrelevantes: con 0.5/0.5 el MRR cae de 0.619 (denso) a 0.486. Bajar el peso del BM25 a 0.2 devuelve 0.696, todavía por debajo del denso puro, así que el inglés queda como caso parcialmente cubierto.
- **El cross-encoder sigue sin discriminar** en español: la pipeline `text-classification` devuelve `score: 1` para todos los pares (logit real ≈ -9). Se mantiene el guard y pasa a ser opt-in (`RAG_RERANKER=true`).

## Decisión

1. Eliminar el boosting multiplicativo de `server/rag/chroma.ts`.
2. Recuperación híbrida: candidatos densos (`searchDocuments`, top-3K) + candidatos léxicos (`Bm25Index`, top-3K), con score `0.5 · coseno + 0.5 · BM25 normalizado`. El orden y el score salen de la misma fusión, para que la lista publicada no quede desordenada respecto al porcentaje que muestra la UI.
   - Se probó ordenar por RRF y publicar el score ponderado: sube a 0.846, pero devuelve listas donde el primer resultado vale 0.30 y el segundo 0.53. Se descartó por incoherente con la UI y con el umbral de `RAGProvider`.
   - Con 0.5/0.5 el acierto léxico exacto (`Protocolo de Elaboración de Abono Fermentado Bokashi`, BM25 11.4) entra en 0.5 y supera al ruido denso (~0.38); con 0.7/0.3 quedaba enterrado en sexto lugar. Ese era el caso reportado.
3. Peso adaptativo por idioma: `isLikelyEnglish(query)` en `server/rag/lexical.ts` decide entre 0.5/0.5 (español) y 0.8/0.2 (inglés). Es una heurística de marcadores (`the`, `how`, `what`, `is`, `and`… frente a `el`, `de`, `que`, `con`…), no un detector general; solo separa los dos casos que atiende el buscador. En español el resultado no cambia (0.830); en inglés evita que el BM25 español hunda el denso (0.486 → 0.696).
4. BM25 con tokenización española (acentos, ñ, stopwords) y expansión a distancia de edición ≤ 1 para erratas/transliteraciones cuando el término es raro (`df ≤ 3`, longitud ≥ 6): `bocashi` ≈ `bokashi`.
5. Colapsar títulos repetidos después de fusionar: el corpus de comunidad tiene preguntas duplicadas que ocupaban varios puestos del top-K (MRR 0.823 → 0.830, Hit@10 95 % → 97.5 %).
6. No cambiar el modelo ni reindexar el corpus. `EMBEDDING_MODEL`, `EMBEDDING_DIM` y los prefijos `query:`/`passage:` quedan configurables para poder evaluar un multilingüe en el futuro.
7. Re-ranking opt-in (`RAG_RERANKER=true`); por defecto no se carga el modelo inglés.
8. Benchmarks reproducibles en `scripts/fixtures/rag-benchmark.json` (español, default de `npm run test:rag`) y `scripts/fixtures/rag-benchmark-en.json` (inglés); el script acepta `--model`/`--dim`.
9. El umbral por defecto de `RAGProvider` baja de 0.5 a 0.3 para acompañar la nueva escala (un acierto puramente denso puntúa ~0.4).

## Consecuencias

- MRR 0.155 → 0.830 y Hit@10 40 % → 97.5 % en el benchmark español.
- En inglés, el denso solo alcanza 0.619 y el híbrido adaptativo 0.696: el buscador responde, pero sigue por debajo de un modelo multilingüe entrenado para ese cruce. La deuda real es de modelo/idioma, no de fusión.
- Primera búsqueda más lenta en modo Chroma (`coll.get` para construir BM25); en fallback JSON el corpus ya está en memoria. El índice BM25 se cachea y se invalida al indexar/limpiar.
- El score ya no es un coseno puro; los umbrales existentes (0.3 en el servidor y en `RAGProvider`) siguen funcionando porque la fusión se mantiene en 0..1.
- Efecto lateral: el BM25 indexa `título + etiquetas + texto`, así que una etiqueta que coincide con la consulta aporta evidencia léxica real (0.5 de peso como máximo). Ya no es un multiplicador, y el score nunca supera 1.
- `rag_data/golden-dataset.json` queda obsoleto: hay que regenerarlo o retirarlo para no volver a medir contra ids inexistentes.
- El corpus de comunidad tiene preguntas duplicadas (p. ej. cuatro variantes de «¿Cómo ayuda el manejo de la humedad en el almacenamiento?»). No es un problema de recuperación, pero desperdicia puestos del top-K; conviene deduplicar en origen.
