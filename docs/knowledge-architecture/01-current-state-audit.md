# Auditoría de duplicación — estado actual

**Fecha:** 30 de noviembre de 2026
**Rama:** `improve/rag-quality` · **Commit:** `7bca596`
**Alcance:** solo lectura. No se modificó ningún dato, índice ni archivo de contenido.
**Inventario machine-readable:** [`02-duplication-inventory.json`](./02-duplication-inventory.json)

---

## 1. Método

Se auditaron los 9 almacenes JSON de `library/metadata/`, el índice RAG (`rag_data/vectors.json`), los 71 Markdown de `library/content/` y los consumidores de código. Las comparaciones se hicieron con:

- SHA-256 del archivo completo.
- Normalización Unicode NFD, minúsculas y colapso de espacios para comparar términos, títulos y definiciones.
- Comparación de conjuntos por `id`, término y título.
- Conteo de filas, aristas dirigidas, aristas recíprocas y auto-aristas.
- Cobertura del grafo cliente (`src/core/search/unifiedIndex.ts`) frente al grafo servidor.

La auditoría **no reejecutó el RAG**: ChromaDB no está disponible en este equipo y el pipeline corre en fallback JSON. Las cifras de recuperación que se citan provienen de los logs ya existentes y se usan solo como línea base.

---

## 2. Resumen ejecutivo

1. **El glosario existe 5 veces completo y 1 vez como subconjunto.** 1.383 términos únicos producen **7.660 entradas** en seis representaciones. La copia Markdown es el 80% de todo el contenido `.md` del repositorio.
2. **La comunidad Q&A existe 2 veces.** 2.934 filas con **466 filas extra**, **171 grupos de título repetido** y **81 grupos con respuestas distintas**. No es duplicación exacta: es duplicación editorial.
3. **El grafo tiene 129 filas duplicadas, 1.193 aristas dirigidas repetidas y 263 auto-aristas.** Además, 18.232 de las 35.467 relaciones no tienen `strength`.
4. **El RAG contiene 361 chunks con texto exactamente duplicado** (6,6% del índice), casi todos de comunidad. El glosario aporta 2.425 chunks desde 1.383 fuentes.
5. **El dashboard de “duplicados exactos: 0” es un falso verde.** Los 71 `.md` no tienen hashes repetidos entre sí, pero **1.512 de las 1.562 definiciones del glosario Markdown son idénticas al JSON**. Un dedupe que solo mire `.md` nunca verá las copias entre almacenes.

---

## 3. Mapa de almacenes

| Almacén | Bytes | Filas | Rol | ¿Canónico? |
|---|---:|---:|---|---|
| `library/metadata/index.json` | 682.788 | 72 ítems | Catálogo + datasets inline | Parcial |
| `library/metadata/glosario-completo.json` | 549.587 | 1.512 | Glosario esquema viejo (`termino`, `definicion`) | No |
| `library/metadata/glosario-enriquecido-completo.json` | 2.872.727 | 1.512 | Glosario enriquecido | **Sí (candidato)** |
| `library/metadata/comunidad-qa.json` | 1.660.395 | 2.934 | Q&A comunidad | **Sí (candidato)** |
| `library/metadata/knowledge-nodes.json` | 12.151.554 | 4.446 | Grafo unificado | No (derivado) |
| `library/metadata/mitos.json` | 3.826 | 9 | Dataset | Sí |
| `library/metadata/pilares.json` | 4.267 | 5 | Dataset | Sí |
| `library/metadata/numeros-clave.json` | 724 | 8 | Dataset | Sí |
| `library/metadata/hero.json` | 277 | 3 | Dataset | Sí |
| `rag_data/vectors.json` | 97.111.710 | 5.492 chunks | Índice RAG + embeddings | No (derivado) |
| `library/content/**/*.md` | 674.045 | 71 | Contenido | Parcial |

**Contenido por carpeta:** 41 cursos, 11 artículos, 7 glosarios (6 de términos + `home-glosario`), 5 manuales, 4 recetas, 3 research.

