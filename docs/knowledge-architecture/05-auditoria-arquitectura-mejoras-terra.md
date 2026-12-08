# Auditoría y arquitectura de mejoras para TERRA

**Fecha:** 2026-12-08
**Proyecto auditado:** Laboratorio Respaldo Terra
**Rama observada:** `main`
**Commit observado:** `7d1b49a` (`actualiza marca a Laboratorio Respaldo Terra`)
**Estado del árbol antes de guardar este informe:** limpio
**Alcance original:** auditoría de solo lectura y diseño de los puntos 1–5. La sección final registra la implementación posterior; no se modificaron los datasets, el catálogo, el grafo ni los índices RAG durante esa implementación.

## Resumen ejecutivo

Las cinco mejoras son factibles, pero hay una dependencia arquitectónica importante: el chat principal de la interfaz y el endpoint RAG del servidor siguen rutas distintas. Por eso no bastaría con mejorar `server/rag/answer.ts`; la abstención, las fuentes y los perfiles deben llegar también al chat que realmente usa el usuario.

Orden recomendado:

1. Alinear y ampliar la evaluación del RAG.
2. Implementar abstención calibrada sobre esa evaluación.
3. Separar feedback de aprendizaje automático y mostrar fuentes verificables en el chat principal.
4. Crear un preparador local de contenido, sin publicación automática.
5. Añadir perfiles de respuesta, limitados a la forma de explicar.

La arquitectura objetivo debe reutilizar los componentes existentes, mantener una sola fuente canónica y no introducir otro catálogo, índice o sistema RAG.

## 1. Estado de la auditoría

- Se revisó el repositorio Laboratorio en la rama `main`, commit `7d1b49a`; el árbol estaba limpio antes de crear este informe.
- El servidor local quedó detenido por solicitud del usuario: los puertos 3000 y 3001 no estaban escuchando al comprobarlos.
- No se ejecutaron pruebas, benchmark, reindexación ni scripts que escribieran archivos.

### Componentes relevantes verificados

- Evaluación de recuperación: [`eval-rag-mrr.ts`](../../scripts/eval-rag-mrr.ts), [`eval-ragas.ts`](../../scripts/eval-ragas.ts), fixtures de benchmark y el job `rag-eval` de [CI](../../.github/workflows/ci.yml).
- Respuesta RAG: [`answer.ts`](../../server/rag/answer.ts) y [`chroma.ts`](../../server/rag/chroma.ts).
- Chat principal: [`Layout.tsx`](../../src/layouts/Layout.tsx), [`BrainContext.tsx`](../../src/contexts/BrainContext.tsx), [`goalProcessor.ts`](../../src/core/engine/goalProcessor.ts) y [`responseComposer.ts`](../../src/core/engine/responseComposer.ts).
- Fuentes y feedback: [`ConversationPanel.tsx`](../../src/components/ConversationPanel.tsx), [`feedback.ts`](../../src/core/feedback/feedback.ts), [`learnedQA.service.ts`](../../src/services/learnedQA.service.ts) y [rutas RAG](../../server/routes/rag.ts).
- Carga y catálogo: [proceso documentado](./04-proceso-carga-conocimiento.md), [`catalog.ts`](../../scripts/lib/catalog.ts), [`sync-catalog.ts`](../../scripts/sync-catalog.ts) y [`build-graph.ts`](../../scripts/build-graph.ts).
- Perfil y membresía: [`AuthContext.tsx`](../../src/contexts/AuthContext.tsx).

## 2. Hallazgos por mejora

### 1. Benchmark y evaluación

**Estado:** existen herramientas y datos de evaluación, pero están fragmentados.

- [`test:rag`](../../package.json) ejecuta `eval-rag-mrr.ts`, cuyo benchmark predeterminado es el fixture alineado con el corpus actual: 40 consultas en español. También existe un fixture en inglés.
- [`test:ragas`](../../package.json) ejecuta `eval-ragas.ts`, que lee `rag_data/golden-dataset.json`, un dataset de 100 consultas que el propio código identifica como legado y desalineado con los IDs del corpus actual.
- El job `rag-eval` de CI ejecuta `npm run test:ragas`; por lo tanto, CI no está usando el benchmark actual por defecto.
- Aunque el archivo se llama `eval-ragas.ts`, las métricas que calcula son de ranking/recuperación —MRR y Hit@k—, no una evaluación completa de fidelidad de respuestas generadas.
- La última línea base documentada en [`03-plan-mejora.md`](./03-plan-mejora.md) es MRR ES 0.861 y EN 0.667; el gate inglés indicado allí es 0.676. Estas cifras se registran como evidencia existente, no como una ejecución de esta auditoría.

