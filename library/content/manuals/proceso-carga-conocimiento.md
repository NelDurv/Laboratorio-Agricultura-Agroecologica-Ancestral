---
id: "proceso-carga-conocimiento"
type: "document"
title: "Proceso de carga de conocimiento nuevo"
category: "Manuales"
tags:
  - "gestion-del-conocimiento"
  - "carga-de-datos"
  - "rag"
  - "procedimiento"
  - "terra"
downloads: "0"
related_courses: []
sources:
  - "Documentación interna de Agricultura Agroecológica Ancestral"
source: "library/content/manuals"
created_at: "2026-12-02"
author: "Equipo Editorial"
difficulty: "Intermedio"
description: "Procedimiento paso a paso para incorporar información nueva y asegurar que Terra y la biblioteca la encuentren y la entreguen al usuario."
updated_at: "2026-12-08"
version: 3
---

# Proceso de carga de conocimiento nuevo

Este manual explica cómo incorporar información nueva al proyecto para que no se
quede en un archivo olvidado. El objetivo es que Terra, el asistente, pueda
encontrarla y entregarla al usuario cuando haga una consulta, y que la biblioteca
la muestre con el mismo contenido.

## La regla de oro

Cada dato tiene un solo dueño. Todo lo demás son copias derivadas que se
regeneran con un comando. Nunca se edita un derivado a mano.

## 1. Qué ve Terra cuando alguien pregunta

Las preguntas factuales del chat principal pasan por `POST /api/knowledge/ask`.
El servicio hace una sola recuperación en ChromaDB o en el respaldo local
`rag_data/vectors.json`. Antes de generar, filtra los resultados con una política
de evidencia: exige un score interno mínimo y una coincidencia relevante en el
título o varias coincidencias en el contenido. Este score ordena resultados; no
es una probabilidad de que la respuesta sea correcta.

Si no hay evidencia relacionada, Terra se abstiene o pide el contexto que falta.
Cuando sí la hay, Gemini o el modo local usan los mismos fragmentos filtrados
para responder y mostrar citas. La preferencia de perfil cambia la forma de
explicar, no las fuentes ni el criterio de evidencia.

La consecuencia práctica es simple: si el dato no está en el catálogo o en los
vectores, Terra no lo ve, aunque el archivo exista en el disco. Una valoración
del chat queda pendiente de revisión; no agrega ni indexa conocimiento por sí
sola.

## 2. Dónde vive cada dato

- Un término o definición vive en el glosario enriquecido.
- Una pregunta de agricultor vive en las preguntas y respuestas de comunidad.
- Un artículo, manual, ficha o curso vive como documento Markdown y se registra
  en el catálogo.
- Las recetas estructuradas viven en el dataset `home-recetas`; una receta
  editorial independiente puede vivir como Markdown `type: recipe`.
- Un mito, un pilar o una cifra vive en su archivo de datos.
- Una respuesta que el equipo haya validado editorialmente puede incorporarse
  al almacén canónico apropiado; una valoración del chat no se convierte
  automáticamente en aprendizaje.

## Preparar un borrador sin publicarlo

Para organizar una fuente antes de incorporarla, usa el preparador local:

```powershell
npm run knowledge:prepare -- --input=fuente.txt --title="Título" --type=document --source="URL o referencia"
npm run knowledge:prepare -- --input=entrevista.vtt --title="Entrevista" --type=audio --source="URL o referencia"
```

Acepta archivos `.md`, `.txt`, `.vtt` y `.srt` de hasta 1 MB. Las
transcripciones conservan los intervalos de tiempo y se convierten a Markdown;
usa `--type=audio` o `--type=video` para que, una vez aprobadas e incorporadas,
Terra las indexe en el catálogo, la búsqueda local y el RAG. No acepta archivos
binarios `.mp3`/`.mp4` ni hace transcripción automática. También permite `--author`,
`--id` y `--output`; por defecto crea `knowledge-drafts/{id}.md`. Conserva el
original, valida los metadatos y comprueba que la sección de contenido fuente no
esté vacía. No extrae PDF/DOCX, no escribe dentro de `library/` ni modifica
catálogo, grafo o vectores. El borrador debe revisarse por tipo de fuente,
procedencia y contexto disponibles, consentimiento y preferencias de
atribución cuando corresponda,
duplicados, datos y recomendaciones antes de publicarse. La falta de estudios
científicos o de un autor individual verificable no impide conservar y compartir
sabiduría tradicional; debe identificarse como conocimiento oral, ancestral o
comunitario, sin presentarlo como validación científica. El contenido
confidencial o sujeto a restricciones culturales requiere autorización antes
de publicarse.

