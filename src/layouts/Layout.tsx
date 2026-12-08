import { useEffect, useId } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { MessageSquare, X } from "lucide-react";
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import AccessibilityToolbar from '../components/AccessibilityToolbar';
import { Modal } from '../components/Modal';
import { ErrorBoundary } from '../components/errors/ErrorBoundary';
import { ConversationPanel } from '../components/ConversationPanel';
import InterfaceOrchestrator from '../components/InterfaceOrchestrator';
import ResourceLayer from '../components/ResourceLayer';
import StructuredData from '../components/StructuredData';
import { useIsBelowDesktop } from '../hooks/useIsMobile';
import { useUI } from '../contexts';
import { useBrain, type Layer } from '../contexts/BrainContext';
import { scrollBehavior } from '../utils/motion';

type ChatSuggestion = { label: string; action: string; icon?: string; payload?: Record<string, string> };

function handleAssistantSuggestion(
  s: ChatSuggestion,
  sendMessage: (t: string) => void,
  openResource: (resourceId: string) => void,
) {
  if (s.action === 'layer' && s.payload?.resourceId) {
    openResource(s.payload.resourceId);
  } else if (s.action === 'clarify' && s.payload?.value) {
    sendMessage(s.payload.value);
  } else if (s.label) {
    sendMessage(s.label);
  }
}

function LayerPanel({ layer }: { layer: Layer }) {
  const { removeLayer } = useBrain();
  return (
    <div className="bg-white border border-stone-200 rounded-2xl shadow-md overflow-hidden shrink-0">
      <div className="flex items-center justify-between px-4 py-3 border-b border-stone-100">
        <h4 className="text-xs font-bold font-serif text-stone-900 truncate flex-1">{layer.title}</h4>
        <button
          type="button"
          onClick={() => removeLayer(layer.id)}
          aria-label={`Cerrar ${layer.title}`}
          className="h-6 w-6 rounded-lg hover:bg-stone-100 flex items-center justify-center transition-colors text-stone-400 hover:text-stone-600 shrink-0 ml-2"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
      <div className="overflow-y-auto" style={{ maxHeight: 'calc(100dvh - 200px)', scrollbarWidth: 'thin' }}>
        <ErrorBoundary resetKey={layer.id}>
          <ResourceLayer layer={layer} />
        </ErrorBoundary>
      </div>
    </div>
  );
}

function Footer({ compact = false }: { compact?: boolean }) {
  return (
    <footer
      className={`bg-gradient-to-r from-[#2D5A27] to-[#1A3A18] shrink-0 ${compact ? 'py-2.5' : 'py-3'}`}
      id="app-footer"
    >
      <div className="mx-auto w-full px-4 sm:px-6 lg:px-8">
        <div className={`flex flex-col sm:flex-row items-center justify-center gap-2 text-center ${compact ? '' : 'sm:gap-3'}`}>
          <p className="font-serif text-sm font-bold text-wheat tracking-wide">
            Laboratorio Respaldo Terra
          </p>
          <span className="h-3 w-px bg-white/20 hidden sm:block" aria-hidden="true" />
          <p className="text-xs font-mono text-white/80">
            &copy; {new Date().getFullYear()}
          </p>
          {!compact && (
            <>
              <span className="h-3 w-px bg-white/20 hidden sm:block" aria-hidden="true" />
              <p className="text-[11px] font-mono text-white/80 tracking-wide">
                Hecho con 🌱 para comunidades agrícolas
              </p>
            </>
          )}
        </div>
      </div>
    </footer>
  );
}

