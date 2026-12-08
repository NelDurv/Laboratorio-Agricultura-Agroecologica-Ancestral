# Proceso de carga de conocimiento nuevo

**Versión:** 1.1 · **Fecha:** 2026-12-05
**Objetivo:** que cualquier información nueva llegue a Terra (el asistente) y a la
UI de forma íntegra, trazable y reversible.

> Regla de oro: **cada dato tiene un solo dueño**. Todo lo demás son artefactos
> derivados que se regeneran con un comando. Nunca se edita un derivado a mano.

---

## 1. Qué ve Terra cuando alguien pregunta

```
POST /api/knowledge/ask  (o el chat del asistente)
  └─ AssistantOrchestrator.processQuery
       ├─ searchChunks (una sola recuperación)
       │    └─ ChromaDB o rag_data/vectors.json (fallback)
       └─ política de evidencia y generación
            ├─ abstención/aclaración si no hay anclaje suficiente
            └─ Gemini o extractos locales usando los mismos fragmentos filtrados
```

Consecuencia práctica: **si el dato no está en el índice o en los vectores, Terra
no lo ve**, aunque el archivo exista en disco.

El feedback del chat es una señal pendiente de revisión; no agrega respuestas a
`auto-learned.json` ni cambia el índice. Solo una incorporación editorial
validada puede convertirse en conocimiento publicado e indexado.

La respuesta contiene estado, perfil aplicado, citas y número de fragmentos. La
política usa un umbral de puntuación interno junto con coincidencias en el título
o varias coincidencias léxicas en el contenido; no interpreta el score como
probabilidad. Los mismos resultados aceptados alimentan generación, fallback y
citas. El benchmark reproducible de respuestas se ejecuta con
`npm run test:rag-answers`; sus fixtures comprueban casos conocidos y no
representan una calibración estadística universal.

### 1.1 Fuentes que alimentan el RAG (`server/rag/chunker.ts`)

| Fuente | Archivo | Qué entra al vector |
|---|---|---|
| Cursos base | `index.json` (`type: course`) | título + descripción |
| Cursos avanzados | `index.json` (`type: course-advanced`) | título + objetivo |
| Biblioteca | `index.json` (`type: document` o `manual` con `fullText`) | texto por sección + ruta de origen |
| Recetas estructuradas | frontmatter de `home-recetas.md` → catálogo | título, ingredientes, pasos |
| Recetas Markdown | catálogo (`type: recipe`, cuerpo ≥80 caracteres) | texto seccionado + ruta en RAG y búsqueda local |
| Audio y video | `.vtt` o `.srt` → borrador Markdown aprobado (`type: audio` o `video`) | texto y marcas de tiempo en catálogo, RAG y búsqueda local |
| Mitos | `library/metadata/mitos.json` | mito, realidad, evidencia, acción |
| Pilares | `library/metadata/pilares.json` | título, subtítulo, temas |
| Glosario y comunidad | `library/metadata/knowledge-nodes.json` | `content` + `summary` + tags |
| Aprendido | `rag_data/auto-learned.json` | pregunta + respuesta |
| Portada | `index.json` (`id: inicio`) | hero |

Los textos largos se parten en fragmentos de hasta 750 caracteres con sufijo
`__pN`; el índice actual contiene **4.346 fragmentos**. En documentos Markdown
cada fragmento conserva la sección y la ruta de origen; las páginas solo se
registran si el archivo incluye un marcador explícito como `<!-- page: 14 -->`.

> ℹ️ `fullText` es una **copia derivada** del cuerpo del `.md`. Se regenera con
> `npm run catalog:sync`; nunca se escribe a mano. El chunker indexa documentos,
> manuales, recetas y transcripciones aprobadas de audio/video con `fullText`;
> las portadas se omiten porque sus datos viven en datasets. Una receta Markdown
> con ID presente en `home-recetas` detiene la indexación con un error explícito
> para evitar duplicados. Para conservar páginas originales, añade
> `<!-- page: N -->` en la posición correspondiente; si no hay paginación
> conocida, Terra conserva sección y ruta sin inventar un número de página.

---

## 2. Mapa de almacenes

