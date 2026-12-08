import fs from 'fs';

/**
 * Rotación de logs por tamaño (D-12).
 *
 * `LOG_DIR` se creaba en `logger.ts` pero Pino escribía solo a stdout: el
 * directorio quedaba vacío. Ahora la escritura a archivo es opt-in con
 * `LOG_FILE` y, al arrancar, si el archivo supera `LOG_MAX_BYTES` (5 MB por
 * defecto) se renombra con marca de tiempo antes de abrirlo.
 */

export const DEFAULT_LOG_MAX_BYTES = 5 * 1024 * 1024;

export interface RotationDeps {
  statSync: (filePath: string) => { size: number };
  renameSync: (from: string, to: string) => void;
}

/**
 * Renombra `filePath` si alcanzó `maxBytes`. Devuelve la ruta rotada o `null`
 * si no hizo falta (o si el archivo no existe / no se puede tocar).
 */
export function rotateLogFile(
  filePath: string,
  maxBytes: number = DEFAULT_LOG_MAX_BYTES,
  deps: RotationDeps = fs,
): string | null {
  const limit = Number.isFinite(maxBytes) && maxBytes > 0 ? maxBytes : DEFAULT_LOG_MAX_BYTES;

  try {
    const { size } = deps.statSync(filePath);
    if (size < limit) return null;

    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const rotated = `${filePath}.${stamp}`;
    deps.renameSync(filePath, rotated);
    return rotated;
  } catch {
    return null;
  }
}

/** Lee `LOG_MAX_BYTES` como entero positivo; si no es válido usa el default. */
export function readLogMaxBytes(raw: string | undefined): number {
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : DEFAULT_LOG_MAX_BYTES;
}
