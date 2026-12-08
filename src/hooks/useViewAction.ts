import { useEffect } from 'react';
import { useBrain } from '../contexts/BrainContext';
import type { ViewAction } from '../contexts/BrainContext';

/**
 * Hook para escuchar y responder a acciones de vista específicas
 * @param actionType - Tipo de acción a escuchar (ej: 'biblioteca-filter')
 * @param handler - Función que maneja la acción
 */
export function useViewAction(
  actionType: ViewAction['type'],
  handler: (action: ViewAction) => void
): void {
  const { viewAction, clearViewAction } = useBrain();

  useEffect(() => {
    if (viewAction && viewAction.type === actionType) {
      handler(viewAction);
      clearViewAction();
    }
  }, [viewAction, actionType, handler, clearViewAction]);
}