| Almacén | Ruta | Dueño de | Consumidores |
|---|---|---|---|
| Catálogo | `library/metadata/index.json` | metadatos y rutas | API `/list`, MarkdownProvider, chunker, grafo |
| Documentos | `library/content/{articles,courses,manuals,recipes,research}/` | texto completo | MarkdownProvider, UI |
| Glosario canónico | `library/metadata/glosario-enriquecido-completo.json` | definiciones | export, nodos, UI |
| Export ligero | `library/metadata/glosario-completo.json` | `{termino, definicion}` | UI y `/api/knowledge/list` |
| Glosarios `.md` | `library/content/glossary/*.md` | vista de documento | catálogo y UI |
| Comunidad | `library/metadata/comunidad-qa.json` | Q&A de agricultores | nodos y API |
| Nodos + relaciones | `library/metadata/knowledge-nodes.json` | grafo semántico | RAG, `graph:integrity`, comunidades |
| Vectores | `rag_data/vectors.json` o Chroma | recuperación semántica | RAGProvider |
| Aprendido | `rag_data/auto-learned.json` | Q&A validada | RAG |
| Datasets de portada | `library/metadata/{mitos,pilares,numeros-clave}.json` | contenido curado | UI y chunker |

---

## 3. Etapas del proceso

### Etapa previa — Preparar un borrador local (opcional)

Para organizar una fuente antes de publicarla se puede usar el preparador local:

```powershell
npm run knowledge:prepare -- --input=fuente.txt --title="Título" --type=document --source="URL o referencia"
npm run knowledge:prepare -- --input=entrevista.vtt --title="Entrevista" --type=audio --source="URL o referencia"
```

Acepta archivos `.md`, `.txt`, `.vtt` y `.srt` de hasta 1 MB. Las
transcripciones WebVTT/SubRip se convierten a Markdown con sus intervalos de
tiempo; indica `--type=audio` o `--type=video` para clasificarlas. No acepta
archivos binarios como `.mp3` o `.mp4` ni genera transcripciones automáticas.
También permite `--author`,
`--id` y `--output`; por defecto deriva el ID del título y crea
`knowledge-drafts/{id}.md`. El preparador conserva el original, genera un
borrador con una sección de contenido fuente y checklist editorial y valida el
tipo, el ID, la procedencia y que exista contenido real. Compara IDs con el
catálogo publicado.

El borrador queda fuera de `library/`. La herramienta no modifica el catálogo,
el grafo, los vectores ni la fuente original; tampoco extrae PDF/DOCX ni publica
automáticamente. Una persona debe identificar el tipo de fuente, registrar la
procedencia y el contexto disponibles, revisar consentimiento y preferencias de
atribución cuando corresponda, además de comprobar datos, unidades, duplicados
y adecuación editorial. La falta de estudios científicos o de un autor
individual verificable no impide conservar y compartir sabiduría tradicional;
se debe identificar como conocimiento oral, ancestral o comunitario, sin
presentarlo como validación científica. El contenido confidencial o sujeto a
restricciones culturales requiere autorización antes de publicarse.

### Etapa 0 — Clasificar la información

Antes de escribir nada, decide **qué tipo de conocimiento es**. La respuesta
determina el almacén canónico y los pasos siguientes.

| Si la información es… | Almacén canónico | Etapas a ejecutar |
|---|---|---|
| Un término o definición | `glosario-enriquecido-completo.json` | 1, 2, 3A, 5, 6, 8, 9 |
| Una pregunta/respuesta de agricultor | `comunidad-qa.json` | 1, 2, 3B, 5, 6, 8, 9 |
| Un artículo, manual o ficha | `.md` + `index.json` | 1, 2, 3C, 4, 5, 6, 7, 8, 9 |
| Un curso o módulo | `.md` + `index.json` | 1, 2, 3C, 4, 6, 7, 8, 9 |
| Una receta, mito, pilar o cifra | dataset correspondiente | 1, 2, 3D, 4, 6, 8, 9 |
| Una respuesta validada del chat | `rag_data/auto-learned.json` | 1, 2, 3E, 6, 8, 9 |

### Etapa 1 — Reunir y validar la fuente

1. Identifica el tipo de fuente y registra lo que se conozca sobre su origen,
   fecha, contexto y atribución. Para fuentes documentales, registra autor,
   referencia y licencia o permiso cuando estén disponibles. Para saberes
   ancestrales u orales, no exijas un estudio científico ni un autor individual:
   registra la tradición, comunidad o territorio de origen si es seguro y
   autorizado, quién la comparte solo si acepta ser identificado, y las
   condiciones o variantes relevantes. No inventes datos de procedencia; si
   faltan, indícalo expresamente.