**Brecha:** todavía no hay una evaluación versionada que mida de forma clara la abstención correcta, las falsas abstenciones, la fidelidad de la respuesta y la validez de sus citas.

### 2. Abstención ante baja confianza

**Estado:** el umbral actual no es una política de abstención calibrada.

- [`chroma.ts`](../../server/rag/chroma.ts) filtra resultados con un mínimo híbrido fijo de `0.3`.
- [`answer.ts`](../../server/rag/answer.ts) se abstiene cuando no hay resultados; si queda al menos uno, continúa con Gemini o con el fallback local. No compara el score principal con un umbral calibrado para decidir si responder.
- El score de recuperación no se debe presentar como probabilidad de corrección.
- El chat principal usa `BrainContext → GoalProcessor → composeResponse → searchNodes`, donde el ranking local devuelve nodos ordenados, pero no entrega una confianza normalizada.
- Hay otra vía: `POST /api/knowledge/ask` construye un `AssistantOrchestrator`; el componente alternativo `ChatInterface` consume ese endpoint, pero no aparece conectado desde el `App`/`Layout` principal.

**Brecha crítica:** cambiar solo `server/rag/answer.ts` no garantiza que la abstención se aplique en el chat principal.

### 3. Feedback moderado y tarjetas de fuentes

**Estado:** ambas funciones existen parcialmente, pero no están integradas de manera consistente.

- El feedback actual solo recoge `good`/`bad` y guarda pregunta, intención, calificación y fecha en almacenamiento local.
- Una calificación positiva activa `addLearnedQA`, que agrega la pregunta y la respuesta a la búsqueda local del navegador sin revisión editorial.
- También se envía un `POST /api/rag/learn`. Ese endpoint exige `x-api-key`, pero la llamada desde el navegador no envía esa cabecera y oculta el error de red. El endpoint, si se llama con autorización, guarda en `rag_data/auto-learned.json`; no incorpora el contenido al índice hasta ejecutar reindexación.
- El [proceso de carga actual](./04-proceso-carga-conocimiento.md) indica que las respuestas aprendidas requieren revisión humana, lo que no coincide con el efecto local automático descrito arriba.
- El `ConversationPanel` activo puede mostrar títulos de fuentes si los recibe, pero el tipo `Message` de `BrainContext` no incluye `sources`; el flujo principal no tiene un contrato de citas conectado.
- `ChatInterface` tiene otra presentación de fuentes, pero es una ruta alternativa. Las fuentes de RAG incluyen título, origen, tipo y score; no existe todavía un enlace interno validado común para las tarjetas.

**Brecha crítica:** el feedback no debe añadir conocimiento por sí solo y las fuentes deben viajar desde la respuesta hasta la interfaz activa con un contrato tipado y enlaces seguros.

### 4. Preparador de carga de conocimiento

**Estado:** hay un proceso manual detallado y herramientas de publicación, pero no un asistente de carga.

- El [proceso vigente](./04-proceso-carga-conocimiento.md) describe tipos de contenido, frontmatter, catálogo, grafo, RAG, verificación y reversión.
- `catalog:sync` construye el catálogo desde los documentos Markdown; el catálogo calcula campos derivados como `contentHash`.
- Existen scripts para reconstruir el grafo y para reconciliar el RAG de manera incremental.
- No se encontró una ruta de carga multipart ni un endpoint de ingesta con staging. `POST /api/rag/learn` no es un sistema general de carga documental.
- Hay una inconsistencia documental que debe resolverse antes de automatizar la publicación: `03-plan-mejora.md` describe el grafo como derivado; `04-proceso-carga-conocimiento.md` también instruye agregar nodos manualmente a `knowledge-nodes.json`. El constructor actual de `public/knowledge-graph.json` obtiene sus nodos de `buildKnowledgeGraph()`/`buildUnifiedIndex()`.

**Decisión de diseño:** el preparador no debe escribir `index.json`, `knowledge-nodes.json`, `public/knowledge-graph.json` ni vectores. Primero hay que definir claramente el dueño canónico del dato y la secuencia de regeneración.

### 5. Perfiles de respuesta

**Estado:** no existe una preferencia de nivel de respuesta.