---

## 4. Glosario: 5 copias completas + 1 subconjunto

### 4.1 Las representaciones

| # | Representación | Entradas | Formato | Relación verificada |
|---|---|---:|---|---|
| 1 | `glosario-completo.json` | 1.512 | `termino` + `definicion` | Esquema viejo |
| 2 | `glosario-enriquecido-completo.json` | 1.512 | `id`, `title`, `definition`, `simple_definition`, `technical_definition`, `key_concepts`, `route` | **Misma definición que #1: 1.383/1.383 términos** |
| 3 | `knowledge-nodes.json` (nodos `glosario`) | 1.512 | Nodo de grafo | `content` = `technical_definition` y `summary` = `simple_definition` en **1.512/1.512** |
| 4 | `index.json[glosario-completo].glosario` | 1.512 | Array inline | **Copia exacta de #1** (`JSON.stringify` idéntico) |
| 5 | `library/content/glossary/*.md` (6 archivos) | 1.562 | Markdown por categoría | **1.512/1.562 definiciones idénticas a #1 (96,8%)** |
| 6 | `index.json[home-glosario].glosario` | 50 | Array inline | **50/50 términos presentes en #2** (subconjunto) |

**Total:** 7.660 entradas para **1.383 términos únicos** → **5,5× duplicación**.

Los 6 Markdown de glosario suman **539.478 bytes**, el **80%** de los 674.045 bytes de todo `library/content/`.

### 4.2 Duplicación interna

- **116 grupos** de término repetido; **129 filas extra**.
- **110 grupos** tienen el mismo `technical_definition`; **6 grupos** tienen `technical_definition` distinta.
- Los `definition` largos sí difieren en todos los grupos: son versiones alternativas del mismo término.
- Casos extremos: `Ciclo del Azufre` tiene **3 filas** con `definition` de 122, 211 y 2.521 caracteres; `Ciclo del Carbono`, otras 3 filas con 164, 234 y 2.592.

En Markdown:

- **1.562 entradas**, **1.383 términos únicos**, **159 grupos repetidos**, **179 entradas extra**.
- Hay términos hasta **4 veces** repartidos entre archivos: `ciclo del hierro`, `suelo vivo`, `nicho ecológico`, `humificación`.
- Los 6 archivos son una partición por categoría, no una fuente independiente.

### 4.3 Consecuencia

El glosario no tiene un problema de “importaciones duplicadas”: tiene **cinco materializaciones del mismo dato** con dos esquemas y tres variantes de texto (`definicion`/`definition` larga, `technical_definition` corta y `simple_definition`). Cualquier dedupe por hash de archivo reporta 0 porque los archivos son distintos; cualquier dedupe por título encuentra 116 grupos; cualquier dedupe por contenido encuentra 1.383 términos repetidos entre almacenes.

---

## 5. Comunidad Q&A: 2 copias y 81 divergencias

| Representación | Filas | Relación |
|---|---:|---|
| `comunidad-qa.json` | 2.934 | Fuente |
| `knowledge-nodes.json` (nodos `comunidad`) | 2.934 | Derivado: título y contenido limpiados de `**`; **2.934/2.934 iguales tras normalizar** |
| Chunks RAG `comunidad` | 2.988 | Derivado con splits de respuestas largas |

### 5.1 Duplicación real

- **2.468 títulos únicos** para 2.934 filas → **466 filas extra**.
- **171 grupos** de título repetido.
- **90 grupos** tienen la misma respuesta (duplicado exacto seguro de consolidar).
- **81 grupos** tienen respuestas distintas (decisión editorial).
- **27 grupos** tienen más de 2 respuestas distintas.

Ejemplos verificados:

| Título | Filas | Respuestas distintas |
|---|---:|---:|
| “¿Qué importancia tiene el control de la temperatura en el semillero?” | 9 | 5 |
| “¿Por qué la falta de aireación del suelo causa clorosis?” | 7 | 4 |
| “¿Cómo actúa el *Bacillus subtilis* en la protección foliar?” | 2 | 2 |