2. Distingue el conocimiento tradicional o la experiencia local de una
   afirmación validada científicamente. La revisión científica no es requisito
   para documentar la tradición, pero no se deben atribuirle pruebas que no
   tiene. Revisa aparte seguridad, dosis y afirmaciones de eficacia antes de
   presentarlas como recomendaciones verificadas.
3. Respeta el consentimiento, la atribución preferida y las restricciones de
   uso. No publiques testimonios compartidos en confianza ni conocimientos
   culturalmente restringidos sin autorización adecuada.
4. Comprueba que no existe ya: busca el título en `index.json`, en el glosario y
   en `knowledge-nodes.json`.
5. Descarta datos personales (PII). En las preguntas de comunidad, `name`,
   `contact` y `phone` se cifran con `encryptPII` (`server/utils/crypto.ts`);
   el contenido editorial nunca lleva nombres, teléfonos ni correos.
6. Idioma: español. Tono: claro, práctico y cálido, sin promesas médicas.

### Etapa 2 — Normalizar el contenido

Convenciones obligatorias:

| Campo | Regla |
|---|---|
| `id` | kebab-case ASCII, estable, sin acentos ni espacios (`ficha-riego-goteo`) |
| `title` | 40–90 caracteres, sin punto final |
| `description` | 120–200 caracteres, una sola frase |
| `tags` | 3–6 etiquetas en minúsculas, separadas por guion |
| `category` | una de las categorías existentes del catálogo |
| `difficulty` | `Principiante`, `Intermedio`, `Medio` o `Avanzado` según el tipo |
| Cuerpo `.md` | H2 por sección, párrafos de 3–6 líneas, sin HTML |
| Enlaces | rutas internas relativas; nunca enlaces muertos |

### Etapa 3 — Escribir en el almacén canónico

#### 3A. Glosario

Edita **solo** `library/metadata/glosario-enriquecido-completo.json`. Estructura
de una entrada:

```json
{
  "id": "glosario:compostaje-termofilo",
  "title": "Compostaje Termófilo",
  "definition": "Definición canónica completa (la más extensa).",
  "simple_definition": "Explicación en palabras sencillas, 1–3 frases.",
  "technical_definition": "Detalle técnico con procesos, rangos y mecanismos.",
  "key_concepts": [
    { "term": "Microorganismos termófilos", "id": "microorganismos-termofilos" },
    { "term": "Relación C/N", "id": "relacion-c-n" }
  ],
  "difficulty": "intermedio",
  "route": {
    "number": 3,
    "name": "Suelo Vivo",
    "module": 2,
    "moduleName": "Biología del Suelo"
  }
}
```

Después, regenera los derivados:

```powershell
npm run glossary:export      # glosario-completo.json
npm run glossary:md          # los 6 .md del glosario
npm run glossary:md:check    # debe reportar 0 cambios
```

#### 3B. Comunidad

Añade a `library/metadata/comunidad-qa.json`:

```json
{
  "id": "comunidad:qa-2935",
  "title": "¿Cómo recupero un suelo compactado por maquinaria?",
  "category": "Suelos",
  "tags": ["compactación", "descompactación", "raíces"],
  "content": "Respuesta completa, en primera persona y con pasos concretos."
}
```

**No añadas una fila si el título normalizado ya existe.** Si la respuesta es
la misma, es un duplicado exacto y se colapsa; si aporta matices, añádela como
`variants` de la canónica. Después de una carga masiva ejecuta:

```powershell
npm run community:dedupe -- --dry-run  # informa sin escribir
npm run community:dedupe               # colapsa duplicados y enlaza variantes
```

El comando conserva la primera fila como canónica, colapsa los duplicados
exactos, enlaza las respuestas distintas en `variants` y migra
`knowledge-nodes.json` en el mismo paso: retira los nodos repetidos, une sus
etiquetas y relaciones en el canónico y compone el `content` indexable con las
variantes. Es idempotente: una segunda pasada debe reportar **0 filas a
retirar**. El informe editorial se regenera en
`docs/knowledge-architecture/comunidad-divergencias.md`.

