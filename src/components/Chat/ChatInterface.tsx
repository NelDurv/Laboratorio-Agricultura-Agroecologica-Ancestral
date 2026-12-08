// src/components/Chat/ChatInterface.tsx
import React, { useState, useRef, useEffect } from 'react';
import { useAssistant } from '../../ui/useAssistant';
import { scrollBehavior } from '../../utils/motion';

export function ChatInterface() {
  const { messages, isLoading, sendMessage } = useAssistant();
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll al último mensaje
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: scrollBehavior() });
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    
    sendMessage(input);
    setInput('');
  };

  return (
    <div className="flex flex-col h-[600px] bg-white rounded-lg shadow-lg border border-gray-200">
      {/* Área de mensajes */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center text-gray-500 mt-10">
            <p className="text-lg font-semibold">🌱 Asistente de Laboratorio Respaldo Terra</p>
            <p className="text-sm">Pregúntame sobre suelos, biofertilizantes, cursos o recetas.</p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[80%] rounded-lg p-3 ${
                msg.role === 'user'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-900'
              }`}
            >
              {/* Renderizar contenido con saltos de línea básicos */}
              <div className="whitespace-pre-wrap text-sm">
                {msg.content}
              </div>
              
              {/* Mostrar fuentes si es un mensaje del asistente */}
              {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                <div className="mt-3 pt-2 border-t border-gray-300">
                  <p className="text-xs font-semibold text-gray-600 mb-1">Fuentes consultadas:</p>
                  <ul className="text-xs space-y-1">
                    {msg.sources.slice(0, 3).map((source, idx) => (
                      <li key={idx} className="flex items-center gap-1">
                        <span className="text-blue-600">📄</span>
                        <span className="truncate">{source.title}</span>
                        <span className="text-gray-400">({source.metadata.source})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        ))}
        
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-gray-100 rounded-lg p-3 text-sm text-gray-500 animate-pulse">
              Pensando...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="p-4 border-t border-gray-200 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escribe tu pregunta sobre agricultura..."
          className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
          disabled={isLoading}
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
        >
          Enviar
        </button>
      </form>
    </div>
  );
}