## 3. Las once etapas

### Etapa 1. Clasificar la información

Antes de escribir nada, decide qué tipo de conocimiento es. De eso depende el
archivo que se edita y los pasos que siguen. Si dudas, pregúntate qué pregunta
del usuario debería responder ese dato.

### Etapa 2. Reunir y validar la fuente

Identifica el tipo de fuente y registra lo que se conozca sobre su origen,
fecha, contexto y atribución. Para fuentes documentales, registra autor,
referencia y licencia o permiso cuando estén disponibles. Para saberes
ancestrales u orales, no exijas un estudio científico ni un autor individual:
registra la tradición, comunidad o territorio de origen si es seguro y
autorizado, quién la comparte solo si acepta ser identificado, y las
condiciones o variantes relevantes. No inventes datos de procedencia; si
faltan, indícalo expresamente.

Distingue el conocimiento tradicional o la experiencia local de una afirmación
validada científicamente. La revisión científica no es requisito para
documentar la tradición, pero no se deben atribuirle pruebas que no tiene.
Revisa aparte seguridad, dosis y afirmaciones de eficacia antes de presentarlas
como recomendaciones verificadas. Respeta el consentimiento, la atribución
preferida y las restricciones de uso; no publiques testimonios compartidos en
confianza ni conocimientos culturalmente restringidos sin autorización
adecuada.

Comprueba que no exista ya buscando el título en el catálogo, en el glosario y
en el grafo. Elimina datos personales: en las preguntas de comunidad solo se
cifran el nombre, el contacto y el teléfono; el texto editorial nunca lleva
nombres, correos ni teléfonos. El idioma es español, con tono claro, práctico y
cálido, sin promesas médicas.

### Etapa 3. Normalizar el contenido

Usa siempre las mismas convenciones:

- El identificador va en kebab-case, sin acentos ni espacios, por ejemplo
  `ficha-riego-goteo`.
- El título tiene entre 40 y 90 caracteres y no termina en punto.
- La descripción tiene entre 120 y 200 caracteres y es una sola frase.
- Las etiquetas son tres a seis, en minúsculas y separadas por guion.
- La categoría debe existir ya en el catálogo.
- La dificultad es Principiante, Intermedio, Medio o Avanzado según el tipo.
- El cuerpo del documento usa un encabezado de nivel dos por sección, párrafos
  de tres a seis líneas y nada de HTML.
- Los enlaces internos son relativos y nunca quedan muertos.

### Etapa 4. Escribir en el almacén canónico

#### Glosario

Se edita únicamente el archivo del glosario enriquecido. Cada entrada lleva
identificador, título, definición canónica, definición sencilla, definición
técnica, conceptos clave con su identificador, dificultad y ruta de aprendizaje.

Después se regeneran los derivados con los comandos del proyecto: el export
ligero y los seis documentos Markdown del glosario. El comando de comprobación
debe reportar cero cambios.

#### Comunidad

Se añade la pregunta y la respuesta al archivo de comunidad con identificador,
título, categoría, etiquetas y contenido. La respuesta se escribe en primera
persona y con pasos concretos.

No se añade una fila si el título normalizado ya existe. Si la respuesta es la
misma, es un duplicado exacto y el comando de depuración lo colapsa; si aporta
matices, se guarda como variante de la pregunta canónica. Después de una carga
masiva se ejecuta el comando de deduplicación en seco y, si el informe cuadra,
se aplica. Conserva una fila canónica, enlaza las respuestas distintas y migra el
grafo en el mismo paso: retira los nodos repetidos, une sus etiquetas y
relaciones en el canónico y reasigna las relaciones entrantes. Es idempotente.

#### Documentos, manuales, fichas y cursos

Se crea un archivo Markdown en la carpeta que corresponda y se le pone
frontmatter con identificador, tipo, título, categoría, etiquetas, fuente, fecha,
autor, dificultad y descripción. El tipo debe ser uno de los ocho valores
permitidos por el catálogo. Las etiquetas visibles como Artículo, Guía o
Protocolo se derivan de la categoría, no del tipo.

#### Recetas, mitos, pilares y cifras

Las recetas estructuradas viven en el array del frontmatter de
`library/content/recipes/home-recetas.md`; no se edita el catálogo a mano y se
regenera con `npm run catalog:sync`. Una receta lleva identificador, título,
descripción, ingredientes, pasos, tiempo y categoría.