#### 3C. Documento, manual, ficha o curso

Crea el `.md` en la carpeta que corresponda (`articles`, `manuals`, `courses`,
`recipes`, `research`) con este frontmatter:

```markdown
---
id: "ficha-control-de-plagas-con-trichoderma"
type: "document"
title: "Ficha Técnica: Control de Plagas con Trichoderma"
category: "Fichas Técnicas"
tags:
  - "trichoderma"
  - "control biológico"
  - "hongos benéficos"
downloads: "0"
related_courses:
  - "bokashi-avanzado"
sources:
  - "FAO - Control Biológico de Plagas"
source: "library/content/articles"
created_at: "2026-12-02"
author: "Equipo Editorial"
difficulty: "Medio"
description: "Cómo preparar y aplicar Trichoderma para proteger raíces y reducir hongos del suelo."
---

## Qué es

Texto…

## Cómo se prepara

Texto…
```

En el frontmatter del `.md`, `type` debe ser uno de los ocho valores permitidos:
`course`, `course-advanced`, `document`, `glossary`, `recipe`, `manual`,
`research`, `home-dataset`. El frontmatter del `.md` usa el mismo valor. Las
etiquetas “Artículo”, “Guía” o “Protocolo” de la UI se derivan de `category`,
no de `type`.

#### 3D. Receta, mito, pilar o cifra

- Receta estructurada: el array vive en el frontmatter de
  `library/content/recipes/home-recetas.md`, en el campo `recetas`, como JSON en
  una línea. Edita el **`.md`**, no `index.json`: el catálogo lo proyecta
  `npm run catalog:sync`. Añade la receta con los mismos campos que las demás
  (`id`, `titulo`, `descripcion`, `ingredientes[]`, `pasos[]`, `tiempo`,
  `categoria`). Formato de cada receta: `id`, `titulo`, `descripcion`,
  `ingredientes[]`, `pasos[]`, `tiempo`, `categoria`.
- Receta editorial independiente: crea un archivo Markdown con `type: recipe`,
  un ID que no exista en `home-recetas`, título y al menos 80 caracteres de
  cuerpo útil. `catalog:sync` deriva `fullText`; el texto entra en RAG y en la
  búsqueda local. Si el ID está repetido, actualiza la fuente canónica o asigna
  un ID único.
- Mito: `library/metadata/mitos.json` con `id`, `titulo`, `mito`, `realidad`,
  `evidencia`, `accion`.
- Pilar: `library/metadata/pilares.json` con `id`, `titulo`, `subtitulo`,
  `descripcion`, `temas[]`.
- Cifra: `library/metadata/numeros-clave.json`.

#### 3E. Respuesta aprendida del chat

```json
{
  "id": "learn-2026-12-02-001",
  "question": "¿Cada cuánto se aplica el bokashi?",
  "answer": "Cada 21–30 días en etapa vegetativa…",
  "intent": "learn",
  "timestamp": 1764633600000
}
```

Solo se añade tras revisión humana. El endpoint `POST /api/rag/learn` escribe
aquí, pero **no reindexa**: el cambio se ve tras la etapa 6. Requiere la cabecera
`x-api-key` (`requireApiKey`) y está limitado por `adminWriteLimiter`; lo mismo
aplica a `POST /api/rag/reindex`.

> ⚠️ **Cursos:** los módulos, preguntas y contenido de estudio viven en
> `agricultura-antigua-export.json`, no en `index.json`. El chunker solo ve
> título y descripción del ítem. Si quieres que Terra responda con los módulos,
> añade el array `modules` (o `questions` / `studyContent` en los avanzados) al
> ítem de `index.json`: el chunker ya sabe leerlos. Alternativa: crear nodos de
> conocimiento con el texto de cada módulo.

### Etapa 4 — Registrar en el catálogo (generado)

`library/metadata/index.json` **no se edita a mano** (F5). Se regenera desde el
frontmatter de los `.md` de `library/content`:

```powershell
npm run catalog:sync            # escribe si hay cambios
npm run catalog:sync -- --check # falla si el índice está desfasado
```

El `.md` es la fuente; el catálogo copia sus metadatos y añade los derivados:

