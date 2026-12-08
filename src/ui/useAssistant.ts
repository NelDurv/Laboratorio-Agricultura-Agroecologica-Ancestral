// src/ui/useAssistant.ts
// Hook que conecta la UI con el API del Knowledge Engine

import { useCallback } from 'react';
import { useUIStore, executeCommand, Message } from './store';

// URL de tu API (ajusta el puerto si es diferente)
const API_URL = 'http://localhost:3001/api/knowledge/ask';

export function useAssistant() {
  const {
    messages,
    isLoading,
    currentSection,
    openPanels,
    activePanel,
    lastResults,
    addMessage,
    setLoading,
    openPanel,
    closePanel,
    clearMessages,
  } = useUIStore();

  const sendMessage = useCallback(async (query: string) => {
    if (!query.trim()) return;

    // 1. Agregar mensaje del usuario
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: Date.now(),
    };
    addMessage(userMessage);
    setLoading(true);

    try {
      // 2. Llamar al endpoint del servidor
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      // 3. Ejecutar comandos en la UI (navegar, abrir paneles, etc.)
      if (data.commands && Array.isArray(data.commands)) {
        for (const command of data.commands) {
          executeCommand(command);
        }
      }

      // 4. Agregar respuesta del asistente
      const assistantMessage: Message = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: data.answer,
        sources: data.sources,
        timestamp: Date.now(),
      };
      addMessage(assistantMessage);

      return data;
    } catch (error) {
      console.error('Error en sendMessage:', error);
      
      const errorMessage: Message = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: 'Lo siento, hubo un error de conexión con el servidor. ¿Podrías intentar de nuevo?',
        timestamp: Date.now(),
      };
      addMessage(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [addMessage, setLoading]);

  const resetConversation = useCallback(() => {
    clearMessages();
  }, [clearMessages]);

  return {
    // Estado
    messages,
    isLoading,
    currentSection,
    openPanels,
    activePanel,
    lastResults,
    
    // Acciones
    sendMessage,
    resetConversation,
    openPanel,
    closePanel,
  };
}