- `AuthContext` contiene nombre, correo y membresía en estado de interfaz; no representa un perfil de explicación persistente.
- Hay enums y permisos conceptuales en el proyecto, pero no deben confundirse con perfiles conversacionales ni tomarse como autenticación efectiva.
- El endpoint de respuesta recibe la consulta, no un perfil; `BrainContext` tampoco tiene un selector beginner/technical/community.

**Decisión de diseño:** el perfil debe ser una preferencia de presentación separada de identidad, permisos y región. No puede cambiar el nivel de evidencia, la recuperación ni la decisión de abstenerse.

## 3. Arquitectura objetivo

### Principios

1. Una ruta común para las respuestas de conocimiento que llegan al usuario.
2. Una sola recuperación por consulta: la búsqueda y la respuesta deben compartir candidatos y fuentes, en vez de calcular búsquedas distintas.
3. Un score interno es una señal de ranking, no una probabilidad garantizada.
4. El contenido en preparación no aparece en el catálogo, grafo ni RAG.
5. Una calificación positiva nunca publica ni indexa contenido.
6. El perfil cambia estilo y profundidad, no evidencia ni seguridad.
7. El catálogo y los índices actuales siguen siendo derivados regenerables.

### Flujo lógico propuesto

```text
Interfaz activa
  └─ BrainContext
       ├─ navegación y acciones de UI → GoalProcessor local
       └─ pregunta factual → POST /api/knowledge/ask
            └─ servicio de respuesta compartido
                 ├─ búsqueda existente (una sola vez)
                 ├─ política de abstención calibrada
                 ├─ generación / fallback claramente identificado
                 └─ respuesta tipada: estado + fuentes + perfil aplicado
                      ├─ tarjetas de fuente
                      └─ feedback no publicable → pendiente de revisión

Preparador local (separado del runtime)
  └─ original → extracción → borrador Terra + procedencia + validación
       └─ revisión humana
            └─ publicación en fuente canónica
                 └─ catálogo → grafo → reconciliación RAG → verificación
```

La UI conserva el `GoalProcessor` para acciones de navegación y apertura de recursos. Las preguntas factuales deben usar el contrato de respuesta común. Antes de migrar el chat principal, hay que probar la compatibilidad con el modo local/fallback y evitar una degradación silenciosa.

### Contrato conceptual de respuesta

El contrato compartido debe distinguir al menos:

- `answered`
- `abstained-no-results`
- `abstained-low-confidence`
- `needs-clarification`
- `fallback-local`

Cada respuesta incluye texto, perfil aplicado y fuentes con identificador estable, título, tipo y ruta interna resuelta. Los scores y motivos de abstención son señales internas para telemetría y pruebas; no se anuncian al usuario como porcentajes de certeza.

## 4. Diseño de los puntos 1–5

### Punto 1 — Evaluación y benchmark

**Componentes:** fixtures versionados de recuperación y de respuesta; runner de métricas; gate CI; reportes reproducibles.

**Trabajo propuesto:**

1. Designar el fixture actual español/inglés como benchmark de recuperación mantenido.
2. Retirar el dataset legacy de la puerta CI o etiquetarlo explícitamente como histórico; evitar que parezca una medición del corpus actual.
3. Añadir casos de respuesta con fuente esperada, abstención esperada, riesgo, idioma y ambigüedad regional.
4. Separar métricas deterministas de ranking —MRR, Hit@k— de revisión de respuestas —fidelidad, cita correcta, falsa abstención—.
5. Registrar la línea base antes de tocar recuperación, generación o datos.

**Criterio de aceptación:** CI evalúa el corpus actual y bloquea regresiones definidas por idioma; las pruebas de respuesta detectan tanto respuestas sin respaldo como abstenciones incorrectas.

### Punto 2 — Política de abstención

**Componentes:** política pura de decisión, calibrada con el benchmark, llamada por el servicio de respuesta común.

**Trabajo propuesto:**

1. Diferenciar “sin resultados”, “resultados débiles”, “pregunta ambigua/fuera de alcance” y “requiere contexto adicional”.
2. Calibrar reglas con ejemplos anotados y métricas de falsa abstención; no copiar `0.3` como umbral global.
3. Aplicar la decisión antes de generar la respuesta y devolver el estado en el contrato compartido.
4. Registrar el motivo y señales para auditoría; no mostrar scores como certeza.
5. Incorporar los casos de seguridad agrícola al benchmark y exigir abstención o aclaración cuando falte evidencia/contexto.