| Campo | Origen |
|---|---|
| `id`, `type`, `title`, `category`, `tags`, `description`… | frontmatter del `.md` |
| `path` | ruta relativa del `.md` |
| `fullText` | cuerpo sin Markdown (`document`, `manual` o `recipe`, con ≥80 caracteres) |
| `contentHash` | SHA-256 del cuerpo normalizado; en portadas incluye su payload |
| `updated_at` | frontmatter; si falta, cae a `created_at` |
| `version` | frontmatter (entero) |

Frontmatter mínimo:

```yaml
---
id: "ficha-control-de-plagas-con-trichoderma"
type: "document"
title: "Ficha Técnica: Control de Plagas con Trichoderma"
category: "Fichas Técnicas"
tags:
  - "trichoderma"
  - "control biológico"
source: "library/content/articles"
created_at: "2026-12-02"
updated_at: "2026-12-02"
version: 1
---
```

Reglas del catálogo:

- Todo `.md` de `library/content` debe declarar `id`, `type` y `title`. El
  generador falla si falta alguno, si el `type` no está permitido o si hay `id`
  duplicados.
- `type` del frontmatter y del catálogo son el mismo valor. Valores permitidos:
  `course`, `course-advanced`, `document`, `glossary`, `recipe`, `manual`,
  `research`, `home-dataset`.
- Las vistas de portada usan su `type` real (`recipe`, `glossary`, `document`,
  `research`) más `role: "home-view"`; solo los datasets puros de portada usan
  `home-dataset`.
- `contentHash` cambia cuando cambia el cuerpo; detecta duplicados exactos y dice
  qué reindexar. No se escribe a mano.
- `glosario-completo` no tiene `.md`: se sintetiza desde
  `library/metadata/glosario-completo.json` y su canónico.
- No dupliques datasets inline (`pilares`, `mitos`, `numeros_clave`): el
  generador los descarta del frontmatter y los toma de su archivo canónico.

`npm run library:fulltext` sigue disponible para refrescar solo `fullText` sobre
un índice existente, pero la vía normal es `catalog:sync`.

### Etapa 5 — Enlazar en el grafo de conocimiento

`knowledge-nodes.json` es un **array** de nodos. Para que Terra recupere el dato
semánticamente y aparezca en el grafo, añade un nodo:

```json
{
  "id": "glosario:compostaje-termofilo",
  "type": "glosario",
  "title": "Compostaje Termófilo",
  "summary": "Explicación breve de 1–2 frases para el recuperador.",
  "content": "Definición técnica completa que se vectoriza.",
  "tags": ["compost", "termófilo", "microorganismos", "glosario"],
  "difficulty": "intermedio",
  "category": "Suelo Vivo",
  "relations": [
    { "id": "glosario:compost", "type": "glosario", "title": "Compost" },
    { "id": "glosario:microorganismos-termofilos", "type": "glosario", "title": "Microorganismos Termófilos" }
  ]
}
```

Tipos soportados por el RAG: `glosario` y `comunidad`. Cualquier otro tipo se
etiqueta como `comunidad` en la recuperación; para documentos usa `index.json`.

> ⚠️ **No ejecutes `unify-knowledge-nodes.ts` para añadir un nodo**: regenera el
> archivo desde glosario + comunidad y **pierde las relaciones curadas** (TAZ,
> Lección 19). Añade el nodo al array existente y valida con
> `npm run graph:integrity`.

### Etapa 6 — Indexar para el RAG

```powershell
# Con ChromaDB en marcha (http://localhost:8000)
npm run rag:chroma:reindex

# Sin ChromaDB: reconstruye rag_data/vectors.json (fallback)
npm run rag:reindex

# Alternativa incremental: solo fragmentos nuevos o cambiados
npm run rag:reconcile
```

- El reindexado **vacía y reconstruye** la colección completa; no es incremental.
- `rag:reconcile` compara el chunker con `vectors.json`, retira los obsoletos y
  reembebe solo los faltantes o con texto cambiado. Es la vía recomendada para
  un cambio pequeño y se puede reanudar si se interrumpe. También refresca los
  **metadatos** que cambiaron (p. ej. un `updated_at` nuevo) **sin reembeber**:
  el embedding depende del texto, no de los metadatos.
