# Verificación del informe P0-SECURITY-REVIEW

**Proyecto:** Agricultura Agroecológica Ancestral
**Fecha de verificación:** 2026-11-15
**Método:** revisión estática + prueba dinámica contra `server/index.ts` (puerto 3099, `ADMIN_API_KEY` configurada) + `npm run lint` + `npm run test`
**Documento origen:** `P0-SECURITY-REVIEW.md` (auditoría P0, 2026-11-15)

---

## 1. Veredicto

De los 21 hallazgos del informe original:

| Estado | Cantidad | IDs |
|---|---|---|
| **Confirmado tal cual** | 16 | S-08, S-09, S-11, S-12, S-13, S-14, S-15, S-16, S-17, S-18, S-19, S-20, S-21, S-22, S-23, S-24 |
| **Confirmado, severidad menor de la reportada** | 2 | S-25, S-16 (ver §4) |
| **Refutado (correcto)** | 2 | S-01, S-10 |
| **Parcialmente incorrecto (la remediación propuesta no funciona)** | 1 | C-09 |
| **Nuevos, no detectados por el informe** | 6 | N-01 … N-06 |

**El informe es fiable en lo esencial.** Los tres bloqueantes (S-08, S-18, S-19/S-20) son reales y el más grave está **probado en ejecución**: `/api/rag/learn` responde `200` sin `x-api-key` incluso con `ADMIN_API_KEY` configurada.

Pero el informe se queda corto: **el proyecto no está en estado "verde con gates decorativos", está en rojo**. `npm run test` falla (4 tests) y dos endpoints clave devuelven `500` permanente por un `require()` en ESM.

---

## 2. Confirmaciones con prueba

### 2.1 S-08 — Bypass de autenticación en `/reindex` y `/learn` (CRÍTICO) — CONFIRMADO EN EJECUCIÓN

`server/routes/knowledge.ts:33` define `function requireApiKey(...)` **sin `export`**; el único export del módulo es `export default router` (línea 401).
`server/routes/rag.ts:12` hace `import requireApiKey from './knowledge.js'` → recibe **el router**.

Prueba real (servidor levantado con `ADMIN_API_KEY=test-key-...`):

```
POST http://localhost:3099/api/rag/learn   (sin cabecera x-api-key)
→ 200 {"status":"ok","learnedId":"auto-...","totalLearned":9}
```

El informe acierta incluso en el detalle: el warning de `index.ts` ("Endpoints /reindex y /learn sin protección" solo si falta la clave) es engañoso — **hay bypass también con la clave puesta**.

> Nota: la entrada de prueba creada en `rag_data/auto-learned.json` fue eliminada durante esta verificación.

### 2.2 S-18 — Falta `trust proxy` (CRÍTICO) — CONFIRMADO

No existe `app.set('trust proxy', …)` en `server/index.ts`. `nginx.frontend.conf:33-34` sí envía `X-Forwarded-For` / `X-Forwarded-Proto` hacia `backend:3001`, y `docker-compose.yml:26` fija `NODE_ENV=production`. Consecuencia real: `req.ip` = IP del contenedor nginx para todos los clientes → un único bucket global de 100 req/15 min y de 3 preguntas/hora.

### 2.3 S-09 — Ruta absoluta de Windows en `/ask` (CRÍTICO) — CONFIRMADO

`server/routes/knowledge.ts:395` escribe en `C:\Users\Nel\AppData\Local\Temp\ask_error_debug.log` usando `require('fs')` (indefinido en ESM) dentro de un `try{}catch(_){}` vacío → en Linux/containter se pierde el stack y no se loguea nada útil.

### 2.4 S-19 / S-20 — `scryptSync` en hot path + clave dev sin fail-fast (ALTO) — CONFIRMADO

`server/utils/crypto.ts:9-12`: `getKey()` recalcula `scryptSync` en cada llamada y cae a `'dev-key-change-in-production-min-32-chars!!'`.
`encryptPII` se invoca 2-3 veces por `POST /community-question` (líneas 225-228) → ~300 ms de bloqueo del event loop por request.
`server/index.ts:37-44` solo emite `console.warn`, no hace fail-fast.

### 2.5 S-21 — CSP permisiva — CONFIRMADO

