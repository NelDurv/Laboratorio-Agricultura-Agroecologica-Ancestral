# Lecciones — TAZ

> Errores que no repetir. Decisiones que funcionaron. Conocimiento transferible.

## Lección 1: Buscar por ID ≠ Buscar por texto
`searchNodes(texto)` es búsqueda semántica. `getNode(id)` es lookup exacto.  
No son intercambiables. Cuando tienes un ID, usa `getNode()`. Cuando tienes texto, usa `searchNodes()`.  
**Aplica a:** cualquier proyecto con grafo de conocimiento.

## Lección 2: Un recurso, una ventana
Si un plan ya tiene un `open-panel` task para un resourceId, no crear una layer para el mismo resourceId.  
Capa lateral + workspace panel = duplicación.  
**Regla:** workspace panel gana, layer se omite.

## Lección 3: ESM cambia las reglas
En `"type": "module"`, no existen `__dirname`, `require`, `module.exports`.  
Usar `import.meta.url` + `fileURLToPath` para rutas, `import` para módulos.  
**Siempre verificar** `"type"` en package.json antes de asumir CommonJS.

## Lección 4: Operaciones pesadas fuera del request handler
Indexar 3000+ embeddings toma minutos. No hacerlo dentro de una respuesta HTTP.  
Responder primero, procesar después (o en otro proceso).  
**Patrón:** Fire-and-forget + endpoint separado para operaciones pesadas.

## Lección 5: El proxy de Vite no oculta errores del backend
El proxy de Vite reenvía el status code del backend. Si el API devuelve 404, el cliente ve 404.  
Verificar que el server esté corriendo y las rutas estén registradas.

## Lección 6: Firefox es más estricto con CORS en imágenes
OpaqueResponseBlocking bloquea respuestas cross-origin que Firefox considera sospechosas.  
Usar imágenes de dominios con CORS bien configurado y evitar cambios frecuentes de URL.

## Lección 7: Normalización de IDs debe ser idéntica entre scripts
El script de enriquecimiento (`enrich-glossary-full.ts`) genera IDs limpiando acentos:  
`term.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')` → elimina **todo** carácter no ASCII.  
Cualquier script que lea esos IDs debe usar EL MISMO regex. Si preserva acentos (áéíóú), falla matching.  
**Costo de ignorarlo:** ~618 términos no encontrados. 13 términos nunca enviados a API por IDs inválidos.  
**Regla:** centralizar la función de normalización en un módulo compartido.

---

## Lección 8: PYTHONIOENCODING para Unicode en Windows PowerShell
Python en Windows PowerShell usa cp1252 como encoding de salida, que no soporta emoji.  
Cualquier `print("✅ ...")` lanza `UnicodeEncodeError`.  
**Fix:** `$env:PYTHONIOENCODING='utf-8'; python script.py`  
**Alternativa:** No usar emoji en `print()`, usar texto plano.  
**Aplica a:** cualquier script Python que se ejecute en Windows desde opencode/PowerShell.

## Lección 9: `\n` vs `\\n` en raw strings de regex Python
En Python, las raw strings `r"..."` interpretan `\n` como newline.  
`\\n` en raw string NO es newline — es la cadena literal de dos caracteres `\n`.  
El regex buscará el texto `\n` (backslash + n) en lugar de un salto de línea.  
**Regla:** en raw strings de regex, usar `\n` para newline, nunca `\\n`.  
**Costo de ignorarlo:** secciones vacías, extracción silenciosamente fallida.

## Lección 10: Una URL de imagen "vista" puede devolver 404 después
La imagen del hero de Campus se veía al buscar la URL, pero al integrarse la foto ya había sido borrada y devolvía 404: el hero quedaba invisible aunque el layout fuera correcto.  
**Regla:** al usar imágenes externas (Unsplash y similares), verificar con GET real que respondan 200 en el momento de integrarlas, no confiar en la búsqueda previa.  
**Costo de ignorarlo:** heroes rotos que parecen un bug de CSS cuando el problema es la URL.