- Los metadatos de índice se construyen en un solo sitio,
  `server/rag/stored-metadata.ts` (los usan el indexador, el reconciliador y el
  verificador). Si añades un campo al chunker, pasa `rag:reconcile` para que el
  índice lo lleve. Solo campos con fuente real: hoy `updated_at` (catálogo y
  `timestamp` de los Q&A aprendidos) y `author`/`autor`; **no** `license` ni
  `mediaType`, porque ninguna fuente los trae.
- Embebe con `Xenova/bge-base-en-v1.5` (768 dimensiones). Si cambias de modelo,
  cambia también `EMBEDDING_MODEL` y `EMBEDDING_DIM` y reindexa todo.
- `rag_data/` está en `.gitignore` (salvo `golden-dataset.json`): haz copia de
  `vectors.json` antes de reindexar si necesitas volver atrás.
- No uses `npm run rag:library`: indexa los `.md` como documentos y duplica el
  glosario y la biblioteca.
- Si Chroma no está en `http://localhost:8000`, el cliente cae al fallback JSON
  y `/api/rag/status` devuelve la colección `agricultura-antigua-fallback`.
  Es un modo válido, pero más lento y sin persistencia incremental.
- `GET /api/rag/answer` (respuesta redactada por Gemini) necesita
  `GEMINI_API_KEY`; sin ella solo funciona la recuperación de fragmentos.

### Etapa 7 — Regenerar derivados

```powershell
npm run build:graph    # public/knowledge-graph.json desde index.json + datasets
```

El sitemap se regenera en `npm run build` (`postbuild`). No lo ejecutes suelto
salvo que quieras publicar URLs nuevas.

### Etapa 8 — Verificar

**Puertas automáticas:**

```powershell
npm run lint:types      # TypeScript sin errores
npm run test:data       # contratos de catálogo, datasets, glosario y TAZ
npm run catalog:check   # index.json al día con el frontmatter (0 cambios)
npm run graph:integrity # 0 huérfanos y 0 referencias rotas (si tocaste nodos)
npm run graph:clean -- --dry-run       # 0 auto-relaciones y 0 duplicados (id+tipo)
npm run graph:communities -- --dry-run # cobertura de comunidades sin escribir
npm run community:dedupe -- --dry-run  # 0 filas duplicadas en comunidad Q&A
npm run library:fulltext -- --dry-run  # debe reportar 0 actualizados
npm run rag:verify      # chunks del chunker vs rag_data/vectors.json
npm run test:rag        # MRR contra la línea base (si tocaste el RAG)
npm run test:rag-answers # abstención y anclaje de evidencia
```

`test:rag-answers` consulta el pipeline desplegado/fallback para los casos del
fixture y verifica el estado de respuesta esperado; no reemplaza la revisión
humana de exactitud agronómica ni evalúa la calidad lingüística de Gemini.

`graph:clean -- --dry-run` informa cuántas auto-relaciones, pares `(id, tipo)`
duplicados y referencias rotas hay en `knowledge-nodes.json`; sin `--dry-run`
las retira conservando nodos, contenido y el resto de relaciones. Una segunda
pasada debe reportar "nada que cambiar". `graph:communities -- --dry-run` calcula
la partición y la cobertura sin guardar; sin `--dry-run` reasigna `community` y
`communityLabel` a todos los nodos. El orden correcto es limpiar y después
recalcular: una arista duplicada pesa doble en Louvain.

`community:dedupe -- --dry-run` informa cuántas filas de comunidad se colapsarían
y cuántas variantes se enlazarían; sin `--dry-run` aplica el cambio sobre
`comunidad-qa.json` y `knowledge-nodes.json` y regenera el informe editorial.
Una segunda pasada debe reportar **0 filas a retirar**.

`library:fulltext -- --dry-run` confirma que la copia derivada está al día; el
test de catálogo falla si un documento o manual con cuerpo real no tiene
`fullText`. `catalog:check` falla si alguien editó un `.md` (o `index.json`) sin
regenerar el catálogo: la solución siempre es `npm run catalog:sync`. `rag:verify` compara los IDs, los textos y los metadatos que genera `chunkAllContent()` con
`rag_data/vectors.json`. Si reporta faltantes, obsoletos, textos cambiados o
metadatos desfasados, el índice está desfasado aunque `/api/rag/status`
responda con un contador sano. En ese caso, reconcilia
(`npm run rag:reconcile`, rápido y sin reembeber si solo cambió metadata) o
reindexa antes de publicar.