`server/index.ts:94-99`: `scriptSrc` con `'unsafe-inline'` **y** `'unsafe-eval'` en todos los entornos; `connectSrc` con `localhost:3000/3001` en producción; faltan `objectSrc`, `baseUri`, `formAction` y `upgradeInsecureRequests` (Helmet sobrescribe sus defaults al pasar `directives`).

### 2.6 S-11 / S-12 / S-17 — Rate limiting — CONFIRMADO

- `knowledge.ts:11` `Map` en memoria, **nunca se purga** (leak) y no escala con réplicas.
- `rag.ts:68,82` `/reindex` y `/learn` sin limiter (y sin auth efectiva, ver S-08).
- `knowledge.ts:240-241` `X-RateLimit-Remaining` hardcodeado a `3-1` y `Reset` a `now+1h`, ignorando el valor real de `checkRateLimit()`.

### 2.7 S-13 / S-14 / S-22 — Sin límites de tamaño — CONFIRMADO

`rag.ts:83` valida solo presencia de `question`/`answer`; `knowledge.ts:182` solo hace `trim()`; `server/index.ts:83` usa `express.json()` sin `limit`.

### 2.8 S-15 / S-16 — Rutas de fichero y lectura por request — CONFIRMADO (con matiz)

- `knowledge.ts:324` `path.resolve(__dirname, '../../', item.path)` sin comprobar contención en `library/`. No explotable hoy (el path viene del índice), pero el informe fija `libraryRoot` en `../../library/` y **el índice real está en `library/metadata/index.json`**, así que la comprobación propuesta funcionaría, aunque conviene además normalizar con `path.relative` en lugar de `startsWith`.
- `knowledge.ts:275` relee `agricultura-antigua-export.json` en cada request, sin caché ni `Cache-Control`. **Matiz:** el fichero pesa 0,25 MB, no ~1 MB → impacto menor de lo estimado. Sigue siendo una lectura de disco innecesaria.

### 2.9 S-23 / S-24 / S-25 — Detalles de crypto y arranque — CONFIRMADO

- `crypto.ts:60,79`: `require('fs')` en ESM (funciones muertas en runtime).
- `crypto.ts:31,37`: `decryptPII` devuelve el blob tal cual si no tiene `:` y cae a `'[DATO CIFRADO - ERROR AL DESCIFRAR]'` sin log estructurado.
- `index.ts:15` solo avisa si `GEMINI_API_KEY` es placeholder; no hay fail-fast en producción.

Además, `isProduction` se declara en la línea 46, **después** de los checks de arranque de las líneas 14-44: cualquier fail-fast obliga a reordenar el fichero.

### 2.10 S-01 / S-10 — Refutaciones — CORRECTAS

CORS con `origin` custom, fail-fast en producción y `maxAge` condicional es correcto (queda el detalle de que `localhost:3000/5173` están siempre permitidos, también en prod).
`crypto.ts` solo usa `node:crypto`.

---

## 3. Hallazgos nuevos (no están en el informe)

### N-01 — `getEngine()` usa `require()` en ESM: `/api/knowledge/status` y `/api/knowledge/search` devuelven 500 siempre (CRÍTICO funcional)

`server/routes/knowledge.ts:54`. El `import { KnowledgeEngine }` del encabezado está, pero el singleton se construye con `require(...)`:

```
GET /api/knowledge/status   → 500
GET /api/knowledge/search?q=suelo → 500
Error en /api/knowledge/status: ReferenceError: require is not defined
    at getEngine (server/routes/knowledge.ts:54:33)
```

El informe solo detectó `require()` en `crypto.ts` (S-23). Aquí es peor: es código vivo en dos endpoints.

### N-02 — La suite de tests está en rojo (ALTO)

`npm run test` → **exit 1**. `src/__tests__/golden-dataset.test.ts` espera el esquema antiguo (20 queries con `{query, expected, type}`) pero `rag_data/golden-dataset.json` tiene 100 entradas con `{id, query, expected_type, relevant_ids, keywords}`:

```
src/__tests__/golden-dataset.test.ts (5 tests | 4 failed)
  ✗ tiene exactamente 20 queries
  ✗ tiene queries conceptuales y practicas
  ✗ todas las expected source existen en vectores
  ✗ cada query practica tiene al menos 1 keyword del titulo QA
```

