/**
 * Puente mínimo entre el motor de decisión (módulos sin contexto React) y la
 * interfaz. Mantiene el acceso a `window` en un solo lugar y permite retirar
 * el puente cuando el proveedor se desmonta.
 */
export type OpenResourceFn = (resourceId: string) => void;

type BridgeHost = Window & { __brainOpenResource?: OpenResourceFn };

function getHost(): BridgeHost | null {
  return typeof window === 'undefined' ? null : (window as BridgeHost);
}

/** Registra el abridor de recursos y devuelve la función de limpieza. */
export function registerOpenResourceBridge(fn: OpenResourceFn): () => void {
  const host = getHost();
  if (!host) return () => {};
  host.__brainOpenResource = fn;
  return () => {
    if (host.__brainOpenResource === fn) delete host.__brainOpenResource;
  };
}

/** Devuelve el abridor registrado o `null` si aún no hay interfaz montada. */
export function getOpenResourceBridge(): OpenResourceFn | null {
  return getHost()?.__brainOpenResource ?? null;
}