## Lección 11: Un `catch {}` vacío alrededor de un `JSON.parse` es una bomba de datos
`POST /api/rag/learn` leía `auto-learned.json` con `try { entries = JSON.parse(...) } catch { }`. Si el fichero no parseaba (por ejemplo, guardado con BOM desde PowerShell), `entries` quedaba en `[]` y el `writeFileSync` posterior **borraba todo el histórico** sin ningún error visible.  
**Regla:** si un fichero de datos es la única copia, un parseo fallido debe abortar la operación (500) y no escribir. Un `catch` vacío solo es aceptable cuando el valor por defecto es seguro.  
**Costo de ignorarlo:** pérdida silenciosa de datos de usuario sin traza en logs.

## Lección 12: PowerShell 5.1 no es un editor de UTF-8
`Get-Content -Raw` decodifica como cp1252 cuando el fichero no tiene BOM. Al reescribirlo con `Set-Content -Encoding utf8`, el mojibake queda persistido: se corrompieron 93 líneas de un `.tsx` por cambiar una sola línea de `import`, y solo se detectó porque un test buscaba un texto con tilde.  
**Regla:** para editar código o datos con acentos usar la herramienta de edición (UTF-8), no `Get-Content`/`Set-Content`. Si hace falta un script, `[IO.File]::ReadAllText($p)` + `WriteAllText` con `UTF8Encoding($false)`. Verificar con `git diff --stat`: si cambian más líneas de las esperadas, algo se recodificó.  
**Costo de ignorarlo:** corrupción silenciosa de todo el texto en español del proyecto.


## Lección 13: Los puentes globales se registran en un efecto con cleanup
Exponer una función en `window` durante el render (`window.__brainOpenResource = fn`) deja el global vivo aunque el proveedor se desmonte, y en React 19 el render puede repetirse o descartarse.  
**Regla:** si un módulo sin contexto React necesita llamar a la UI, crear un adapter (`appBridge.ts`) con `register...()` que devuelva su cleanup y llamarlo desde `useEffect`. Nunca asignar globals en el cuerpo del componente.  
**Costo de ignorarlo:** navegación a un router muerto, fugas entre sesiones y tests que pasan por el global de otro test.

## Lección 14: La cobertura es un trinquete, no un objetivo
Fijar `coverage.thresholds` al porcentaje que "debería" tener el proyecto deja el CI en rojo durante semanas y nadie lo mira. Medir primero y poner el suelo justo por debajo de lo real crea un trinquete: el número solo puede subir, y cualquier PR que baje la cobertura falla.  


**Regla:** medir con `npm run test:coverage`, fijar el umbral en el valor medido (redondeado hacia abajo) y subirlo cuando la suite crezca. Si se añade `coverage.include`, el porcentaje baja de golpe porque entran ficheros que ningún test importa: medir con el mismo `include` que se va a usar en CI.  
**Costo de ignorarlo:** umbral decorativo (nunca se ejecuta) o gate que bloquea todo el equipo por una meta irreal.

## Lección 15: Un histograma sin `_bucket` no es un histograma

Emitir `# TYPE nombre summary` y solo `_sum`/`_count` parece suficiente hasta que alguien pide p95: `histogram_quantile()` necesita `_bucket{le="..."}` acumulados y el bucket `+Inf` igual al `_count`. Además, un `# TYPE` repetido por cada combinación de etiquetas hace que el scrape falle o descarte series.

**Regla:** definir límites ascendentes, contar por intervalo y acumular al renderizar; `+Inf` debe cuadrar con `_count`; un solo `# TYPE` por nombre de métrica y sin timestamps (los pone Prometheus). Probar el texto de exposición, no solo los contadores internos.
**Costo de ignorarlo:** paneles de latencia vacíos y alertas que nunca disparan aunque el servicio esté lento.

## Lección 16: Un fallback silencioso no es resiliencia

Tener un plan B (JSON local cuando Chroma no responde) evita la caída, pero si el cambio solo se anota con `console.log`, el operador no puede distinguir «todo bien» de «degradado desde hace tres días». Peor aún: si la operación que falla (`query`) propaga el error, el plan B nunca se usa.

**Regla:** cada cambio a la alternativa debe incrementar un contador con el motivo, actualizar un gauge de disponibilidad, emitir un `warn` una sola vez y continuar la operación con la alternativa. Probar la caída de `heartbeat`, `query`, `add` y `count`, no solo el camino feliz.
**Costo de ignorarlo:** un 500 por un timeout de 8 s que el fallback local podía resolver en milisegundos.