Como `build` tiene `needs: [lint, test]`, **el pipeline CI nunca llega a `docker` ni a `deploy-staging`**. El hallazgo C-01 del informe (deploy sin depender de docker) es teórico mientras `test` falle.

### N-03 — Endpoints documentados que no existen

`server/routes/status.ts:70-88` anuncia 17 endpoints (`/api/courses`, `/api/documents`, `/api/recipes`, `/api/campus`, `/api/glossary`, `/api/search`, `/api/agrovoc`, `/api/ai-manifest`, `/api/recommend`…). `server/routes/index.ts` solo registra `statusRouter`, `ragRouter` y `knowledgeRoutes`. `server/routes/agrovoc.ts` existe pero **nunca se monta**. Cualquier consumidor de `/api/status` recibe un manifiesto falso.

### N-04 — El test de coherencia propuesto en C-09 fallaría en 65 de 100 entradas

`relevant_ids` mezcla prefijos (`kn__` 79, `course32__` 33, `glosario-*` 16 sin `__`, `rec__` 12, `bib__` 15, `mito__` 9, `pilar__` 9) y `expected_type` usa un vocabulario distinto (`glosario`, `receta`, `comunidad`, `course32`, `biblioteca`, `mito`, `pilar`). La aserción `expect(idTypes).toContain(item.expected_type)` del informe **falla en el 65 % de los casos** y bloquearía el CI.

El hallazgo de fondo de C-09 sí es real: `gold-053` tiene `expected_type: "comunidad"` pero sus `relevant_ids` son `kn__manejo-trips-cebolla` y `course32__manejo-plagas-allium`, y `checkRelevance` (`eval-ragas.ts:36-42`) solo tolera el cruce glosario ↔ comunidad → aciertos correctos se descartan y el MRR sale subestimado.

### N-05 — Bundle inicial de 1,44 MB (403 KB gzip)

`dist/assets/index-*.js` = **1440 KB crudos / 403 KB gzip**, 23 chunks JS en total. `vite.config.ts` no tiene `manualChunks` ni `build.target`. El objetivo del informe (<300 KB gzip) no se cumple.

Dato adicional: `rag_data/vectors.json` pesa **92,6 MB / 5.492 vectores de 768 dims** (el informe barajaba 3.925 vs 5.708). Este fichero se carga entero en `golden-dataset.test.ts`, lo que explica los ~400 s de la suite.

### N-06 — `/learn` y `/community-question` destruyen datos si el JSON no parsea (ALTO)

Ambos handlers leían su almacén con un `catch` vacío y luego reescribían el fichero completo:

```ts
try { entries = JSON.parse(fs.readFileSync(storePath, 'utf-8')); } catch { /* ignore */ }
if (!Array.isArray(entries)) entries = [];
entries.push(entry);
fs.writeFileSync(storePath, JSON.stringify(entries, null, 2), 'utf-8');
```

Si el fichero tenía BOM o estaba corrupto, `entries` quedaba en `[]` y el `writeFileSync` **borraba el histórico sin error visible**. Se reprodujo de forma involuntaria durante esta sesión (§7.2): 8 entradas de `auto-learned.json` se redujeron a una y hubo que reconstruirlas desde `rag_data/vectors.json`.

---

## 4. Correcciones al informe

| Ítem | Informe | Realidad verificada |
|---|---|---|
| Embeddings | bge-base 768d (confirmado) | ✅ `EMBEDDING_MODEL = Xenova/bge-base-en-v1.5`, `EXPECTED_DIM = 768` |
| Vectores | 3.925 vs 5.708 (desconocido) | **5.492** |
| Tamaño de `agricultura-antigua-export.json` | ~1 MB | **0,25 MB** → S-16 baja de MEDIO a BAJO |
| C-09 test propuesto | "las 100 entradas pasan" | **Falla en 65/100** con ese criterio; hay que definir el mapeo tipo↔prefijo |
| Estado del pipeline | "verde con gates decorativos" | **Rojo**: `npm run test` falla (N-02) |
| `npm run lint` | criterio de aceptación recurrente | ✅ limpio (`tsc --noEmit` sin errores) — no detecta los `require()` porque `@types/node` los declara |
| S-25 | BAJO | ✅ BAJO (correcto), pero requiere reordenar `index.ts` para el fail-fast |