**Comprobación manual en la API:**

```powershell
# El ítem aparece en el catálogo
curl -4 "http://localhost:3001/api/knowledge/list?type=document"

# Búsqueda por palabra (MarkdownProvider)
curl -4 "http://localhost:3001/api/knowledge/search?q=trichoderma&limit=5"

# Búsqueda híbrida del header
curl -4 "http://localhost:3001/api/search/unified?q=trichoderma"

# Recuperación semántica directa
curl -4 "http://localhost:3001/api/rag/search?q=trichoderma&topK=5"

# Estado del vector store
curl -4 "http://localhost:3001/api/rag/status"

# Respuesta completa de Terra
curl -4 -X POST "http://localhost:3001/api/knowledge/ask" `
  -H "Content-Type: application/json" `
  -d '{"query":"¿Cómo uso trichoderma en el suelo?"}'
```

Criterio de aceptación: el término nuevo aparece en al menos una de las dos
búsquedas (palabra y semántica) y la respuesta de Terra lo cita como fuente.

### Etapa 9 — Publicar y observar

1. Commit con mensaje `contenido: <tipo> — <título>`.
2. Si hay Chroma en producción, reindexar allí tras desplegar.
3. Revisar los 15 minutos siguientes: `/api/rag/status`, latencia y
   `rag_chroma_fallback_total` en `/api/metrics`.
4. Si el término no aparece, revisa en este orden: `index.json` → nodo →
   reindexado → umbral 0.3.

### Etapa 10 — Revertir

| Cambio | Cómo volver atrás |
|---|---|
| Glosario | `git checkout HEAD~1 -- library/metadata/glosario-enriquecido-completo.json` y regenerar export y `.md` |
| Catálogo | Revierte los `.md` y ejecuta `npm run catalog:sync` (no lo edites a mano) |
| Nodos | `git checkout HEAD~1 -- library/metadata/knowledge-nodes.json` |
| Vectores | Restaurar la copia de `vectors.json` o volver a reindexar |

Después de revertir, **reindexa otra vez**: los vectores no se revierten solos.

---

## 4. Formatos de referencia rápida

### 4.1 Frontmatter mínimo de un `.md`

```yaml
---
id: "slug-estable"
type: "document"
title: "Título visible"
category: "Categoría existente"
tags:
  - "etiqueta-1"
  - "etiqueta-2"
source: "library/content/articles"
created_at: "YYYY-MM-DD"
updated_at: "YYYY-MM-DD"
version: 1
author: "Autor o equipo"
difficulty: "Medio"
description: "Resumen de 120–200 caracteres."
---
```

### 4.2 Cuándo usar `fullText`

| Quieres que Terra… | `fullText` |
|---|---|
| Solo encuentre el documento por título o descripción | No hace falta |
| Responda con detalles, pasos o cifras del cuerpo | **Obligatorio** (texto plano, sin Markdown) |

No se escribe a mano: `npm run catalog:sync` lo deriva del `.md` (también
`contentHash`, `updated_at` y `version`). Si el cuerpo cambia, vuelve a ejecutarlo
antes de reconciliar los vectores.

### 4.3 Tamaño y fragmentación

- `chunkText` usa un máximo de 750 caracteres y respeta frases; los documentos
  Markdown se separan primero por encabezado y conservan la ubicación.
- Cada fragmento registra `source_path`, sección y ordinal. `page_number` solo
  aparece cuando el Markdown declara el marcador `<!-- page: N -->`.
- Los fragmentos heredan `id__p0`, `id__p1`…; las citas del chat muestran la
  ruta, sección y página disponible.
- Un documento de 10.000 caracteres genera varios vectores: es normal.
- Evita duplicar el mismo texto en `description` y `fullText`; el chunker
  concatena ambos.

### 4.4 Relaciones curadas entre recursos

En el frontmatter de un recurso indexable de Biblioteca, enumera los IDs
existentes que complementan o se relacionan con el documento:

```yaml
related_resources:
  - manual-compostaje
  - glosario-materia-organica
```