También se puede crear una receta editorial como archivo Markdown con
`type: recipe`, ID único frente a `home-recetas`, título y al menos 80
caracteres de cuerpo útil. El catálogo deriva `fullText` y tanto el RAG como la
búsqueda local pueden recuperar su texto. Si el ID ya pertenece al dataset, la
indexación falla de forma explícita; se debe actualizar la receta canónica o
usar un ID distinto.

Un mito lleva título, mito, realidad, evidencia y acción. Un pilar lleva título,
subtítulo, descripción y temas.

#### Respuestas aprendidas

Solo se añaden después de una revisión humana. El endpoint de aprendizaje las
guarda, pero no reindexa: el cambio se ve después de la etapa 7.

### Etapa 5. Registrar en el catálogo

El catálogo de metadatos ya no se edita a mano: se regenera desde el frontmatter
de los documentos con `npm run catalog:sync`. El documento es la fuente; el
catálogo copia identificador, tipo, título, categoría, etiquetas, fuente, ruta,
autor, dificultad y descripción. Además calcula tres datos que permiten saber si
algo cambió: el hash del contenido, la fecha de actualización y la versión.

El campo de texto completo también es una copia derivada del Markdown: no se
escribe a mano. Se regenera en el mismo paso, quita el frontmatter y el formato y
se rellena para documentos, manuales y recetas con al menos 80 caracteres de
cuerpo real; las portadas se omiten a propósito.

Reglas del catálogo: el identificador no se repite, la ruta debe existir en el
disco y terminar en Markdown o JSON, el tipo debe estar en la lista permitida y
debe coincidir con el del frontmatter. Las vistas de portada usan su tipo real y
se marcan como vistas de inicio; solo los conjuntos de datos puros usan el tipo
de portada. Los conjuntos de datos no se duplican dentro del catálogo: viven en
sus archivos canónicos.

### Etapa 6. Enlazar en el grafo de conocimiento

El grafo es un array de nodos. Cada nodo lleva identificador, tipo, título,
resumen, contenido, etiquetas, dificultad, categoría y relaciones. Los tipos que
el RAG reconoce son glosario y comunidad; para documentos se usa el catálogo.

No se debe regenerar el grafo con el script de unificación para añadir un nodo,
porque reconstruye el archivo desde el glosario y la comunidad y pierde las
relaciones curadas. Se añade el nodo al array existente y se valida la integridad.

### Etapa 7. Reindexar para el RAG

Con ChromaDB en marcha se usa el comando de reindexado de Chroma. Sin Chroma se
usa el reindexado normal, que reconstruye el archivo de vectores de respaldo.

El reindexado vacía y reconstruye la colección completa: no es incremental. Los
textos se embeben con el modelo local de 768 dimensiones. Si se cambia de modelo,
hay que cambiar también las variables de entorno y reindexar todo. La carpeta de
datos del RAG está fuera de git, así que conviene copiar el archivo de vectores
antes de reindexar. No se debe usar el indexador de biblioteca, porque duplica el
glosario y la biblioteca; además ahora está bloqueado y solo se activa con una
variable de entorno explícita.

Para cambios pequeños conviene `rag:reconcile` en lugar del reindexado completo:
compara los fragmentos que genera el chunker con los vectores guardados, retira
los que ya no existen, embebe solo los nuevos o cambiados y refresca los
metadatos que cambiaron sin volver a embeber nada. Se puede interrumpir y
continuar después. Los metadatos de cada fragmento se construyen en un solo
archivo del código, de modo que el índice y el chunker no se pueden desviar uno
del otro: solo llevan campos con fuente real, como la fecha de actualización y
el autor; no se inventan campos de licencia ni de tipo de medio mientras no haya
una fuente que los declare.

### Etapa 8. Regenerar los derivados

El grafo público se regenera con su comando. Si se tocaron los nodos, primero se
limpian las relaciones inválidas, después se deduplica la comunidad y al final se
recalculan las comunidades; ese orden importa porque una arista duplicada pesa
doble en el cálculo. El sitemap se regenera al compilar para producción; no se
ejecuta suelto salvo que se quieran publicar direcciones nuevas.

### Etapa 9. Verificar

Las puertas automáticas son la comprobación de tipos, los tests de datos, la
comprobación de que el catálogo está al día con el frontmatter, la integridad del
grafo y la evaluación del RAG cuando se tocaron los vectores. La limpieza de
relaciones, la deduplicación de comunidad y el recálculo de comunidades se
comprueban primero en seco: deben reportar cero cambios en una segunda pasada. El
verificador del índice compara los fragmentos que genera el chunker con los
vectores guardados, incluidos sus metadatos; si hay faltantes, obsoletos, textos
cambiados o metadatos desfasados, el índice está desfasado aunque el contador
parezca sano. En ese caso se reconcilia primero, que es rápido, y solo se
reindexa completo si cambió el modelo o el texto de muchos fragmentos.