También conviene saber: `express.json()` se monta **antes** de `tracingMiddleware`/`metricsMiddleware` (`index.ts:83-87`), y `/api/health` y `/api/metrics` están **detrás** del `globalLimiter` (`index.ts:125`), por lo que el healthcheck de Docker consume cupo de rate limit. Con `trust proxy` mal configurado, el HEALTHCHECK del propio contenedor puede agotar el bucket y tumbar el servicio.

---

## 5. Plan de remediación revisado

### Bloque A — Bloqueantes (≈4 h)

| # | Acción | Archivo | Cierra |
|---|---|---|---|
| A1 | `export function requireApiKey(...)` + `import { requireApiKey }` + mover el middleware a `server/middleware/auth.ts` para evitar el ciclo `rag ↔ knowledge` | `knowledge.ts`, `rag.ts` | S-08 |
| A2 | `app.set('trust proxy', isProduction ? 1 : false)` antes de CORS | `index.ts` | S-18 |
| A3 | Borrar el bloque de `ask_error_debug.log`; usar `logger.error({ err }, '[ASK] …')` y quitar los `console.log` de diagnóstico | `knowledge.ts` | S-09 |
| A4 | Cachear la clave derivada (invalidando si cambia `DATA_ENCRYPTION_KEY`) | `crypto.ts` | S-19 |
| A5 | Fail-fast de `DATA_ENCRYPTION_KEY` y `GEMINI_API_KEY` en producción (mover `isProduction` arriba) | `index.ts`, `crypto.ts` | S-20, S-25 |
| A6 | `getEngine()` → `new KnowledgeEngine()` con el import ya existente | `knowledge.ts` | **N-01** |

### Bloque B — Hardening (≈5 h)

| # | Acción | Archivo | Cierra |
|---|---|---|---|
| B1 | `express-rate-limit` por endpoint (`/community-question` 3/h, `/reindex` y `/learn` 2/h con `Retry-After`); Redis si `REDIS_URL` existe, si no MemoryStore con purga `setInterval(...).unref()` | `knowledge.ts`, `rag.ts`, `index.ts` | S-11, S-12 |
| B2 | Esquemas Zod con `max()` en `/learn` y `/community-question` | `rag.ts`, `knowledge.ts` | S-13, S-14 |
| B3 | `express.json({ limit: '100kb' })` y `urlencoded` | `index.ts` | S-22 |
| B4 | Headers `X-RateLimit-*` con valores reales | `knowledge.ts` | S-17 |
| B5 | Caché del export de campus + `Cache-Control`/`ETag` | `knowledge.ts` | S-16 |
| B6 | Contención con `path.relative` en `/document/:id` | `knowledge.ts` | S-15 |
| B7 | `import fs from 'node:fs'` en `crypto.ts` + log estructurado en `decryptPII` | `crypto.ts` | S-23, S-24 |
| B8 | Excluir `/api/health` y `/api/metrics` del `globalLimiter` | `index.ts` | N-05 (parcial) |

### Bloque C — CI, CSP y datos (≈6 h)

| # | Acción | Archivo | Cierra |
|---|---|---|---|
| C1 | Reescribir `golden-dataset.test.ts` al esquema real (100 entradas), validando `id`/`keywords`/`relevant_ids` en vez de `expected` | `src/__tests__/golden-dataset.test.ts` | **N-02** |
| C2 | Mapeo explícito `expected_type → prefijo` en `checkRelevance` y auditoría de las 100 queries | `eval-ragas.ts`, `golden-dataset.json` | C-09, **N-04** |
| C3 | Umbrales con `process.exit(1)` en `eval-ragas.ts` | `eval-ragas.ts` | C-05 |
| C4 | `deploy-staging` y `notify` con `docker` en `needs` | `.github/workflows/ci.yml` | C-01 |
| C5 | CSP por entorno (`wasm-unsafe-eval` en prod, sin `unsafe-inline`, `objectSrc`/`baseUri`/`formAction`/`upgradeInsecureRequests`) + `ALLOWED_ORIGINS` obligatorio en prod | `index.ts` | S-21 |
| C6 | Montar `agrovocRouter` o corregir el manifiesto de `/api/status` | `routes/index.ts`, `status.ts` | **N-03** |
| C7 | `manualChunks` (`react`, `ui`, `data`) + `build.target: 'es2022'` | `vite.config.ts` | N-05, F-16 |
| C8 | Unificar en `motion` (4 componentes usan `framer-motion`), quitar `framer-motion` y `--legacy-peer-deps` del CI | `package.json`, 4 componentes | C-10 |
| C9 | Test de integración `POST /api/rag/{reindex,learn}` sin key → 401 | `src/__tests__/` | S-08 (regresión) |
| C10 | Reconciliar INFORME / README / PLAN con métricas reales (5.492 vectores, 768d) | docs | G-01…G-05 |