function OldLayout() {
  const { dataSaver } = useUI();
  const location = useLocation();
  const {
    isChatOpen,
    toggleChat,
    unreadCount,
    layers,
    messages,
    sendMessage,
    clearConversation,
    openResourceLayer,
    submitFeedback,
    answerProfile,
    setAnswerProfile,
  } = useBrain();

  // Dynamic column spans for 3-column layout: chat | layers | content
  const hasLayers = layers.length > 0;
  const chatCols = hasLayers ? 'md:col-span-3' : 'md:col-span-4';
  const layersCols = 'md:col-span-4';
  const contentCols = isChatOpen
    ? (hasLayers ? 'md:col-span-5' : 'md:col-span-8')
    : (hasLayers ? 'md:col-span-8' : 'md:col-span-12');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  }, [location.pathname]);

  return (
    <div
      className="h-dvh flex flex-col font-sans selection:bg-wheat selection:text-[#2C2420]"
      style={{ backgroundColor: 'var(--color-bg-body)', color: 'var(--color-text-primary)' }}
      id="app-root"
      data-data-saver={dataSaver ? 'true' : 'false'}
    >
      <StructuredData />
      <Navbar />

      {/* 12-column grid: chat | layers | content */}
      <div className="flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-12 gap-4 overflow-hidden">
        {/* Chat Panel */}
        <div
          id="conversation-column"
          className={`
            fixed inset-0 z-40 overflow-y-auto md:overflow-visible md:static md:z-auto
            ${isChatOpen ? 'block' : 'hidden'}
            ${chatCols} md:h-full md:min-h-0
            bg-white/95 backdrop-blur-sm md:bg-transparent md:backdrop-blur-none
          `}
        >
          <div className="md:hidden absolute top-4 right-4 z-10">
            <button
              type="button"
              onClick={toggleChat}
              aria-label="Cerrar asistente"
              className="h-8 w-8 rounded-full bg-stone-900/80 text-white flex items-center justify-center"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="h-full md:min-h-0 rounded-none md:rounded-xl overflow-hidden border-0 md:border border-stone-200 shadow-xs bg-white">
            <ErrorBoundary>
              <ConversationPanel
                messages={messages}
                onSend={sendMessage}
                onClear={clearConversation}
                onFeedback={(messageId, rating) => submitFeedback(messageId, rating === 'up' ? 'good' : 'bad')}
                onSourceClick={openResourceLayer}
                answerProfile={answerProfile}
                onAnswerProfileChange={setAnswerProfile}
              />
            </ErrorBoundary>
          </div>
        </div>

        {/* Layers Column — between chat and content */}
        {hasLayers && (
          <div className={`hidden lg:flex flex-col gap-3 overflow-y-auto shrink-0 ${layersCols}`}>
            {layers.map((layer) => (
              <LayerPanel key={layer.id} layer={layer} />
            ))}
          </div>
        )}

        {/* Main Content */}
        <div className={`col-span-full min-w-0 flex flex-col gap-4 overflow-y-auto ${contentCols}`}>
          <div className="flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={toggleChat}
              aria-expanded={isChatOpen}
              aria-controls="conversation-column"
              aria-label={isChatOpen ? 'Ocultar asistente' : 'Mostrar asistente'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-stone-200 hover:border-wheat text-[10px] font-medium text-stone-600 hover:text-[#2C2420] transition-all shadow-xs"
              title={isChatOpen ? 'Ocultar chat' : 'Abrir chat'}
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isChatOpen ? 'Ocultar asistente' : 'Mostrar asistente'}</span>
              {unreadCount > 0 && (
                <span className="h-4 min-w-[16px] px-1 rounded-full bg-forest text-white text-[8px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>

          <div className="bg-stone-50 border border-stone-200 shadow-xs rounded-xl p-4 sm:p-6" id="stage-card">
            <InterfaceOrchestrator />
          </div>
        </div>
      </div>

      {/* Mobile chat toggle button */}
      <button
        type="button"
        onClick={toggleChat}
        aria-label={isChatOpen ? 'Cerrar asistente' : 'Abrir asistente'}
        aria-expanded={isChatOpen}
        aria-controls="conversation-column"
        className={`md:hidden fixed bottom-6 right-6 z-50 h-12 w-12 rounded-full bg-forest text-white shadow-lg hover:bg-forest-light transition-all flex items-center justify-center ${isChatOpen ? 'hidden' : 'flex'}`}
      >
        <MessageSquare className="h-5 w-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 h-5 min-w-[20px] px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white">
            {unreadCount}
          </span>
        )}
      </button>

      <Footer />
    </div>
  );
}