No son duplicados de importación: son **variantes de redacción de la misma pregunta**, generadas por lotes distintos. Borrar por título sin revisar eliminaría matices (por ejemplo, una respuesta cita el Fotosistema II y otra la fotólisis del agua).

### 5.2 Impacto en el RAG

- 2.988 chunks de comunidad desde 2.934 nodos.
- **360 chunks con texto exactamente duplicado** (12% de los chunks de comunidad).
- 223 grupos de título repetido dentro del índice; 519 títulos extra.

---

## 6. Datasets de portada: copias exactas

Estos no requieren revisión editorial: son igualdad byte a byte verificada con `JSON.stringify`.

| Dataset | Filas | Copias | Estado |
|---|---:|---:|---|
| `mitos` | 9 | 3 | `inicio.mitos` = `inicio.mitos_json` = `mitos.json` |
| `pilares` | 5 | 3 | `inicio.pilares` = `inicio.pilares_json` = `pilares.json` |
| `numeros_clave` | 8 | 3 | `inicio.numeros_clave` = `inicio.numeros_clave_json` = `numeros-clave.json` |
| Glosario completo | 1.512 | 2 | `index.json` = `glosario-completo.json` |
| `home-glosario` | 50 | 1 + subconjunto | 50/50 presentes en el glosario completo |
| `home-biblioteca` | 9 | 1 | inline |
| `home-recetas` | 3 | 1 | inline |
| `casos-exito` | 3 | 1 | inline |
| `community_posts` | 0 | 1 | inline vacío |

**Consumidores actuales de las copias inline:**

- `src/services/index-data.ts` lee `glosarioCompleto.glosario`, `inicio.mitos`, `inicio.pilares`, `inicio.numeros_clave`, `home-recetas.recetas`, `casos-exito.casos_exito` y `community-posts.community_posts`.
- `server/rag/chunker.ts` lee `inicio.mitos`, `inicio.pilares`, `home-recetas.recetas` y `inicio.title`.

Por eso **no se pueden borrar las copias inline sin actualizar antes estos dos consumidores**. La consolidación es de código, no solo de datos.

---

## 7. Catálogo vs contenido

| Métrica | Valor |
|---|---:|
| Ítems en `index.json` | 72 |
| IDs únicos | 67 |
| Ítems sin `id` | **6** |
| Ítems con `contentHash` | **0** |
| Ítems con `version` | **0** |
| Ítems con `updated_at` | **0** |
| Rutas `.md` | 71 |
| Rutas `.json` | 1 |
| Rutas inexistentes | 0 |

**Los 6 ítems sin `id`** son los glosarios por categoría: `glosario-cientifico`, `glosario-clima`, `glosario-general`, `glosario-micronutrientes`, `glosario-riego`, `glosario-suelos`. Todos tienen `type: glossary` y `path` a su `.md`.

**13 Markdown sin `id`:**

- 6 glosarios por categoría.
- `home-biblioteca.md`, `subtemas-biblioteca.md`, `home-glosario.md`, `home-recetas.md`, `casos-exito.md`, `community-posts.md`, `instituciones-estudiantes.md`.

**8 IDs del catálogo que no existen como `id` en ningún `.md`:** `home-recetas`, `casos-exito`, `home-glosario`, `home-biblioteca`, `community-posts`, `instituciones-estudiantes`, `subtemas-biblioteca`, `glosario-completo` (este último apunta a JSON).

**4 discrepancias de tipo** entre `index.json` y el frontmatter:

| Archivo | `index.type` | `frontmatter.type` |
|---|---|---|
| `recipes/home-recetas.md` | `recipe` | `home-dataset` |
| `research/casos-exito.md` | `research` | `home-dataset` |
| `glossary/home-glosario.md` | `glossary` | `home-dataset` |
| `articles/home-biblioteca.md` | `document` | `home-dataset` |

