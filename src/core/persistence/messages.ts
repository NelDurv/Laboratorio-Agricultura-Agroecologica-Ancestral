export interface StoredMessageLike {
  id: string;
  role: 'user' | 'assistant' | 'system';
}

/** Tope de mensajes que se conservan en memoria y en localStorage. */
export const MAX_STORED_MESSAGES = 60;

/**
 * Recorta el historial conservando el mensaje de bienvenida (primer `system`)
 * y los últimos `max - 1` mensajes. Devuelve la misma referencia si no hace falta.
 */
export function trimMessages<T extends StoredMessageLike>(
  messages: T[],
  max: number = MAX_STORED_MESSAGES,
): T[] {
  if (max <= 0) return [];
  if (messages.length <= max) return messages;

  const systemIndex = messages.findIndex(m => m.role === 'system');
  const welcome = systemIndex >= 0 ? messages[systemIndex] : null;
  const rest = systemIndex >= 0
    ? messages.filter((_, index) => index !== systemIndex)
    : messages;

  const room = welcome ? max - 1 : max;
  const kept = room > 0 ? rest.slice(-room) : [];
  return welcome ? [welcome, ...kept] : kept;
}