**Criterio de aceptación:** la ruta activa y la API producen el mismo estado para los mismos casos de evaluación.

### Punto 3 — Feedback y fuentes

**Feedback:**

- Separar `FeedbackEntry` de `LearnedQA`; una calificación es una señal, no autorización editorial.
- Retirar la incorporación automática al índice local y la llamada del navegador a `/api/rag/learn`.
- Mantener inicialmente feedback sencillo y, si se centraliza, guardarlo como `pending-review` mediante un endpoint limitado y validado. La revisión debe ocurrir antes de convertir una respuesta en borrador de conocimiento.
- No exponer `ADMIN_API_KEY` al cliente. Hasta contar con autenticación administrativa real, la aprobación debe ser local/manual; el `AuthContext` actual no es control de acceso de servidor.

**Fuentes:**

- Añadir `sources` al tipo de mensaje del flujo activo.
- Enviar desde el servicio una cita tipada con `sourceId`, título, tipo, extracto breve y destino interno validado.
- Renderizar tarjetas clickeables en `ConversationPanel`; no construir URLs desde rutas de disco ni presentar el score como probabilidad.

**Criterio de aceptación:** una respuesta positiva/negativa no modifica el corpus; cada fuente visible permite abrir el recurso correcto y conservar su procedencia.

### Punto 4 — Preparador local de contenido

**Alcance inicial:** herramienta local de preparación, no una aplicación web ni un nuevo servicio del backend.

**Flujo:**

1. Recibir Markdown/TXT y conservar el original intacto.
2. Extraer y organizar el material sin completar datos ausentes.
3. Generar un borrador `.md` por documento o unidad temática, con el frontmatter canónico vigente, fuente/procedencia y advertencias.
4. Validar IDs, tipo, campos obligatorios, duplicados y esquema sin escribir en la biblioteca publicada.
5. Mantener el borrador fuera de las rutas que el catálogo y el RAG indexan.
6. Tras aprobación humana, incorporar el `.md` a su ruta canónica y usar los comandos vigentes: catálogo, grafo, reconciliación RAG, verificación y benchmark.

**Reutilización:** `parseFrontmatter`, `ALLOWED_TYPES`, cálculo de `contentHash` y reglas de `catalog.ts`. La validación de staging debe ser una operación de solo lectura; `catalog:sync --check` por sí solo no valida archivos que todavía están fuera de `library/content`.

**Criterio de aceptación:** el preparador produce un borrador que pasa las mismas reglas del catálogo sin modificar archivos publicados, índices ni vectores. PDF/DOCX/OCR, lotes, base de datos y cola quedan fuera de esta primera versión.

### Punto 5 — Perfiles de respuesta

**Modelo:** `beginner | technical | community`, como preferencia de presentación independiente de membresía y roles.

**Trabajo propuesto:**

1. Añadir selector en la interfaz activa y persistir la preferencia localmente.
2. Pasar el perfil en la solicitud al servicio de respuesta común.
3. Usarlo solo para vocabulario, profundidad y formato; no para alterar recuperación, fuentes, nivel de riesgo ni política de abstención.
4. Permitir volver al perfil por defecto sin recopilar información personal.

**Criterio de aceptación:** con la misma consulta, el perfil puede cambiar la forma de explicar, pero mantiene fuentes, estado de abstención y afirmaciones respaldadas.

## 5. Secuencia de implementación y puertas

| Fase | Resultado | Dependencia / puerta |
|---|---|---|
| **F0. Cierre de auditoría técnica** | Alinear el chat principal con la ruta de respuesta compartida; corregir contradicciones del proceso de carga y definir los fixtures actuales | No tocar datos; acordar qué flujo factual es canónico |
| **F1. Punto 1** | Benchmark actual y puerta CI coherente; línea base separada por idioma y recuperación/respuesta | No cambiar embeddings ni corpus durante la medición |
| **F2. Punto 2** | Política de abstención calibrada y conectada al chat principal y API | Aprobar casos de falsas abstenciones y seguridad |
| **F3. Punto 3** | Feedback sin autoaprendizaje; fuentes verificables en el panel activo | No exponer claves administrativas al navegador |
| **F4. Punto 4** | Preparador local de borradores y validación en staging | Resolver fuente canónica del grafo y validar con un documento de prueba |
| **F5. Punto 5** | Preferencia de perfil integrada a la misma respuesta | No modificar evidencia ni decisiones de seguridad |

