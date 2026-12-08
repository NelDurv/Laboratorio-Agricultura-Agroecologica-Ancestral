# Archivo de rescate del glosario Markdown

**Archivo:** `glosario-md-2026-12-01.json`
**Origen:** `library/content/glossary/*.md` antes de F2.5 (2026-12-01)
**Motivo:** conservar las variantes retiradas al regenerar los `.md` desde el canónico.

## Qué contiene

- `canonical`: ruta, `sha256` y número de filas del glosario canónico
  (`library/metadata/glosario-enriquecido-completo.json`).
- `source_files`: los 6 `.md` originales con su `sha256` y número de encabezados.
- `entries`: **1.562 filas** con `file`, `level`, `title`, `canonical_id`,
  `in_canonical`, `retained`, `mode` (`rich`/`plain`), `tags`, `route`,
  `simple`, `tech`, `related` y el `raw` completo de cada entrada.
  - `retained: true` → 1.383 filas que siguen en el canónico y en los `.md`.
  - `retained: false` → **179 filas duplicadas** que la regeneración retiró.

Las 50 entradas ricas de `glosario-cientifico.md` **no se pierden**: sus campos
(`simple_definition`, `technical_definition`, `key_concepts`, `route`) ya viven
en el canónico y el generador las reproduce. El archivo conserva además los
tags que el `.md` antiguo había truncado.

## Cómo revisar

```powershell
node -e "const a=require('./docs/knowledge-architecture/archive/glosario-md-2026-12-01.json'); console.log(a.entries.filter(e=>!e.retained).map(e=>e.title))"
```

## Cómo recargar una variante

El canónico es la única fuente. Para recuperar el texto de una fila retirada:

1. Localiza la entrada en este archivo (`title` + `raw`).
2. Decide si sustituye o complementa la definición canónica.
3. Edita `library/metadata/glosario-enriquecido-completo.json`.
4. Regenera los artefactos derivados:

   ```powershell
   npm run glossary:export   # glosario-completo.json
   npm run glossary:md       # library/content/glossary/*.md
   ```

5. Verifica con `npm run glossary:md:check` y `npm run test:data`.

Para volver al estado anterior a F2.5, los `.md` originales están en el
historial de git (commit anterior a la regeneración) y en este archivo.