## Lección 17: Cancelar no es vaciar la cola

`cancelPending()` que solo recorre la cola deja viva la tarea en curso. Si esa tarea ignora la cancelación, termina y publica su resultado viejo encima del nuevo. Una cancelación real necesita una `AbortSignal` que llegue a la operación y un rechazo inmediato de la promesa, aunque la operación subyacente tarde en soltar sus recursos.

**Regla:** pasa la señal a cada tarea, aborta la actual, rechaza las pendientes con `AbortError` y haz que el consumidor ignore ese error. Los contadores de ids van en la instancia (`useRef`), no en el módulo.
**Costo de ignorarlo:** respuestas duplicadas o fuera de orden, y límites de memoria que se disparan porque los contadores nunca se reinician.

## Lección 18: Una heurística sin convergencia no es un algoritmo

El Louvain anterior era plausible en el papel, pero alternaba dos particiones y nunca convergía: cada movimiento era localmente positivo y el ciclo se repetía hasta agotar las iteraciones. La modularidad reportada era la de la última pasada, no la mejor.

**Regla:** valida la convergencia con un grafo de verdad (dos cliques y un puente), compara la modularidad con la partición trivial, fija una semilla y devuelve la mejor partición. Si el algoritmo puede oscilar, detecta el ciclo o agrega el grafo.
**Costo de ignorarlo:** comunidades distintas en cada ejecución y una métrica que parece buena pero no describe la partición guardada.

## Lección 19: Deduplicar un grafo derivado no es regenerarlo

El grafo `knowledge-nodes.json` guarda nodos y relaciones. Regenerarlo desde cero con `unify-knowledge-nodes.ts` + `generate-relations.ts` produjo 4.317 nodos pero 8,1 % de huérfanos y perdió las relaciones enriquecidas. Deduplicar por `id` conservando el nodo y sus relaciones dejó 0 huérfanos y 34.332 relaciones.

**Regla:** si el artefacto derivado contiene datos que no se pueden reconstruir con el generador (relaciones, comunidades, curaduría), migra por deduplicación selectiva y verifica integridad (referencias, huérfanos, componentes) antes de reemplazarlo.
**Costo de ignorarlo:** un grafo más pequeño pero peor conectado, y un test de integridad que falla justo después de la migración.

## Lección 20: Antes de dar un documento por insustituible, compara campo a campo

Se asumió que las 50 entradas ricas de `glosario-cientifico.md` solo vivían en el Markdown. La comparación mostró que sus cuatro campos (`simple_definition`, `technical_definition`, `key_concepts`, `route`) ya estaban en el canónico y coincidían al 100 %; el `.md` incluso tenía los tags truncados. La única pérdida real eran 179 filas duplicadas, no las entradas editoriales.

**Regla:** antes de conservar un artefacto "por miedo a perder contenido", extrae sus campos estructurados y compáralos con la fuente de verdad. Si la fuente es superconjunto, el artefacto se puede regenerar y el respaldo se guarda como archivo de rescate, no como bloqueo.
**Costo de ignorarlo:** mantener dos fuentes vivas que divergen, con 179 filas de más y deriva silenciosa entre el Markdown y el JSON.

## Lección 21: El índice vectorial se desfasa en silencio; verifica IDs y textos contra el chunker

El contador de `/api/rag/status` decía 5.511 y parecía sano. Al comparar los IDs y textos que produce `chunkAllContent()` contra `vectors.json` aparecieron 5 entradas obsoletas y 46 fragmentos con texto cambiado o ausente: el último reindexado era anterior a los cambios del glosario F2. La búsqueda seguía respondiendo, así que el desfase no se veía.

**Regla:** después de tocar nodos, glosario o catálogo, verifica que `chunks.length === vectors.length` y que cada `id` tenga el mismo `text`; si no, reconcilia (retira obsoletos y reembebe solo los faltantes) o reindexa. Un reindexado completo no es incremental: si se interrumpe, el respaldo es la red de seguridad.

**Costo de ignorarlo:** respuestas con fragmentos que ya no existen y huecos que Terra nunca puede recuperar, aunque el contador parezca correcto.

## Lección 22: Una copia derivada sin comando de regeneración se queda atrás en silencio

