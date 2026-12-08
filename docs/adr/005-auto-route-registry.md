# ADR-005: Registro automático de rutas (Route Registry)

## Contexto
El archivo `server/index.ts` registraba rutas manualmente (12+ imports + app.use). Cada nueva ruta requería editar 2 lugares: import + app.use. DT-05 pendiente desde 2026-07.

## Decisión
Crear `server/routes/index.ts` con array `routes[]` y función `registerRoutes(app)`. Las rutas se definen en un solo lugar.

## Consecuencias
- ✅ Una sola fuente de verdad para rutas
- ✅ Agregar ruta = 1 línea en array
- ✅ Eliminados 12+ imports manuales en server/index.ts
- ✅ Type-safe con `routes` const array
- ✅ Compatibilidad hacia atrás (re-exports)

## Estado
Completado v2.4.0 (2026-08-29)