**Consecuencia:** cualquier puerta de deduplicación basada en `id` o `contentHash` del catálogo **no puede funcionar hoy**: 6 ítems no tienen id, 13 archivos no tienen id y 0 ítems tienen hash. El `D-1` del documento de deduplicación es inalcanzable con estos datos.

---

## 8. Grafo: nodos, aristas y cobertura

### 8.1 Nodos

| Métrica | Valor |
|---|---:|
| Nodos | 4.446 |
| IDs únicos | 4.317 |
| Filas duplicadas | **129** |
| Grupos de ID duplicado | 116 |
| Grupos con contenido distinto | 6 |
| Nodos de glosario | 1.512 |
| Nodos de comunidad | 2.934 |
| Nodos sin relaciones | 0 |

Los 129 duplicados son exactamente los mismos 129 del glosario enriquecido. La mayoría son filas idénticas; 6 grupos tienen `content` distinto y el índice RAG conserva una arbitrariamente (mismo `id` de chunk).

### 8.2 Aristas

| Métrica | Valor |
|---|---:|
| Relaciones dirigidas | 35.467 |
| Aristas únicas no dirigidas | 23.154 |
| Pares recíprocos (`A→B` y `B→A`) | 11.600 |
| Aristas dirigidas repetidas | **1.193** |
| Auto-aristas (`A→A`) | **263** |
| Relaciones sin `strength` | **18.232** |
| Tipos de relación | `glosario` (11.413), `related` (18.232), `comunidad` (5.822) |
| Destinos huérfanos | 0 |

El grafo es internamente consistente en integridad referencial (0 huérfanos), pero **no en semántica ni en unicidad**: 1.193 aristas están repetidas con el mismo origen, destino y tipo; 263 nodos se apuntan a sí mismos; 18.232 relaciones no tienen fuerza.

### 8.3 Cobertura cliente vs servidor

| Grafo | Nodos | Glosario | Comunidad |
|---|---:|---:|---:|
| Servidor (`knowledge-nodes.json`) | 4.446 | 1.512 | 2.934 |
| Cliente (`buildUnifiedIndex()`) | **1.591** | 1.512 | **0** |

El cliente cubre el **35,8%** del grafo del servidor y **no incluye ninguna de las 2.934 Q&A**. Además, el cliente construye el glosario desde `index.json[glosario-completo].glosario`, que es el esquema viejo (`termino`/`definicion`), no el enriquecido. Es decir: el cliente tiene el glosario duplicado y **pierde** `difficulty`, `route` y `key_concepts`.

---

## 9. RAG: chunks y duplicación

| Métrica | Valor |
|---|---:|
| Chunks | 5.492 |
| IDs únicos | 5.492 |
| Chunks con texto exactamente duplicado | **361** (6,6%) |
| Grupos de texto duplicado | 158 |
| Grupos de título duplicado | 1.222 |
| Títulos extra | 1.566 |
| Chunks de glosario | 2.425 (desde 1.383 fuentes) |
| Chunks de comunidad | 2.988 (desde 2.934 fuentes) |
| Archivos de media | **0** |

### 9.1 Distribución

| `sourceType` | Chunks | Duplicados exactos |
|---|---:|---:|
| `glosario` | 2.425 | 0 |
| `comunidad` | 2.988 | 360 |
| `course32` | 32 | 0 |
| `course` | 9 | 0 |
| `biblioteca` | 10 | 0 |
| `mito` | 9 | 0 |
| `aprendido` | 8 | 1 |
| `pilar` | 7 | 0 |
| `receta` | 3 | 0 |
| `home` | 1 | 0 |

Los 361 duplicados exactos son, casi todos, respuestas de comunidad repetidas con otro `id`. El glosario no tiene texto duplicado porque cada término se parte en varios chunks (`__p0`, `__p1`, …), pero sí tiene **1.042 títulos extra** por los 129 nodos duplicados y por los splits.

### 9.2 Dos indexadores con coberturas distintas

