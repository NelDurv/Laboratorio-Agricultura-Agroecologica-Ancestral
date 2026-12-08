# ADR-008: Accessibility Toolbar Inline (UX)

## Contexto
El botón de accesibilidad era un widget fijo flotante (bottom-left), descoordinado con la UI principal. Solicitud de usuario: mover junto a "Mostrar asistente" (top-right).

## Decisión
Añadir prop `inline` al componente `AccessibilityToolbar` que renderiza botón inline (mismo estilo que chat toggle) con dropdown hacia abajo. Integrado en ambos layouts (OldLayout + NewLayout).

## Consecuencias
- ✅ Consistencia visual con botón "Mostrar asistente"
- ✅ Accesibilidad mejorada (teclado, screen readers)
- ✅ Mismo comportamiento en ambos layouts
- ✅ Funcionalidad completa: modo oscuro/claro, tamaño fuente, subrayar enlaces, reset
- ✅ Sin cambios en lógica de negocio

## Estado
Superado en la Etapa 2 (2026-11-17). La prop `inline` nunca llegó a implementarse y el dropdown de `Navbar` duplicaba el control. La solución final es **una sola** `AccessibilityToolbar` fija (bottom-left) montada en `Layout`, con el estado en `UIContext` (tema, fuente y subrayado) y las mismas garantías de teclado (`aria-expanded`, Escape, clic fuera). Ver `D-012` y `P-010` en TAZ.