`fullText` debía ser la copia plana del cuerpo para el RAG, pero se llenaba a mano. Diez documentos y cinco manuales tenían el cuerpo en disco y el campo vacío: la interfaz los mostraba y Terra solo leía título y descripción. Ningún test comparaba ambos lados.

**Regla:** si un dato se copia a otro almacén, escribe el comando que lo regenera (`npm run library:fulltext`), ejecútalo antes de reindexar y añade un test que falle cuando el cuerpo tenga contenido y la copia no. La copia nunca se edita a mano.
**Costo de ignorarlo:** contenido publicado que el asistente no puede citar y que además parece correcto en la interfaz.

## Lección 23: Una auto-arista puede nacer de una etiqueta repetida, no de una relación curada

El grafo público tenía 14 auto-aristas que parecían datos corruptos. La causa era más simple: 14 entradas traían la misma etiqueta dos veces con distinta capitalización (`Cromosoma` + `cromosoma`). Al normalizar a minúsculas, el índice de etiquetas guardaba el mismo ID dos veces y el bucle de pares conectaba al nodo consigo mismo. Ningún test lo miraba porque el conteo total de aristas «parecía» correcto.

**Regla:** en un generador de aristas, normaliza las etiquetas a un `Set` antes de indexarlas y descarta explícitamente `sourceId === targetId`; después prueba invariantes (IDs únicos, sin auto-aristas, sin pares repetidos, `strength` en rango) en vez de fijar conteos. Si un nodo aparece dos veces en la misma lista, el error está en la entrada, no en el consumidor.
**Costo de ignorarlo:** aristas que inflan el grado del nodo, Louvain con auto-lazos y un artefacto que cambia entre ejecuciones sin que nadie sepa por qué.

## Lección 24: Limpiar un grafo derivado es filtrar, no regenerar (y el orden importa)

`knowledge-nodes.json` tenía 121 auto-relaciones, 474 pares `(id, tipo)` repetidos y 55 nodos sin comunidad. Regenerarlo habría borrado las relaciones enriquecidas (Lección 19). La limpieza correcta fue un filtro idempotente que conserva nodos, contenido y el resto de relaciones. Además, el orden importa: una arista duplicada pesa doble en Louvain y una auto-relación infla el grado, así que hay que deduplicar **antes** de recalcular comunidades.

**Regla:** limpia el derivado con un comando que preserve todo lo demás (`npm run graph:clean`), comprueba que la segunda pasada no cambia nada, recalcula la topología después de limpiar y añade un test de datos que falle si vuelven las aristas inválidas.
**Costo de ignorarlo:** comunidades y métricas sesgadas por aristas que no representan ninguna relación real, aunque la respuesta visible no cambie.

## Lección 25: Deduplicar preguntas no es borrar respuestas: canónico + variantes, y migra sus aristas

La comunidad tenía 2.934 filas para 2.468 preguntas: 351 duplicados exactos (colapsables) y 115 respuestas distintas de la misma pregunta (no colapsables). Borrar las 466 filas extra habría perdido matices, y regenerar los nodos habría borrado sus relaciones. La salida fue conservar una fila canónica, enlazar las respuestas distintas en `variants` y migrar el grafo en el mismo paso: las relaciones salientes de los nodos retirados se absorben en el canónico (deduplicando por `(id, tipo)` y evitando auto-relaciones) y las entrantes se reasignan. Además, el nodo canónico debe conservar en `content` las variantes para que el RAG no pierda lo que la UI sí muestra.

**Regla:** ante duplicación editorial, separa duplicados exactos de variantes; colapsa solo los primeros, enlaza los segundos y migra las aristas de los nodos que desaparecen. Verifica con una segunda pasada idempotente y con un test que compare fila y nodo.
**Costo de ignorarlo:** se responde con la misma información repetida en el top-K y, si se borra sin migrar, se pierden respuestas y conexiones que nadie vuelve a escribir.

## Lección 26: Si un derivado se puede editar a mano, el contrato debe fallar