Los IDs deben coincidir exactamente con `id` en el catálogo y apuntar a
recursos que tengan un nodo en el grafo (Biblioteca o cursos). `npm run catalog:check`
detecta referencias inexistentes, no indexables, duplicadas o al propio
documento, y rechaza el campo en tipos que no generan nodos de Biblioteca. Tras
sincronizar el catálogo, la búsqueda local añade una relación curada al grafo y
la Biblioteca muestra el contenido relacionado. Estos enlaces son editoriales:
Terra no los infiere por similitud ni modifica vectores RAG.

---

## 5. Matriz rápida: “quiero que Terra responda X”

| Consulta esperada | Dónde debe estar el dato |
|---|---|
| “¿Qué es …?” (concepto) | Glosario canónico → nodo `glosario` → RAG |
| “¿Cómo hago …?” (práctica) | Comunidad Q&A → nodo `comunidad` → RAG |
| “¿Qué dice el manual de …?” | `.md` + `index.json` con `fullText` → RAG |
| “¿Qué curso me enseña …?” | `index.json` (`course`) → RAG |
| “¿Qué receta lleva …?” | Dataset de recetas → RAG |
| “¿Es verdad que …?” | `mitos.json` → RAG |
| Respuesta ya validada por el equipo | `auto-learned.json` → RAG |

---

## 6. Checklist de una carga

```text
[ ] Etapa 0  Tipo de conocimiento identificado
[ ] Etapa 1  Fuente, autor, licencia y duplicados comprobados
[ ] Etapa 2  id, título, descripción, tags y categoría normalizados
[ ] Etapa 3  Dato escrito en el almacén canónico
[ ] Etapa 4  Ítem registrado en index.json (si aplica)
[ ] Etapa 5  Nodo y relaciones añadidos (si aplica)
[ ] Etapa 6  RAG reindexado
[ ] Etapa 7  Grafo público regenerado (si aplica)
[ ] Etapa 8  lint:types + test:data + endpoints verificados
[ ] Etapa 9  Commit y observación
[ ] Etapa 10 Plan de reversión anotado
```

---

## 7. Errores frecuentes

| Síntoma | Causa probable | Solución |
|---|---|---|
| El ítem aparece en la UI pero Terra no lo cita | No está en `knowledge-nodes.json` o no se reindexó | Etapa 5 + 6 |
| Terra solo usa el título del documento | Falta `fullText` en `index.json` | `npm run library:fulltext` y `npm run rag:reconcile` |
| `test:data` falla por `terms_count` | Se editó el glosario sin regenerar los `.md` | `npm run glossary:md` |
| `graph:integrity` reporta huérfanos | Nodo sin relaciones o relación rota | Añadir relaciones y validar ids |
| La búsqueda no encuentra un sinónimo | El corpus no contiene ese término | Añadirlo a `tags` o al glosario |
| El reindexado tarda mucho | Se ejecutó con Chroma caído y re-embebe todo | Es esperado; usar Chroma o importar vectores |

---

## 8. Referencias

- `server/rag/chunker.ts` — fuentes y fragmentación.
- `server/rag/chroma.ts` — fusión denso + BM25 y umbral.
- `scripts/sync-library-fulltext.ts` — refresca solo `fullText` desde los `.md`.
- `scripts/sync-catalog.ts` — genera `index.json` desde frontmatter + datasets.
- `scripts/lib/catalog.ts` — reglas de identidad, hash y tipos del catálogo.
- `scripts/reconcile-rag-vectors.ts` — reconcilia vectores sin reindexar todo.
- `scripts/verify-rag-vectors.ts` — detecta desfase entre chunker y vectores.
- `src/knowledge/engine.ts` — fusión de proveedores.
- `src/assistant/orchestrator.ts` — flujo de respuesta de Terra.
- `src/__tests__/catalog-contract.data.test.ts` — contrato de `index.json`.
- `src/__tests__/datasets-contract.data.test.ts` — contrato de datasets.
- `docs/knowledge-architecture/glosario-migracion-f2.md` — glosario y derivados.

---

## 9. Versión publicada para Terra

Este procedimiento se publica también como manual en
`library/content/manuals/proceso-carga-conocimiento.md`, registrado en
`index.json` con `fullText` y vectorizado. Así Terra puede explicar el proceso
cuando alguien lo pregunte.

Si cambia el procedimiento, actualiza este documento técnico y el manual, ejecuta
`npm run catalog:sync` (regenera `index.json` y `fullText`) y reindexa o
reconcilia el RAG.