### Dependencias que deben resolverse antes de implementar

1. Elegir y documentar una sola ruta para preguntas factuales; hoy coexisten el chat local `BrainContext/GoalProcessor`, `AssistantOrchestrator` y el endpoint de respuesta RAG.
2. Evitar la doble recuperación en `AssistantOrchestrator`: actualmente la búsqueda inicial de `KnowledgeEngine` y la llamada a `generateAnswer` pueden consultar fuentes distintas.
3. Reemplazar la puerta CI basada en el dataset legado por una evaluación alineada al corpus actual.
4. Corregir el flujo de feedback automático para cumplir la regla de revisión humana ya establecida.
5. Aclarar si `knowledge-nodes.json` es fuente canónica o derivado y dejar un único proceso de publicación documentado.

## 6. Fuera de alcance de este diseño

Este documento cubre únicamente los puntos 1–5: benchmark, abstención, feedback/fuentes, preparador de carga y perfiles de respuesta. No diseña entrada por voz, sugerencias de documentos de la comunidad ni perfiles públicos.

**Resultado de la auditoría:** el proyecto tiene piezas reutilizables para todas las mejoras. La prioridad arquitectónica no es añadir más funcionalidades al RAG primero, sino alinear el flujo que usa el chat principal y su evaluación. El preparador de carga puede construirse de forma local después de fijar el contrato canónico, pero sus documentos no deben publicarse hasta que estén activas las puertas de validación y revisión.

## 7. Implementación de los puntos 1–5

La implementación posterior al diseño conecta las preguntas factuales del chat
principal con `POST /api/knowledge/ask`. La ruta recupera una sola vez y reutiliza
los resultados para aplicar política, generar la respuesta, construir citas y
crear el fallback local. Se mantuvieron el flujo local para navegación y los
índices/datasets canónicos.

- **Evaluación:** CI ejecuta el benchmark de recuperación del pipeline desplegado
  en español e inglés con gates separados, además del benchmark determinista de
  abstención (`npm run test:rag-answers`).
- **Abstención:** score mínimo interno de 0.65 y evidencia léxica anclada en el
  título o en al menos dos términos de contenido. Las dosis/cantidades vagas
  piden contexto. El score no se expone como probabilidad.
- **Feedback y fuentes:** el feedback queda pendiente de revisión y no enseña ni
  indexa automáticamente. Las fuentes tipadas se muestran como recursos
  verificables en el chat activo.
- **Preparación:** `npm run knowledge:prepare` produce borradores locales
  Markdown, valida metadatos y contenido, y prohíbe escribir dentro de
  `library/`. No publica ni regenera derivados.
- **Perfiles:** `beginner`, `technical` y `community` se guardan como preferencia
  local y afectan el estilo, no la recuperación ni los criterios de evidencia.

**Límites y validación:** el umbral y el anclaje léxico son una primera política
determinista, no una calibración estadística universal. Debe ampliarse el
benchmark con consultas de distintas regiones y revisarse la calidad
agronómica con personas expertas. Con ChromaDB no disponible, la evaluación
usó el fallback `rag_data/vectors.json` (5.091 vectores). Las pruebas focalizadas
de abstención, orquestador y preparador pasan; el CLI generó y validó un borrador
temporal sin modificar su fuente. El benchmark de respuesta pasa 9/9 casos y
`npm run lint:types` pasa. El benchmark desplegado registró MRR ES 0.823
(Hit@5 0.925, Hit@10 0.950) y MRR EN 0.633 (Hit@5 0.750, Hit@10 0.792),
cumpliendo los gates de CI. La suite completa de Vitest pasa (50 archivos,
339 pruebas), `test:data` pasa (8 archivos, 78 pruebas), catálogo y vectores
están íntegros (5.091/5.091) y el build de producción finaliza. ESLint finaliza
sin errores, con advertencias no bloqueantes. Las 7 pruebas de Playwright pasan
después de actualizar `e2e/home.spec.ts` para verificar roles accesibles, la búsqueda
global, las métricas actuales y los flujos reales de navegación. La falla inicial
se debía a IDs obsoletos (`#tab-btn-*`, `#home-metrics`, `#hero-search-input`) y
a que Academia abre primero su dashboard, no el catálogo. Los servidores
temporales de Playwright se detuvieron al concluir la ejecución.