- `chunkAllContent()` (usado por `indexer.ts`, `reindex-batched.ts` y `chroma-reindex.ts`) genera los 5.492 chunks actuales: incluye `knowledge-nodes` y excluye los `.md` de glosario.
- `library-indexer.ts` (`indexLibrary()`) indexa **los 71 `.md`** como `sourceType: 'document'`. Si se ejecuta, añadiría los 71 archivos como documentos: los **1.562 términos de glosario** que ya están en `knowledge-nodes` y los **10 documentos de biblioteca** que ya indexa `chunkAllContent`.

Hoy `vectors.json` no contiene chunks de `glosario-suelos.md` ni de los otros `.md` de glosario, así que la duplicación está latente, no activa. Pero el script existe y se puede ejecutar por error.

### 9.3 Metadatos

Los chunks actuales solo tienen: `source`, `sourceType`, `title`, `tags`, `type`, `category`/`categoria`, `difficulty`/`dificultad`, `autor`, `duracion`, `relations`, `fullText`, `numero`, `intent`, `tiempo`. **No hay `mediaType`, `author`, `license`, `updated_at` ni `timestampStart`.** Las facetas del plan de reestructuración saldrían vacías.

---

## 10. Lo que sí está limpio

No todo es duplicación. Los 71 archivos de contenido:

- **0 títulos duplicados** entre sí.
- **0 cuerpos duplicados** (hash del cuerpo sin frontmatter).
- **0 IDs duplicados** entre los 58 que tienen `id`.
- **0 rutas inexistentes** en `index.json`.

La duplicación no está en los archivos individuales: está **entre almacenes** y **dentro de los datasets agregados**.

---

## 11. Por qué el hash de archivo no detecta esto

El documento `ComoEvitarInformacionDuplicada.md` define D-1…D-5 y hace que el dashboard escanee solo `library/content/**/*.md`. Aplicado a este repositorio:

| Tipo del documento | Caso real | ¿Lo detecta el dashboard? |
|---|---|---|
| D-1 exacto | `index.json` glosario == `glosario-completo.json` | **No**: no escanea JSON |
| D-1 exacto | `mitos` inline == `mitos.json` | **No** |
| D-1 exacto | 1.512 definiciones `.md` == JSON | **No**: compara archivos, no definiciones |
| D-2 semántico | 81 grupos de Q&A con la misma pregunta y respuesta distinta | **No** |
| D-3 parcial | 6 grupos de glosario con `technical_definition` distinta | **No** |
| D-4 estructural | glosario en 6 representaciones | **No** |
| D-5 misma fuente | 129 filas de glosario con el mismo `id` | **No** |

El propio ejemplo de D-4 del documento (“misma receta en `recipes/` y `articles/`”) tampoco lo detectaría su filtro F4, porque compara `data.type !== type` y una receta es `recipe` mientras un artículo es `document`.

**Faltan dos tipos:**

- **D-6: mismo registro en varios almacenes** (glosario en JSON + nodo + índice + inline + Markdown).
- **D-7: dataset inline vs archivo independiente** (`mitos`, `pilares`, `numeros_clave`, `glosario`).

---

## 12. Impacto

| Área | Impacto medido |
|---|---|
| Glosario | 7.660 entradas para 1.383 conceptos (5,5×); 539 KB de Markdown duplicado |
| Comunidad | 5.868 filas para 2.468 títulos (2,4×); 466 filas extra; 81 divergencias |
| Grafo | 129 filas duplicadas; 1.193 aristas repetidas; 263 auto-aristas; 18.232 sin `strength` |
| Cliente | 1.591 de 4.446 nodos (35,8%); 0 Q&A; glosario sin enriquecimiento |
| RAG | 361 chunks duplicados exactos; 1.566 títulos extra; riesgo de doble indexación |
| Mantenimiento | Cada edición del glosario exige tocar 5 lugares; el grafo se regenera y pierde ediciones manuales |

**Línea base RAG (de logs existentes, no reejecutada):**

- Español, 40 consultas: denso **MRR 0,831**; híbrido RRF **0,825**.
- Inglés, 24 consultas: mejor variante (peso adaptativo) **MRR 0,696**.