function NewLayout() {
  const { dataSaver } = useUI();
  const location = useLocation();
  const isChatOverlay = useIsBelowDesktop();
  const {
    isChatOpen,
    toggleChat,
    unreadCount,
    layers,
    messages,
    sendMessage,
    clearConversation,
    openResourceLayer,
    submitFeedback,
    answerProfile,
    setAnswerProfile,
  } = useBrain();
  const mobileTitleId = useId();

  return (
    <div className="h-dvh flex font-sans selection:bg-wheat selection:text-[#2C2420] overflow-hidden"
      style={{ backgroundColor: 'var(--color-bg-body)', color: 'var(--color-text-primary)' }}
      id="app-root"
      data-data-saver={dataSaver ? 'true' : 'false'}
    >
      <StructuredData />

      {/* Sidebar — hidden on mobile, persistent on md+ */}
      <div className="hidden md:flex h-full shrink-0">
        <Sidebar />
      </div>

      {/* Main area: content + optional overlay panels */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile top bar with hamburger (replaces sidebar) */}
        <div className="md:hidden">
          <Navbar />
        </div>

        {/* Content area with side panel */}
        <div className="flex-1 flex overflow-hidden">
          {/* Main content column */}
          <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
            <div className="flex-1 px-4 sm:px-6 lg:px-8 py-4">
              <div className="flex items-center justify-between mb-4 shrink-0">
                <h1 className="text-lg font-bold text-stone-900 font-serif">
                  {location.pathname === '/' ? 'Inicio' : ''}
                </h1>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleChat}
                    aria-expanded={isChatOpen}
                    aria-controls="new-chat-panel"
                    aria-label={isChatOpen ? 'Ocultar asistente' : 'Abrir asistente'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-stone-200 hover:border-wheat text-[10px] font-medium text-stone-600 hover:text-[#2C2420] transition-all shadow-xs"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isChatOpen ? 'Ocultar' : 'Asistente'}</span>
                    {unreadCount > 0 && (
                      <span className="h-4 min-w-[16px] px-1 rounded-full bg-forest text-white text-[8px] font-bold flex items-center justify-center">{unreadCount}</span>
                    )}
                  </button>
                </div>
              </div>

              <div className="bg-stone-50 border border-stone-200 shadow-xs rounded-xl p-4 sm:p-6" id="stage-card">
                <InterfaceOrchestrator />
              </div>
            </div>
          </div>

          {/* Right panel: Chat + Layers (MD+) */}
          {(isChatOpen || layers.length > 0) && (
            <div className="hidden lg:flex flex-col gap-3 w-[340px] shrink-0 overflow-y-auto border-l border-stone-200 bg-white p-3">
              {isChatOpen && (
                <div id="new-chat-panel" className="rounded-xl overflow-hidden border border-stone-200 shadow-xs bg-white">
                  <ErrorBoundary>
                    <ConversationPanel
                      messages={messages}
                      onSend={sendMessage}
                      onClear={clearConversation}
                      onFeedback={(messageId, rating) => submitFeedback(messageId, rating === 'up' ? 'good' : 'bad')}
                      onSourceClick={openResourceLayer}
                      answerProfile={answerProfile}
                      onAnswerProfileChange={setAnswerProfile}
                      onAssistantSuggestionClick={(s) => handleAssistantSuggestion(s, sendMessage, openResourceLayer)}
                    />
                  </ErrorBoundary>
                </div>
              )}
              {layers.map((layer) => (
                <LayerPanel key={layer.id} layer={layer} />
              ))}
            </div>
          )}

          {/* Mobile chat overlay — diálogo nativo con focus trap */}
          {isChatOpen && isChatOverlay && (
            <Modal labelledBy={mobileTitleId} onClose={toggleChat}>
              <div className="bg-white h-dvh flex flex-col">
                <div className="flex items-center justify-between p-3 border-b border-stone-200">
                  <h2 id={mobileTitleId} className="text-sm font-bold">Asistente</h2>
                  <button
                    type="button"
                    onClick={toggleChat}
                    aria-label="Cerrar asistente"
                    className="h-8 w-8 rounded-full bg-stone-100 flex items-center justify-center"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto">
                  <ErrorBoundary>
                    <ConversationPanel messages={messages} onSend={sendMessage} onClear={clearConversation} />
                  </ErrorBoundary>
                </div>
              </div>
            </Modal>
          )}
        </div>

        {/* Bottom bar */}
        <Footer compact />
      </div>
    </div>
  );
}

export default function Layout() {
  const { layoutNew } = useUI();
  const { setNavigator } = useBrain();
  const navigate = useNavigate();

  // El motor navega a través de este callback; sin objetos globales.
  useEffect(() => {
    setNavigator((route: string) => navigate(route));
    return () => setNavigator(null);
  }, [navigate, setNavigator]);

  return (
    <div className="h-dvh flex flex-col">
      <ErrorBoundary>
        {layoutNew ? <NewLayout /> : <OldLayout />}
      </ErrorBoundary>
      <AccessibilityToolbar />
    </div>
  );
}