La comprobación manual se hace contra la API: que el ítem aparezca en el
catálogo, que la búsqueda por palabra lo encuentre, que la búsqueda unificada del
encabezado lo devuelva, que la búsqueda semántica lo recupere, que el estado del
almacén de vectores sea correcto y que la respuesta completa de Terra lo cite
como fuente.

El criterio de aceptación es que el término nuevo aparezca en al menos una de
las dos búsquedas, la de palabra y la semántica, y que la respuesta de Terra lo
use.

### Etapa 10. Publicar y observar

Se hace el commit con un mensaje que indique el tipo y el título. Si hay Chroma
en producción, se reindexa allí después de desplegar. Durante los quince minutos
siguientes se revisan el estado del RAG, la latencia y el contador de respaldo.
Si el término no aparece, se revisa en este orden: catálogo, nodo, reindexado y
umbral.

### Etapa 11. Revertir

Cada almacén se puede restaurar desde git. Los vectores no se revierten solos:
después de revertir hay que reindexar otra vez o restaurar la copia del archivo
de vectores.

## 4. Formatos de referencia rápida

### Frontmatter mínimo de un documento

Lleva identificador estable, tipo permitido, título visible, categoría
existente, etiquetas, fuente, fecha de creación, fecha de actualización, versión,
autor, dificultad y descripción.

### Cuándo usar el texto completo

Si solo se quiere que Terra encuentre el documento por título o descripción, no
hace falta. Si se quiere que responda con detalles, pasos o cifras del cuerpo,
el texto completo es obligatorio y debe ir en texto plano, sin Markdown.

### Tamaño y fragmentación

El chunker usa un máximo de 750 caracteres y separa primero los documentos
Markdown por encabezado. Cada fragmento conserva ruta, sección y ordinal; solo
se muestra página cuando la fuente la declara con un marcador como
`<!-- page: 14 -->`. Sin ese dato, Terra no inventa una página. Las citas de la
respuesta muestran la ubicación disponible. Un documento de diez mil caracteres
genera varios vectores, y eso es normal. No conviene repetir el mismo texto en la
descripción y en el texto completo, porque el indexador concatena ambos.

### Relaciones curadas entre recursos

Para enlazar materiales complementarios, agrega al frontmatter de un recurso
indexable de Biblioteca los IDs exactos de otros recursos del catálogo:

```yaml
related_resources:
  - manual-compostaje
  - glosario-materia-organica
```

Los IDs deben corresponder a nodos del grafo (Biblioteca o cursos).
`npm run catalog:check` rechaza IDs inexistentes o no indexables,
autorreferencias, duplicados y el uso de este campo en tipos que no generan
nodos de Biblioteca. La búsqueda local muestra estos vínculos como contenido
relacionado; no se generan automáticamente por similitud temática.

## 5. Errores frecuentes

- El ítem aparece en la interfaz pero Terra no lo cita: falta el nodo o no se
  reindexó.
- Terra solo usa el título del documento: falta el texto completo en el
  catálogo.
- Los tests de datos fallan por el conteo de términos: se editó el glosario sin
  regenerar los documentos derivados.
- La integridad del grafo reporta huérfanos: hay un nodo sin relaciones o una
  relación rota.
- La búsqueda no encuentra un sinónimo: el corpus no contiene ese término; hay
  que añadirlo a las etiquetas o al glosario.
- El reindexado tarda mucho: se ejecutó sin Chroma y volvió a embeber todo el
  corpus.

## 6. Checklist de una carga

1. Tipo de conocimiento identificado.
2. Fuente, autor, licencia y duplicados comprobados.
3. Identificador, título, descripción, etiquetas y categoría normalizados.
4. Dato escrito en el almacén canónico.
5. Ítem registrado en el catálogo, si aplica.
6. Nodo y relaciones añadidos, si aplica.
7. RAG reindexado.
8. Grafo público regenerado, si aplica.
9. Comprobación de tipos, tests de datos y endpoints verificados.
10. Commit y observación.
11. Plan de reversión anotado.

## 7. Referencia técnica

La versión completa, con rutas de archivo, ejemplos JSON y comandos exactos,
está en la documentación de arquitectura del proyecto, en el documento del
proceso de carga de conocimiento. Este manual es la versión publicada para
consulta y para que Terra pueda explicar el procedimiento al usuario.
