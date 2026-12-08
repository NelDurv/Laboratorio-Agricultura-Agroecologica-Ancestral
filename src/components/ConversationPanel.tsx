import { memo, useId, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import { Send, ThumbsUp, ThumbsDown, Sparkles, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { isAnswerProfile } from '../../shared/assistant';
import type { AnswerCitation, AnswerProfile, AnswerStatus } from '../../shared/assistant';

interface Suggestion {
  label: string;
  action: string;
  icon?: string;
  payload?: Record<string, string>;
}

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  sources?: AnswerCitation[];
  answerStatus?: AnswerStatus;
  feedback?: 'up' | 'down' | null;
  suggestions?: Suggestion[];
}

interface ConversationPanelProps {
  messages: Message[];
  onSend: (message: string) => void;
  onClear?: () => void;
  onFeedback?: (messageId: string, feedback: 'up' | 'down') => void;
  suggestions?: string[];
  onSuggestionClick?: (suggestion: string) => void;
  onAssistantSuggestionClick?: (suggestion: Suggestion) => void;
  onSourceClick?: (resourceId: string) => void;
  answerProfile?: AnswerProfile;
  onAnswerProfileChange?: (profile: AnswerProfile) => void;
}

// Componente memoizado para cada mensaje
const MessageItem = memo(({ message, onFeedback, onAssistantSuggestionClick, onSourceClick }: {
  message: Message;
  onFeedback?: (id: string, feedback: 'up' | 'down') => void;
  onAssistantSuggestionClick?: (suggestion: Suggestion) => void;
  onSourceClick?: (resourceId: string) => void;
}) => {
  const [feedbackGiven, setFeedbackGiven] = useState<'up' | 'down' | null>(null);

  const handleFeedback = (type: 'up' | 'down') => {
    setFeedbackGiven(type);
    onFeedback?.(message.id, type);
  };

  if (message.role === 'system') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center text-sm text-gray-500 italic py-2"
      >
        {message.content}
      </motion.div>
    );
  }

  const isUser = message.role === 'user';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}
    >
      <div className={`flex ${isUser ? 'flex-row-reverse' : 'flex-row'} items-start space-x-3 max-w-[80%]`}>
        {/* Avatar */}
        <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center shadow-3d-sm ${
          isUser 
            ? 'gradient-sunset' 
            : 'bg-white border border-sunset/20'
        }`} aria-hidden="true">
          {isUser ? (
            <span className="text-white text-lg">👤</span>
          ) : (
            <Sparkles className="w-5 h-5 text-sunset" />
          )}
        </div>

        {/* Burbuja del mensaje */}
        <div className="flex flex-col">
          <div className={`rounded-2xl px-4 py-3 ${
            isUser
              ? 'gradient-sunset text-white shadow-3d-md'
              : 'border-warm-soft rounded-2xl px-4 py-3 text-gray-800'
          }`}>
            {isUser ? (
              <p className="text-sm leading-relaxed">{message.content}</p>
            ) : (
              <div className="prose prose-sm max-w-none">
                <ReactMarkdown rehypePlugins={[rehypeSanitize]}>
                  {message.content}
                </ReactMarkdown>
              </div>
            )}
          </div>

          {/* Sugerencias accionables (solo asistente) */}
          {!isUser && message.suggestions && message.suggestions.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-2" role="group" aria-label="Sugerencias del asistente">
              {message.suggestions.map((s, idx) => (
                <button
                  key={`${s.label}-${idx}`}
                  type="button"
                  onClick={() => onAssistantSuggestionClick?.(s)}
                  className="inline-flex items-center gap-1.5 text-xs text-sunset bg-white/70 px-3 py-1.5 rounded-lg border border-sunset/25 hover:bg-sunset/10 hover-lift transition-all"
                >
                  {s.icon && <span className="text-[11px]" aria-hidden="true">{s.icon}</span>}
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          )}

          {/* Fuentes (solo asistente) */}
          {!isUser && message.sources && message.sources.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {message.sources.slice(0, 3).map((source) => {
                const resourceId = source.resourceId;
                const location = [
                  source.section,
                  source.pageNumber ? `p. ${source.pageNumber}` : '',
                  source.sourcePath,
                ].filter(Boolean).join(' · ');
                return resourceId && onSourceClick ? (
                  <button
                    key={source.id}
                    type="button"
                    onClick={() => onSourceClick(resourceId)}
                    className="flex max-w-xs flex-col text-xs text-left bg-white/70 text-sunset px-2 py-1 rounded-lg border border-sunset/20 hover:bg-sunset/10"
                    aria-label={`Abrir fuente: ${source.title}${location ? `, ${location}` : ''}`}
                  >
                    {source.title}
                    {location && <span className="break-all text-[10px] text-gray-500">{location}</span>}
                  </button>
                ) : (
                  <span key={source.id} className="max-w-xs text-xs bg-white/50 text-sunset px-2 py-1 rounded-lg border border-sunset/20">
                    {source.title}
                    {location && <span className="block break-all text-[10px] text-gray-500">{location}</span>}
                  </span>
                );
              })}
            </div>
          )}

          {/* Feedback (solo asistente) */}
          {!isUser && onFeedback && (
            <div className="mt-2 flex space-x-2">
              <button
                type="button"
                onClick={() => handleFeedback('up')}
                disabled={feedbackGiven !== null}
                aria-label="Respuesta útil"
                aria-pressed={feedbackGiven === 'up'}
                className={`p-1.5 rounded-lg transition-all hover-lift ${
                  feedbackGiven === 'up'
                    ? 'bg-forest/20 text-forest'
                    : 'bg-white/50 text-gray-500 hover:text-forest'
                }`}
              >
                <ThumbsUp className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleFeedback('down')}
                disabled={feedbackGiven !== null}
                aria-label="Respuesta poco útil"
                aria-pressed={feedbackGiven === 'down'}
                className={`p-1.5 rounded-lg transition-all hover-lift ${
                  feedbackGiven === 'down'
                    ? 'bg-earth/20 text-earth'
                    : 'bg-white/50 text-gray-500 hover:text-earth'
                }`}
              >
                <ThumbsDown className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
});

MessageItem.displayName = 'MessageItem';

export function ConversationPanel({
  messages,
  onSend,
  onClear,
  onFeedback,
  suggestions,
  onSuggestionClick,
  onAssistantSuggestionClick,
  onSourceClick,
  answerProfile = 'community',
  onAnswerProfileChange,
}: ConversationPanelProps) {
  const [input, setInput] = useState('');
  const titleId = useId();
  const inputId = useId();
  const profileId = useId();

  const handleSend = () => {
    if (input.trim()) {
      onSend(input.trim());
      setInput('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="card-warm h-full overflow-hidden flex flex-col" role="region" aria-labelledby={titleId}>
      {/* Header */}
      <div className="px-6 py-4 border-b border-white/20 bg-white/30 flex items-start justify-between gap-3">
        <div>
          <h2 id={titleId} className="text-xl font-bold text-gradient">Asistente Ancestral</h2>
          <p className="text-sm text-gray-600">Sabiduría milenaria al alcance de tu mano</p>
        </div>
        <div className="flex items-start gap-2 shrink-0">
          {onAnswerProfileChange && (
            <select
              id={profileId}
              value={answerProfile}
              onChange={(event) => {
                const profile = event.target.value;
                if (isAnswerProfile(profile)) onAnswerProfileChange(profile);
              }}
              aria-label="Perfil de respuesta"
              className="max-w-32 rounded-lg border border-sunset/20 bg-white/70 px-2 py-1.5 text-xs text-gray-700"
            >
              <option value="community">Comunidad</option>
              <option value="beginner">Principiante</option>
              <option value="technical">Técnico</option>
            </select>
          )}
          {onClear && messages.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              title="Limpiar conversación"
              aria-label="Limpiar conversación"
              className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Mensajes */}
      <div
        className="flex-1 overflow-y-auto px-6 py-4"
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
        aria-label="Historial de la conversación"
      >
        <AnimatePresence>
          {messages.map((message) => (
            <MessageItem
              key={message.id}
              message={message}
              onFeedback={onFeedback}
              onAssistantSuggestionClick={onAssistantSuggestionClick}
              onSourceClick={onSourceClick}
            />
          ))}
        </AnimatePresence>

        {/* Sugerencias (solo si no hay mensajes) */}
        {messages.length === 0 && suggestions && suggestions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8"
          >
            <p className="text-sm text-gray-600 mb-3 text-center">Preguntas frecuentes:</p>
            <div className="flex flex-wrap gap-2 justify-center" role="group" aria-label="Preguntas frecuentes">
              {suggestions.map((suggestion, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSuggestionClick?.(suggestion)}
                  className="border-warm-soft px-4 py-2 text-sunset text-sm rounded-xl hover-lift transition-all"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </div>

      {/* Input */}
      <div className="px-6 py-4 border-t border-white/20 bg-white/30">
        <div className="flex space-x-3">
          <label htmlFor={inputId} className="sr-only">Escribe tu pregunta para el asistente</label>
          <input
            id={inputId}
            type="text"
            name="question"
            autoComplete="off"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Pregunta sobre agricultura ancestral..."
            className="flex-1 px-4 py-3 bg-white/70 border border-sunset/20 rounded-xl focus:outline-none focus:border-gradient text-gray-800 placeholder-gray-500 transition-all"
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={!input.trim()}
            aria-label="Enviar mensaje"
            className="px-6 py-3 gradient-sunset text-white rounded-xl shadow-3d-sm hover-lift disabled:opacity-50 disabled:cursor-not-allowed transition-all shine-effect"
          >
            <Send className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