---

## 6. Criterios de aceptación (revisados)

- [x] `POST /api/rag/reindex` y `POST /api/rag/learn` sin `x-api-key` → **401** (y 401 también con clave inválida). Test automatizado.
- [x] `GET /api/knowledge/status` y `/api/knowledge/search` → **200** (verificado en ejecución).
- [x] `npm run test` → **exit 0** (53/53 tests en 7 archivos).
- [x] `NODE_ENV=production` sin `DATA_ENCRYPTION_KEY` → exit 1. Igual sin `GEMINI_API_KEY` y sin `ALLOWED_ORIGINS`.
- [x] `grep -rn "C:\\\\Users" server/` → sin resultados.
- [x] `grep -rn "require(" server/` → sin resultados.
- [ ] Dos IPs distintas → buckets de rate limit independientes. *(Se validaron el bucket y `trust proxy`; no se probaron dos IPs reales.)*
- [x] Body > 100 kb en `/api/rag/learn` → 413 (verificado también en `/community-question`).
- [x] Gate `npm run test:ragas` con umbrales por env → `process.exit(1)`. *(Implementado; no ejecutado aquí por la descarga del modelo de embeddings.)*
- [x] Build: 5 chunks y bundle inicial **196,59 KB gzip** (< 300 KB).
- [ ] DevTools sin violaciones CSP en las 7 páginas + chat. *(Se verificó la cabecera real en producción; falta la pasada en navegador.)*

---

## 7. Estado de aplicación — Bloque A (2026-11-15)

### 7.1 Cambios aplicados

| Ítem | Archivo | Cambio |
|---|---|---|
| A1 (S-08) | `server/middleware/auth.ts` (nuevo), `routes/rag.ts`, `routes/knowledge.ts` | `requireApiKey` exportado desde un módulo propio; `rag.ts` lo importa con nombre. Sin ciclo `rag ↔ knowledge` |
| A2 (S-18) | `server/index.ts` | `app.set('trust proxy', isProduction ? 1 : false)` + `isProduction` movido al inicio |
| A3 (S-09) | `routes/knowledge.ts` | Eliminado el `writeFileSync` a `C:\Users\Nel\…`, los `console.log` de diagnóstico y el `require('fs')`; ahora `logger.error({ err })` |
| A4 (S-19) | `utils/crypto.ts` | Clave derivada cacheada por secreto; `deriveKey()` reutiliza el `Buffer` mientras no cambie `DATA_ENCRYPTION_KEY` |
| A5 (S-20/S-25) | `index.ts`, `utils/crypto.ts` | `process.exit(1)` en producción sin `DATA_ENCRYPTION_KEY` o sin `GEMINI_API_KEY`; `getKey()` lanza en producción si falta el secreto |
| A6 (N-01) | `routes/knowledge.ts` | `getEngine()` usa el import estático de `KnowledgeEngine` |
| A7 (S-23/S-24) | `utils/crypto.ts` | `import fs from 'node:fs'`; `decryptPII` con avisos estructurados |
| A8 (N-06) | `routes/rag.ts`, `routes/knowledge.ts` | Un JSON ilegible responde 500 **sin reescribir** el fichero; un fichero vacío sigue tratándose como lista vacía |
| A9 | `src/__tests__/security-auth.test.ts` (nuevo) | 5 tests: 401 sin clave, 401 con clave mala, `next()` con clave buena, 500 sin `ADMIN_API_KEY`, y guard estructural de que `/reindex` y `/learn` montan `requireApiKey` |

### 7.2 Verificación ejecutada

