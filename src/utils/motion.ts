/**
 * Preferencias de movimiento (F-09).
 *
 * `prefers-reduced-motion` se ignoraba en los cuatro scrolls suaves de la app:
 * quien pide reducir animaciones seguía recibiendo desplazamientos animados.
 * Centralizar la decisión evita repetir `matchMedia` (y permite probarlo).
 */

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** `behavior` listo para `scrollTo`/`scrollIntoView`. */
export function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? 'auto' : 'smooth';
}
