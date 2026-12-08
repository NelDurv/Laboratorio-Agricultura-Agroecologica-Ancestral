/**
 * Lógica pura de reanudación del reindexado por lotes.
 *
 * Se separa del script para poder testearla sin ejecutar `main()` ni tocar
 * ChromaDB. El bug N-36 venía de contar dos veces `progress.processed` al
 * reanudar: aquí se decide una sola vez desde dónde continuar.
 */

export interface ReindexProgress {
  totalChunks: number;
  processed: number;
  batchIndex: number;
  startedAt: string;
}

export interface ResumePlan {
  /** true = continuar desde `startAt`; false = empezar de cero y limpiar la colección. */
  resume: boolean;
  /** Índice del primer chunk pendiente (0 si no se reanuda). */
  startAt: number;
  reason: 'no-progress' | 'ok' | 'corpus-changed' | 'invalid-progress' | 'out-of-range';
}

export function planResume(totalChunks: number, progress: ReindexProgress | null): ResumePlan {
  if (!Number.isInteger(totalChunks) || totalChunks < 0) {
    throw new Error(`totalChunks inválido: ${totalChunks}`);
  }

  if (!progress) {
    return { resume: false, startAt: 0, reason: 'no-progress' };
  }

  const { totalChunks: previousTotal, processed } = progress;

  if (!Number.isInteger(previousTotal) || !Number.isInteger(processed)) {
    return { resume: false, startAt: 0, reason: 'invalid-progress' };
  }

  // Si el corpus cambió entre ejecuciones, reanudar por índice es incorrecto:
  // el chunk N de la ejecución anterior ya no es el chunk N de esta.
  if (previousTotal !== totalChunks) {
    return { resume: false, startAt: 0, reason: 'corpus-changed' };
  }

  if (processed <= 0 || processed > totalChunks) {
    return { resume: false, startAt: 0, reason: 'out-of-range' };
  }

  return { resume: true, startAt: processed, reason: 'ok' };
}