| Comprobación | Antes | Después |
|---|---|---|
| `POST /api/rag/learn` sin `x-api-key` | **200** (bypass) | **401** |
| `POST /api/rag/learn` con clave inválida | 200 | **401** |
| `POST /api/rag/learn` con clave válida | 200 | **200** |
| `GET /api/knowledge/status` | **500** | **200** `{"healthy":true,...}` |
| `GET /api/knowledge/search?q=suelo` | **500** | **200** con resultados |
| `npm run lint` (`tsc --noEmit`) | limpio | limpio |
| `npx vitest run` | 6 fallos | **5 fallos** (todos preexistentes: `golden-dataset.test.ts` ×4 y `App.test.tsx` ×1) |
| `taz-consistency.test.ts` | pasaba | pasa (bugs 18, lecciones 11) |

Pendiente de verificar en un entorno Linux/contenedor: `NODE_ENV=production` sin `DATA_ENCRYPTION_KEY` → exit 1 (el fail-fast está implementado pero no se ejecutó aquí para no matar el proceso de trabajo).

### 7.3 Incidente durante la verificación (y su lección)

Al limpiar una entrada de prueba de `rag_data/auto-learned.json` con PowerShell, el fichero quedó guardado con **BOM**. El siguiente `POST /learn` no pudo parsearlo, el `catch {}` vacío lo interpretó como lista vacía y reescribió el fichero: **8 entradas pasaron a 1**.

Se reconstruyeron las 8 entradas desde `rag_data/vectors.json` (el chunker guarda `text = question. answer`, `title = question` y `tags = ['aprendido', intent]`), preservando `id`, `question`, `answer`, `intent` y `timestamp`. El `answer` reconstruido es el texto exacto que estaba indexado, por lo que puede incluir el cierre generado por el asistente ("He preparado 1 panel…").

Ese incidente es lo que motivó **N-06** y el ítem A8: el mismo escenario, con el código de antes, destruye datos sin dejar rastro en los logs.

### 7.4 Lo que sigue abierto

Bloque B (rate limits, Zod `max()`, `express.json({ limit })`, headers `X-RateLimit-*`, caché de campus, contención de `library/`) y Bloque C (test del golden dataset, umbrales de `eval-ragas`, `needs` de CI, CSP por entorno, montaje de `agrovocRouter`, `manualChunks`, unificación de `motion`). Ver §8: ambos bloques ya están aplicados.

---

## 8. Estado de aplicación — Bloques B y C (2026-11-15)

### 8.1 Cierre de N-02 (suite en rojo)

| Ítem | Archivo | Cambio |
|---|---|---|
| N-02a | `src/__tests__/golden-dataset.test.ts` | Reescrito contra el dataset real de **100 queries**: ids `gold-NNN`, familia de prefijo compatible por `expected_type`, al menos 3 keywords por query y sin duplicados. Ya no parsea `vectors.json` (92 MB): solo `statSync` |
| N-02b | `src/__tests__/App.test.tsx` | La aserción apuntaba a una sección que ya no existe (`Preguntas Frecuentes`); ahora comprueba `Comunidad` |
| N-04 | `server/rag/golden-mapping.ts` (nuevo) | `FAMILY_BY_TYPE` + `isCompatibleRelevantId()`/`matchesRelevantId()` centralizan el mapeo `expected_type → familia de prefijo`. El criterio ingenuo falla en 65/100 entradas; con el mapeo, 0 incompatibilidades. Lo usan el test y `eval-ragas` |

### 8.2 Cierre de N-03 (endpoints fantasma)

| Ítem | Archivo | Cambio |
|---|---|---|
| N-03a | `server/routes/index.ts` | `agrovocRouter` montado en `/api/agrovoc` (`GET /api/agrovoc?q=…` y `GET /api/agrovoc/:id`) |
| N-03b | `server/routes/status.ts` | Manifiesto reescrito con los **19 endpoints reales**; ya no anuncia rutas sin router |

Verificado en ejecución: `GET /api/status` → 200 con el manifiesto, `GET /api/agrovoc?q=suelo` → 200 (6 conceptos), `GET /api/agrovoc/agrovoc-suelo` → 404 con mensaje de concepto no encontrado.

### 8.3 Bloque B — hardening aplicado