El catálogo tenía tres scripts que escribían `index.json` y 13 `.md` sin identidad: nadie podía decir qué versión era la buena. Mientras el derivado acepte ediciones manuales, cada consumidor ve un estado distinto y los conteos dejan de significar algo. La solución no es un test más estricto sobre el JSON, sino quitarle la escritura a todos menos a uno: el `.md` es la fuente, `catalog:sync` reconstruye el índice y `catalog:check` falla si alguien lo tocó. El hash del contenido convierte "¿cambió esto?" en una pregunta barata; la fecha de generación no sirve para eso porque cambia en cada ejecución.

**Regla:** un derivado con más de un escritor no tiene dueño. Deja un solo generador determinista, deriva un hash del contenido y añade un modo `--check` que falle en CI cuando la fuente y el derivado no coincidan.
**Costo de ignorarlo:** dos generadores dejan el catálogo distinto según el orden en que se ejecuten, y la única forma de detectarlo es comparar a ojo.

## Lección 27: Un gate que falla no siempre es una regresión: mídelo sobre el artefacto anterior

En F6 el benchmark en inglés quedó en 0.667 frente a un gate de 0.676 justo después de reindexar. La tentación (y lo que manda el plan) era hacer rollback. Antes de revertir se corrió el mismo benchmark contra los índices previos guardados (`vectors-pre-f6.json` y `vectors-pre-f5.json`): **0.667 también**, y el español 0.861 en los tres. El cambio no había movido nada; la caída desde el 0.696 del ADR era anterior y coincidía con la consolidación de F3. Revertir habría devuelto exactamente el mismo número y habría enterrado la causa real. El mismo principio aplica a un test nuevo que falla: primero comprueba si fallaba antes de tu cambio.

**Regla:** ante un gate en rojo, ejecútalo sobre el artefacto anterior (backup, commit previo) antes de atribuir la culpa o revertir. Si el valor es idéntico, el cambio no es la causa y el rollback solo esconde el problema.
**Costo de ignorarlo:** se revierte un cambio correcto, se pierde el trabajo hecho y la regresión real, que es anterior, sigue sin investigarse.

## Deuda Técnica Detectada

> Observaciones del arquitecto (2026-07-19) sobre mejoras estructurales pendientes.
> No urgentes, pero importantes para la salud del proyecto a largo plazo.

### DT-01: Compartir vistas entre Layer y Panel
**Problema:** `ResourceLayer.tsx` y `PanelContentView.tsx` tienen 5 pares de componentes virtualmente idénticos (CourseView/CoursePanelView, DocumentView/DocumentPanelView, etc.). Cada cambio hay que aplicarlo dos veces.  
**Propuesta:** Extraer a `src/components/shared/` y que ambos los importen.  
**Impacto:** Elimina duplicación de ~300 líneas.

### DT-02: Fragmentar BrainContext.tsx
**Problema:** 593 líneas en un solo archivo que maneja: mensajes, capas, workspace, feedback, auto-learn, navegación.  
**Propuesta:** Separar en hooks: `useMessages()`, `useLayers()`, `useWorkspace()`, `useFeedback()`. BrainContext solo orquesta.  
**Impacto:** De 593 → ~100 líneas c/u, cambios aislados.

### DT-03: Migrar Q&A de TS a JSON
**Problema:** 11 archivos `.ts` con el mismo patrón repetitivo. Para agregar Q&A hay que crear archivo, importar, y agregar spread.  
**Propuesta:** Un solo `comunidad-qa.json` + script `npm run qa:validate`.  
**Impacto:** Menos boilerplate, datos separados de código.

### DT-04: Coordinador entre TaskPlanner y ResponseComposer
**Problema:** Ambos seleccionan el "mejor recurso" con criterios similares pero sin comunicación. El fix de duplicación fue un parche en `buildLayers()`.  
**Propuesta:** `SelectionCoordinator` que determina qué va a panel, layer, sugerencia en un solo lugar.  
**Impacto:** Previene bugs de coordinación futuros.

### DT-05: Route registry automático
**Problema:** 12 archivos de rutas registrados individualmente en `server/index.ts`.  
**Propuesta:** `server/routes/index.ts` exporta array, `server/index.ts` itera.  
**Impacto:** Menos boilerplate al agregar rutas.

### DT-06: TypeScript strict mode
**Problema:** Opciones estrictas desactivadas permiten bugs como `t.params?.resourceId` que causó duplicación.  
**Propuesta:** Activar `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` en `tsconfig.json`.  
**Impacto:** Previene bugs en tiempo de compilación.