Cualquier consolidación debe volver a medir con estas referencias antes de reindexar.

---

## 13. Decisiones que requieren criterio editorial

No todo se puede deduplicar automáticamente:

1. **Glosario, 6 grupos con `technical_definition` distinta.** Hay que elegir la definición ganadora o fusionarlas.
2. **Comunidad, 81 grupos con respuestas distintas.** Hay que decidir si se conserva la más completa, se fusionan o se mantienen como variantes.
3. **Glosario Markdown, 50 definiciones distintas** de las 1.562 (concentradas en `glosario-cientifico.md`). Hay que decidir si el Markdown es una exportación generada o una fuente editorial.
4. **`glosario-completo.json` vs `glosario-enriquecido-completo.json`.** Las definiciones son idénticas; el enriquecido añade campos. Se puede declarar el enriquecido como canónico y el legacy como exportación, pero hay consumidores que aún leen el legacy.

---

## 14. Orden recomendado

| Prioridad | Acción | Riesgo | Esfuerzo |
|---|---|---|---|
| **P0** | Declarar fuentes canónicas: `glosario-enriquecido-completo.json`, `comunidad-qa.json`, `index.json` + frontmatter, datasets independientes. Documentar qué es derivado. | Bajo | 1 día |
| **P0** | Diseñar la migración de consumidores de las copias inline (`index-data.ts`, `chunker.ts`) antes de tocar `index.json`. | Bajo | 1-2 días |
| **P1** | Deduplicar glosario: 129 filas extra, 116 grupos; revisar los 6 grupos divergentes. | Medio (editorial) | 3-5 días |
| **P1** | Deduplicar comunidad: 90 grupos idénticos automáticos; 81 grupos con revisión manual. | Medio (editorial) | 1 semana |
| **P1** | Reconciliar los 6 `.md` de glosario con el JSON canónico o retirarlos del corpus. | Bajo | 2-3 días |
| **P2** | Regenerar `knowledge-nodes.json` desde las fuentes canónicas; eliminar filas duplicadas y auto-aristas. | Medio | 2-3 días |
| **P2** | Añadir `contentHash`, `updated_at` y `version` a `index.json`; asignar `id` a los 6 glosarios y a los 13 `.md` que no lo tienen. | Bajo | 2 días |
| **P3** | Reindexar el RAG solo después de consolidar; medir MRR ES/EN como puerta de regresión. | Alto | 3-5 días |

**No haría todavía:** taxonomía nueva, relaciones tipadas por inferencia, media ni facetas. Primero hay que reducir el corpus a una fuente por concepto; después se añade estructura.

---

## 15. Limitaciones

- ChromaDB no está disponible en este equipo; el RAG corre en fallback JSON. Los conteos de chunks salen de `rag_data/vectors.json`, que puede estar desactualizado respecto al corpus actual.
- Las cifras de MRR provienen de `rag_data/eval-multilingual-e5-small.log` y `rag_data/eval-en.txt`; no se reejecutaron. Los `eval-report-*.json` de 100 consultas usan el golden legacy y no son comparables con el benchmark de 40/24 consultas.
- La comparación de definiciones usa normalización de texto (tildes, mayúsculas, espacios). No detecta paráfrasis semánticas; para eso haría falta embeddings, que no se ejecutaron.
- El inventario JSON incluye las listas completas de grupos duplicados para revisión, pero no incluye los 5.492 chunks completos.

---

## 16. Reproducibilidad

Los scripts de auditoría usados son de solo lectura y viven en el directorio temporal de la sesión. El inventario se puede reconstruir desde:

- `library/metadata/*.json`
- `library/content/**/*.md`
- `rag_data/vectors.json`

El resultado consolidado está en [`02-duplication-inventory.json`](./02-duplication-inventory.json): 10 almacenes, 6 dominios, 116 grupos de glosario, 171 grupos de comunidad, 116 grupos de nodos duplicados y 158 grupos de chunks duplicados.