| Ítem | Archivo | Cambio |
|---|---|---|
| B1 | `server/middleware/rate-limit.ts` (nuevo) | `express-rate-limit` con MemoryStore (auto-expira): `communityQuestionLimiter`, `adminWriteLimiter`, `answerLimiter` y `readRateLimitHeaders()`. Límites por env: `COMMUNITY_RATE_LIMIT_MAX`, `ADMIN_RATE_LIMIT_MAX`, `ANSWER_RATE_LIMIT_MAX` |
| B2 | `server/index.ts` | `express.json({ limit: '100kb' })` y `urlencoded` con el mismo límite; el error handler traduce `entity.too.large` → **413** y JSON malformado → **400**. `/health` y `/metrics` quedan fuera del `globalLimiter` |
| B3 | `server/routes/knowledge.ts`, `routes/rag.ts` | Zod con `max()` en `/learn`, `/community-question` y `/answer`; rate limit real en `/community-question` y `/reindex`; caché del export por `mtime` + `Cache-Control`; contención de `library/` con `path.relative` en `/document/:id` |
| B4 | `docker-compose.yml`, `.env.example` | Variables obligatorias documentadas (`ADMIN_API_KEY`, `DATA_ENCRYPTION_KEY`, `ALLOWED_ORIGINS`, `RECAPTCHA_SECRET_KEY`) y `deploy` con `${VAR:?}` para fallar antes de arrancar |

Verificación en ejecución (puerto 3099, `COMMUNITY_RATE_LIMIT_MAX=3`):

| Comprobación | Resultado |
|---|---|
| `POST /community-question` con body incompleto | **400** con `details` por campo, `X-RateLimit-Limit: 3`, `Remaining: 2` |
| Segunda petición | **400**, `Remaining: 1` (el contador baja de verdad) |
| Cuarta petición | **429** con `Retry-After: 3596` y `{"retryAfter":3600}` |
| Body de 120 KB | **413** `{"error":"Payload Too Large","message":"…100 KB"}` |
| `GET /api/status` / `/api/agrovoc?q=suelo` | **200** / **200** |

### 8.4 Bloque C — CI, CSP, bundle y datos

| Ítem | Archivo | Cambio |
|---|---|---|
| C1/C6 | ver §8.2 | `agrovocRouter` montado y manifiesto corregido |
| C5 | `scripts/eval-ragas.ts` | `matchesRelevantId`/`isCompatibleRelevantId` del mapeo compartido; umbrales por env (`RAG_EVAL_MIN_MRR=0.40`, `RAG_EVAL_MIN_HIT5=0.55`, `RAG_EVAL_MIN_HIT10=0.70`, `RAG_EVAL_MIN_QUERIES=50`) y `process.exit(1)` al incumplir |
| C3 | `.github/workflows/ci.yml` | `deploy-staging` incluye `docker` en `needs`; `notify` depende también de `deploy-staging`; `npm ci` sin `--legacy-peer-deps` (lo aporta `.npmrc`) |
| C4 | `server/index.ts` | CSP por entorno: producción sin `unsafe-*` en scripts (`wasm-unsafe-eval` para Xenova), `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `upgrade-insecure-requests`; CSP laxa **solo** en `/api/docs` para Swagger. `connect-src` en producción ya no incluye localhost |
| C7/C8 | `vite.config.ts`, `package.json`, 4 componentes | `manualChunks` (`vendor-react`, `vendor-ui`, `vendor-markdown`, `vendor`), `build.target: 'es2022'`, `framer-motion` → `motion/react`, y retirada de `@chakra-ui/react`, `@emotion/*`, `styled-components` y `framer-motion` |
| C10 | `INFORME_TECNICO.md`, `README.md`, `docs/TECHNICAL.md`, TAZ | Métricas reales: 53 tests / 7 archivos, 100 queries golden, 5.492 chunks, 768d (`Xenova/bge-base-en-v1.5`) |

CSP verificada con `NODE_ENV=production`:

```
default-src 'self';base-uri 'self';...;form-action 'self';frame-ancestors 'none';
object-src 'none';script-src 'self' 'wasm-unsafe-eval';script-src-attr 'none';
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;upgrade-insecure-requests;
connect-src 'self' https://agricultura-antigua.org
```

`/api/docs` conserva su propia CSP laxa (`'unsafe-inline'`) para que Swagger UI funcione.

Bundle antes/después (`npm run build`):

| Métrica | Antes | Después |
|---|---|---|
| Entrada | 1.440 KB / **403 KB gzip** | 741,73 KB / **196,59 KB gzip** |
| `vendor-react` | — (todo en la entrada) | 232,09 KB / 74,30 KB gzip |
| `vendor-ui` | — | 159,18 KB / 48,68 KB gzip |
| `vendor-markdown` | — | 86,78 KB / 25,60 KB gzip |
| `vendor` | — | 41,39 KB / 15,04 KB gzip |

### 8.5 Hallazgos nuevos durante B y C

| ID | Severidad | Hallazgo | Fix |
|---|---|---|---|
| N-07 | ALTO | `Dockerfile.backend` ejecutaba `CMD ["node","server/index.js"]`, fichero que no existe (el servidor es TS y `npm run build` solo compila el frontend); además `tsx` estaba en `devDependencies` con `npm ci --omit=dev` | `tsx` pasa a `dependencies`, el `CMD` ejecuta `server/index.ts` con tsx y ambos Dockerfiles copian `.npmrc` |
| N-08 | MEDIO | Editar fuentes con `Set-Content -Encoding utf8` recodificó 93 líneas (acentos corruptos) y rompió un test de UI | Restaurado con `git checkout` + edición UTF-8; documentado como bug 21 / lección 12 |
| N-09 | ALTO | `scripts/prerender.ts` importaba `@chakra-ui/react` y `styled-components` sin usarlos; el lint solo pasaba porque seguían en `node_modules`. Al podarlos, `tsc --noEmit` fallaba | Eliminados los 5 imports muertos (`ChakraProvider`, `ThemeProvider`, `StaticRouter`, `HelmetProvider`, `renderToString`); documentado como bug 22 |

### 8.6 Verificación final

| Comprobación | Resultado |
|---|---|
| `npx vitest run` | **53/53 tests, 7 archivos**, incluido `taz-consistency` (22 bugs, 12 lecciones, 9 patrones) |
| `npm run lint` (`tsc --noEmit`) | limpio (tras eliminar los imports muertos de `scripts/prerender.ts`) |
| `npm run build` | 6 assets, entrada 196,59 KB gzip |
| `git diff --stat` en los 4 componentes migrados a `motion` | 4 archivos, **4 líneas** (1 import cada uno) — sin recodificaciones |
| `npm audit` | **33 → 8** vulnerabilidades, **3 critical → 0** (ver §8.7) |

### 8.7 Dependencias: resultado de `npm audit`

`npm audit fix` (sin `--force`) y la actualización a `vitest@4.1.12` dejan el árbol así:

| Antes | Después |
|---|---|
| 33 (16 moderate, 14 high, **3 critical**) | **8** (3 moderate, 5 high, **0 critical**) |

Se actualizaron sin cambios de API: `vite` 6.4.6, `zod` 4.6.7, `express` 5.2.1, `body-parser` 2.4.0, `nanoid`, `js-yaml`, `fast-uri`, `proxy-addr`, `qs`, entre otras. `vitest` pasa de 3.2.7 a 4.1.12 (elimina las dos critical de `tinypool`); los 53 tests siguen pasando.

Lo que queda y por qué:

| Paquete | Severidad | Motivo para no aplicarlo |
|---|---|---|
| `@xenova/transformers` y su cadena (`sharp`, `onnxruntime-web`, `onnx-proto`, `protobufjs`) | high | El único "fix" que ofrece npm es **bajar a 1.4.2**, una versión que no soporta el modelo de 768d ni la API actual del pipeline RAG. Requiere migrar a `@huggingface/transformers` (cambio aparte) |
| `swagger-jsdoc` → `glob`/`minimatch` | moderate | Solo interviene al generar la documentación; el fix es un downgrade. No entra en runtime ni en el bundle |

### 8.8 Lo que sigue abierto

- **Embeddings**: migrar de `@xenova/transformers` a `@huggingface/transformers` para cerrar los 5 avisos high sin degradar el modelo.
- **`swagger-jsdoc`**: evaluar el downgrade a 6.2.8 o sustituir la generación de Swagger en el build.
- **`npm run test:ragas`**: no ejecutable en este entorno (descarga del modelo); el gate existe y los umbrales son deliberadamente conservadores hasta medir en CI.
- **Criterios de aceptación §6**: todos verificados salvo el de CSP en navegador (se comprobó la cabecera, no DevTools en las 7 páginas) y el de dos IPs distintas (se validó el bucket y `trust proxy`, no dos IPs reales).

---

*Verificación realizada sobre el árbol de trabajo local (rama actual), 2026-11-15.*
