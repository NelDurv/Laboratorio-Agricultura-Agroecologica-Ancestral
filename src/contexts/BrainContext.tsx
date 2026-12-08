import React, { createContext, useContext, useState, useCallback, useRef, useEffect, type ReactNode } from 'react';
import type { AnswerCitation, AnswerProfile, AnswerStatus, KnowledgeAnswer } from '../../shared/assistant';
import { isAnswerProfile, isKnowledgeAnswer } from '../../shared/assistant';
import { searchNodes, getNode } from '../core/knowledge/graph';
import type { KnowledgeNode } from '../core/knowledge/types';
import { createWorkspace, closeWorkspace as closeWs, togglePanelState, goalProcessor } from '../core/engine';
import type { Plan, Workspace, Panel, ClarificationQuestion, GoalStatus, IntentType, IntentContext } from '../core/engine';
import {
  answerClarification,
  buildClarificationSuggestions,
  buildEnrichedQuery,
  formatClarificationQuestion,
  getClarificationQuestions,
} from '../core/engine/clarificationFlow';
import { storage, STORAGE_KEYS, getSessionId, trimMessages } from '../core/persistence';
import { submitFeedback as saveFeedback, getFeedbackStats } from '../core/feedback';
import { eventBus } from '../core/events';
import { registerOpenResourceBridge } from '../core/appBridge';
import { scrollBehavior } from '../utils/motion';

function getAssistantName(): string {
  try { return localStorage.getItem('aa_assistant_name') || 'TERRA'; }
  catch { return 'TERRA'; }
}
import { messageQueue } from '../core/messaging/messageQueue';
import { memoryManager } from '../core/memory';

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  suggestions?: Suggestion[];
  sources?: AnswerCitation[];
  answerStatus?: AnswerStatus;
  answerProfile?: AnswerProfile;
}

export interface Suggestion {
  label: string;
  action: string;
  icon?: string;
  payload?: Record<string, string>;
}

export interface Layer {
  id: string;
  type: 'side' | 'modal';
  title: string;
  component: 'course' | 'document' | 'recipe' | 'resource' | 'node';
  params: Record<string, string>;
  resourceId?: string;
}

export type ViewAction = {
  type: 'biblioteca-filter' | 'recursos-tab' | 'campus-mode' | 'scroll-to';
  payload?: Record<string, string>;
};

export interface BrainState {
  messages: Message[];
  composerText: string;
  isChatOpen: boolean;
  unreadCount: number;
  layers: Layer[];
  viewAction: ViewAction | null;
  lastPlan: Plan | null;
  workspace: Workspace | null;
  submitFeedback: (messageId: string, rating: 'good' | 'bad') => void;
  feedbackStats: { total: number; good: number; bad: number; ratio: number; topIntents: { intent: string; good: number; bad: number }[] };
  answerProfile: AnswerProfile;
  setAnswerProfile: (profile: AnswerProfile) => void;
  pendingClarifications: ClarificationQuestion[] | null;
  intentHistory: IntentType[];
  sendMessage: (text: string) => void;
  sendClarification: (field: string, value: string) => void;
  setComposerText: (text: string) => void;
  toggleChat: () => void;
  clearConversation: () => void;
  clearAllData: () => void;
  addLayer: (layer: Layer) => void;
  removeLayer: (id: string) => void;
  clearLayers: () => void;
  navigateToRoute: (route: string) => void;
  setNavigator: (navigate: ((route: string) => void) | null) => void;
  openResourceLayer: (resourceId: string) => void;
  dispatchViewAction: (action: ViewAction) => void;
  clearViewAction: () => void;
  createWorkspaceFromPlan: (plan: Plan) => void;
  closeWorkspace: () => void;
  togglePanel: (panelId: string) => void;
}

const INITIAL_SUGGESTIONS: Suggestion[] = [];

const NO_CLARIFICATION_ANSWER =
  'Con la información que me diste, no tengo suficientes datos para darte una respuesta precisa. Te sugiero consultar en la sección de Recursos o Biblioteca para más información.';

const SOCIAL_MESSAGE_PATTERN = /^(hola|buenos días|buenas tardes|buenas noches|saludos|gracias|muchas gracias|adiós|hasta luego|¿?cómo estás\??)[.!,\s]*$/i;

interface LocalGoalResponse {
  content: string;
  suggestions: Suggestion[];
  newLayers?: Layer[];
  viewAction?: ViewAction;
  intentType: IntentType;
  goalStatus: GoalStatus;
}

interface ResolvedAssistantResponse {
  content: string;
  sources?: AnswerCitation[];
  answerStatus?: AnswerStatus;
  answerProfile?: AnswerProfile;
}

function shouldUseKnowledgeApi(query: string, response: LocalGoalResponse): boolean {
  return response.goalStatus !== 'pending_clarification'
    && response.intentType !== 'explore'
    && !SOCIAL_MESSAGE_PATTERN.test(query.trim());
}

async function requestKnowledgeAnswer(
  query: string,
  profile: AnswerProfile,
  signal: AbortSignal,
): Promise<KnowledgeAnswer> {
  const response = await fetch('/api/knowledge/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, profile }),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Knowledge API respondió HTTP ${response.status}`);
  }

  const payload: unknown = await response.json();
  if (!isKnowledgeAnswer(payload)) {
    throw new Error('Knowledge API devolvió una respuesta con formato inválido');
  }
  return payload;
}

async function resolveAssistantResponse(
  query: string,
  localResponse: LocalGoalResponse,
  profile: AnswerProfile,
  signal: AbortSignal,
): Promise<ResolvedAssistantResponse> {
  if (!shouldUseKnowledgeApi(query, localResponse)) {
    return { content: localResponse.content };
  }

  try {
    const answer = await requestKnowledgeAnswer(query, profile, signal);
    return {
      content: answer.answer,
      sources: answer.sources,
      answerStatus: answer.status,
      answerProfile: answer.profile,
    };
  } catch (error) {
    if (signal.aborted) throw error;
    console.error('[BrainContext] No se pudo consultar Knowledge API:', error);
    return {
      content: `${localResponse.content}\n\n_El servicio de conocimiento no está disponible; esta es una respuesta local básica._`,
    };
  }
}

function createWelcomeMessage(): Message {
  return {
    id: 'system-welcome',
    role: 'system',
    content: `¡Bienvenido a Laboratorio Respaldo Terra! Soy ${getAssistantName()}, tu asistente de aprendizaje. Pregúntame sobre cultivos, suelos, bioinsumos o selecciona una opción para comenzar.`,
    timestamp: Date.now(),
    suggestions: INITIAL_SUGGESTIONS,
  };
}

const BrainContext = createContext<BrainState | null>(null);

/** Une capas sin repetir id: `layer-<resourceId>` puede reaparecer entre respuestas. */
function mergeLayers(prev: Layer[], incoming: Layer[]): Layer[] {
  const byId = new Map(prev.map(layer => [layer.id, layer]));
  for (const layer of incoming) {
    if (!byId.has(layer.id)) byId.set(layer.id, layer);
  }
  return [...byId.values()];
}

/**
 * El contador de mensajes vive en el proveedor (no en el módulo) para que dos
 * montajes —o dos pestañas— no compartan estado mutable global. Se reanuda
 * desde el último `msg-N` persistido para no repetir ids.
 */
function getInitialMessageCounter(): number {
  try {
    const saved = storage.get(STORAGE_KEYS.MESSAGES);
    if (Array.isArray(saved) && saved.length > 1) {
      return saved.reduce((max: number, m: { id?: string }) => {
        const match = m.id?.match(/^msg-(\d+)$/);
        return match ? Math.max(max, parseInt(match[1], 10)) : max;
      }, 0);
    }
  } catch {
    // localStorage no disponible (modo privado o SSR)
  }
  return 0;
}

export function BrainProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<Message[]>(() => [createWelcomeMessage()]);
  const [composerText, setComposerText] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [layers, setLayers] = useState<Layer[]>([]);
  const [viewAction, setViewAction] = useState<ViewAction | null>(null);
  const [lastPlan, setLastPlan] = useState<Plan | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [pendingClarifications, setPendingClarifications] = useState<ClarificationQuestion[] | null>(null);
  const [collectedAnswers, setCollectedAnswers] = useState<Record<string, string>>({});
  const [intentHistory, setIntentHistory] = useState<IntentType[]>([]);
  const [answerProfile, setAnswerProfile] = useState<AnswerProfile>(() => {
    const savedProfile = storage.get(STORAGE_KEYS.ANSWER_PROFILE);
    return isAnswerProfile(savedProfile) ? savedProfile : 'community';
  });
  const navigateRef = useRef<((route: string) => void) | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const restored = useRef(false);
  // Inicialización perezosa sin tocar refs durante el render: `useState` con
  // función solo ejecuta la lectura de localStorage en el primer render.
  const [initialMsgCounter] = useState(getInitialMessageCounter);
  const msgCounterRef = useRef(initialMsgCounter);
  const layerCounterRef = useRef(0);
  // Q-13: se calcula al montar y al enviar feedback, no en cada render.
  const [feedbackStats, setFeedbackStats] = useState(() => getFeedbackStats());

  // ─── Persistencia: restaurar estado al montar ───
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;

    const savedMessages = storage.get(STORAGE_KEYS.MESSAGES);
    if (savedMessages && savedMessages.length > 1) {
      const seen = new Set<string>();
      const unique = savedMessages.filter((m: any) => {
        if (seen.has(m.id)) return false;
        seen.add(m.id);
        return true;
      });
      // Update welcome message with current assistant name
      const welcome = unique.find((m: any) => m.id === 'system-welcome');
      if (welcome) {
        welcome.content = `¡Bienvenido a Laboratorio Respaldo Terra! Soy ${getAssistantName()}, tu asistente de aprendizaje. Pregúntame sobre cultivos, suelos, bioinsumos o selecciona una opción para comenzar.`;
      }
      setMessages(trimMessages(unique));
    }

    const savedWorkspace = storage.get(STORAGE_KEYS.WORKSPACE);
    if (savedWorkspace) setWorkspace(savedWorkspace);

    const savedHistory = storage.get(STORAGE_KEYS.INTENT_HISTORY);
    if (savedHistory && savedHistory.length > 0) setIntentHistory(savedHistory);

    // Restore memory from localStorage
    memoryManager.restore();

    const sid = getSessionId();
    eventBus.emit('session:started', { sessionId: sid });
  }, []);

  // ─── Persistencia: guardar cambios ───
  useEffect(() => { storage.setDebounced(STORAGE_KEYS.MESSAGES, messages); }, [messages]);
  useEffect(() => { storage.setDebounced(STORAGE_KEYS.WORKSPACE, workspace); }, [workspace]);
  useEffect(() => { storage.setDebounced(STORAGE_KEYS.INTENT_HISTORY, intentHistory); }, [intentHistory]);
  useEffect(() => { storage.set(STORAGE_KEYS.ANSWER_PROFILE, answerProfile); }, [answerProfile]);

  // ─── Memory Manager: sync state to memory layers ───
  useEffect(() => { memoryManager.set('messages', messages, { layer: 'session' }); }, [messages]);
  useEffect(() => { memoryManager.set('workspace', workspace, { layer: 'session' }); }, [workspace]);
  useEffect(() => { memoryManager.set('intent_history', intentHistory, { layer: 'session' }); }, [intentHistory]);
  useEffect(() => { memoryManager.set('last_plan', lastPlan, { layer: 'session' }); }, [lastPlan]);

  // Persist memory on unmount
  useEffect(() => {
    return () => { memoryManager.persist(); };
  }, []);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: scrollBehavior() });
    }, 50);
  }, []);

  const syncGoalProcessorState = useCallback(() => {
    goalProcessor.setRecentQueries(
      messages.filter(m => m.role === 'user').slice(-3).map(m => m.content)
    );
    goalProcessor.setIntentHistory(intentHistory);
  }, [messages, intentHistory]);

  const processGoal = useCallback((userText: string): LocalGoalResponse => {
    syncGoalProcessorState();

    memoryManager.set('current_query', userText, { layer: 'temporal' });

    const result = goalProcessor.processGoal(userText);

    memoryManager.set('current_response', { content: result.response.content, suggestions: result.response.suggestions }, { layer: 'temporal' });
    memoryManager.set('current_goal', { id: result.goal.id, status: result.goal.status, query: result.goal.originalQuery }, { layer: 'temporal' });

    // Sync state from goal result
    if (result.goal.intent.type !== 'unknown') {
      setIntentHistory(goalProcessor.getCurrentHistory());
    }

    setLastPlan(result.plan);

    // Set clarifications if pending
    if (result.goal.status === 'pending_clarification') {
      const questions = getClarificationQuestions(result.goal.intent);
      if (questions && questions.length > 0) {
        setPendingClarifications(questions);
        setCollectedAnswers({});
      }
    }

    // Set workspace if created
    if (result.workspace) {
      setWorkspace(result.workspace);
    }

    return {
      content: result.response.content,
      suggestions: result.response.suggestions,
      newLayers: result.response.layers as Layer[] | undefined,
      viewAction: result.response.viewAction as ViewAction | undefined,
      intentType: result.goal.intent.type,
      goalStatus: result.goal.status,
    };
  }, [syncGoalProcessorState]);

  const sendMessage = useCallback((text: string) => {
    if (!text.trim()) return;

    messageQueue.cancelPending();
    messageQueue.enqueue(async (signal) => {
      if (signal.aborted) return;
      const content = text.trim();
      const userMsg: Message = {
        id: `msg-${++msgCounterRef.current}`,
        role: 'user',
        content,
        timestamp: Date.now(),
      };

      try {
        // Check if we're in clarification mode
        if (pendingClarifications && pendingClarifications.length > 0) {
          const unanswered = pendingClarifications.filter(q => !collectedAnswers[q.field]);

          if (unanswered.length > 0) {
            const progress = answerClarification(
              pendingClarifications,
              collectedAnswers,
              unanswered[0].field,
              content,
            );
            setCollectedAnswers(progress.answers);

            if (!progress.complete && progress.nextQuestion) {
              const nextQ = progress.nextQuestion;
              eventBus.emit('engine:clarification-asked', {
                question: nextQ.question,
                remainingCount: progress.remaining.length,
                totalCount: progress.total,
              });
              const assistantMsg: Message = {
                id: `msg-${++msgCounterRef.current}`,
                role: 'assistant',
                content: formatClarificationQuestion(
                  nextQ.question,
                  progress.answeredCount + 1,
                  progress.total,
                ),
                timestamp: Date.now(),
                suggestions: buildClarificationSuggestions(nextQ),
              };
              setMessages(prev => trimMessages([...prev, userMsg, assistantMsg]));
              setComposerText('');
              if (!isChatOpen) setUnreadCount(prev => prev + 1);
              setTimeout(scrollToBottom, 100);
              return;
            }

            setPendingClarifications(null);
            const enrichedQuery = buildEnrichedQuery(progress.answers);

            eventBus.emit('engine:clarification-completed', {
              answers: progress.answers,
              query: enrichedQuery,
            });

            const result = processGoal(enrichedQuery);
            const localFinalResponse: LocalGoalResponse = {
              ...result,
              content: result.content.includes('No encontré')
                ? NO_CLARIFICATION_ANSWER
                : result.content,
            };
            const finalResponse = await resolveAssistantResponse(
              enrichedQuery,
              localFinalResponse,
              answerProfile,
              signal,
            );
            if (signal.aborted) return;

            const respViewAction = result.viewAction;
            if (respViewAction) setViewAction(respViewAction);

            const finalMsg: Message = {
              id: `msg-${++msgCounterRef.current}`,
              role: 'assistant',
              content: finalResponse.content,
              timestamp: Date.now(),
              suggestions: result.suggestions,
              sources: finalResponse.sources,
              answerStatus: finalResponse.answerStatus,
              answerProfile: finalResponse.answerProfile,
            };
            setMessages(prev => trimMessages([...prev, userMsg, finalMsg]));
            setComposerText('');
            if (!isChatOpen) setUnreadCount(prev => prev + 1);
            const respLayers = result.newLayers;
            if (respLayers) setLayers(prev => mergeLayers(prev, respLayers));
            setTimeout(scrollToBottom, 100);
            return;
          }
        }

        // Normal flow
        const response = processGoal(content);
        if (response.viewAction) setViewAction(response.viewAction);
        const assistantResponse = await resolveAssistantResponse(
          content,
          response,
          answerProfile,
          signal,
        );
        if (signal.aborted) return;

        const assistantMsg: Message = {
          id: `msg-${++msgCounterRef.current}`,
          role: 'assistant',
          content: assistantResponse.content,
          timestamp: Date.now(),
          suggestions: response.suggestions,
          sources: assistantResponse.sources,
          answerStatus: assistantResponse.answerStatus,
          answerProfile: assistantResponse.answerProfile,
        };

        setMessages(prev => trimMessages([...prev, userMsg, assistantMsg]));
        setComposerText('');
        if (!isChatOpen) setUnreadCount(prev => prev + 1);
        if (response.newLayers && response.newLayers.length > 0) {
          setLayers(prev => mergeLayers(prev, response.newLayers!));
        }
        setTimeout(scrollToBottom, 100);
      } catch (err) {
        if (signal.aborted || (err instanceof Error && err.name === 'AbortError')) return;
        console.error('[sendMessage] Error:', err);
        const errorMsg: Message = {
          id: `msg-${++msgCounterRef.current}`,
          role: 'assistant',
          content: 'Lo siento, ocurrió un error al procesar tu mensaje. Por favor, intenta de nuevo.',
          timestamp: Date.now(),
        };
        setMessages(prev => trimMessages([...prev, userMsg, errorMsg]));
        setComposerText('');
        setTimeout(scrollToBottom, 100);
      }
    }).catch((err: unknown) => {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        console.error('[sendMessage] Error en la cola:', err);
      }
    });
  }, [processGoal, syncGoalProcessorState, scrollToBottom, isChatOpen, pendingClarifications, collectedAnswers, answerProfile]);

  const sendClarification = useCallback((field: string, value: string) => {
    if (!pendingClarifications || pendingClarifications.length === 0) return;

    const content = value;
    const userMsg: Message = {
      id: `msg-${++msgCounterRef.current}`,
      role: 'user',
      content,
      timestamp: Date.now(),
    };

    const progress = answerClarification(pendingClarifications, collectedAnswers, field, value);
    setCollectedAnswers(progress.answers);

    if (!progress.complete && progress.nextQuestion) {
      const nextQ = progress.nextQuestion;
      const assistantMsg: Message = {
        id: `msg-${++msgCounterRef.current}`,
        role: 'assistant',
        content: formatClarificationQuestion(
          nextQ.question,
          progress.answeredCount + 1,
          progress.total,
        ),
        timestamp: Date.now(),
        suggestions: buildClarificationSuggestions(nextQ),
      };
      setMessages(prev => trimMessages([...prev, userMsg, assistantMsg]));
      setComposerText('');
      if (!isChatOpen) setUnreadCount(prev => prev + 1);
      setTimeout(scrollToBottom, 100);
    } else {
      setPendingClarifications(null);
      const enrichedQuery = buildEnrichedQuery(progress.answers);
      messageQueue.cancelPending();
      messageQueue.enqueue(async (signal) => {
        const result = processGoal(enrichedQuery);
        const localFinalResponse: LocalGoalResponse = {
          ...result,
          content: result.content.includes('No encontré')
            ? NO_CLARIFICATION_ANSWER
            : result.content,
        };
        const finalResponse = await resolveAssistantResponse(
          enrichedQuery,
          localFinalResponse,
          answerProfile,
          signal,
        );
        if (signal.aborted) return;

        if (result.viewAction) setViewAction(result.viewAction);
        const finalMsg: Message = {
          id: `msg-${++msgCounterRef.current}`,
          role: 'assistant',
          content: finalResponse.content,
          timestamp: Date.now(),
          suggestions: result.suggestions,
          sources: finalResponse.sources,
          answerStatus: finalResponse.answerStatus,
          answerProfile: finalResponse.answerProfile,
        };
        setMessages(prev => trimMessages([...prev, userMsg, finalMsg]));
        if (result.newLayers) setLayers(prev => mergeLayers(prev, result.newLayers!));
        setComposerText('');
        if (!isChatOpen) setUnreadCount(prev => prev + 1);
        setTimeout(scrollToBottom, 100);
      }).catch((error: unknown) => {
        if (error instanceof Error && error.name === 'AbortError') return;
        console.error('[sendClarification] Error al procesar la respuesta:', error);
      });
    }
  }, [pendingClarifications, collectedAnswers, processGoal, scrollToBottom, isChatOpen, answerProfile]);

  const toggleChat = useCallback(() => {
    setIsChatOpen(prev => !prev);
    setUnreadCount(0);
  }, []);

  const clearAllData = useCallback(() => {
    storage.clearAll();
    restored.current = false;
    window.location.reload();
  }, []);

  const clearConversation = useCallback(() => {
    setMessages([createWelcomeMessage()]);
    setLayers([]);
    setPendingClarifications(null);
    setCollectedAnswers({});
    setIntentHistory([]);
    storage.remove(STORAGE_KEYS.MESSAGES);
    storage.remove(STORAGE_KEYS.WORKSPACE);
    storage.remove(STORAGE_KEYS.INTENT_HISTORY);
    storage.remove(STORAGE_KEYS.COLLECTED_ANSWERS);
    storage.remove(STORAGE_KEYS.LAST_PLAN);
    storage.remove(STORAGE_KEYS.LAYERS);
    memoryManager.clear('temporal');
  }, []);

  const addLayer = useCallback((layer: Layer) => {
    setLayers(prev => {
      const exists = prev.some(l => l.id === layer.id);
      if (exists) return prev;
      return [...prev, layer];
    });
  }, []);

  const removeLayer = useCallback((id: string) => {
    setLayers(prev => prev.filter(l => l.id !== id));
  }, []);

  const clearLayers = useCallback(() => {
    setLayers([]);
  }, []);

  const dispatchViewAction = useCallback((action: ViewAction) => {
    setViewAction(action);
  }, []);

  const clearViewAction = useCallback(() => {
    setViewAction(null);
  }, []);

  const navigateToRoute = useCallback((route: string) => {
    if (navigateRef.current) {
      navigateRef.current(route);
    }
  }, []);

  /**
   * El layout registra aquí el `navigate` de React Router. Así el motor puede
   * navegar sin exponer un objeto global.
   */
  const setNavigator = useCallback((navigate: ((route: string) => void) | null) => {
    navigateRef.current = navigate;
  }, []);

  const createWorkspaceFromPlan = useCallback((plan: Plan) => {
    const convId = messages.length > 0 ? messages[0].id : 'conv-new';
    const ws = createWorkspace(plan, convId);
    setWorkspace(ws);
    eventBus.emit('workspace:created', { workspace: ws });
  }, [messages]);

  const closeWorkspaceCb = useCallback(() => {
    setWorkspace(null);
    eventBus.emit('workspace:closed', { workspaceId: 'current' });
  }, []);

  const submitFeedbackCb = useCallback((messageId: string, rating: 'good' | 'bad') => {
    const messageIndex = messages.findIndex((message) => message.id === messageId);
    const message = messages[messageIndex];
    if (!message || message.role !== 'assistant') return;
    const userMessage = messages
      .slice(0, messageIndex)
      .reverse()
      .find((candidate) => candidate.role === 'user');
    if (!userMessage) return;

    const intent = lastPlan?.intent.type || 'unknown';
    saveFeedback({
      messageId,
      query: userMessage.content,
      answer: message.content,
      intentType: intent,
      rating,
      status: 'pending-review',
      timestamp: Date.now(),
    });
    setFeedbackStats(getFeedbackStats());

    eventBus.emit('feedback:submitted', { messageId, rating, intentType: intent, status: 'pending-review' });
  }, [messages, lastPlan]);

  const togglePanel = useCallback((panelId: string) => {
    setWorkspace(prev => {
      if (!prev) return prev;
      const panel = prev.panels.find(p => p.id === panelId);
      if (panel) {
        if (panel.state === 'open' || panel.state === 'focused') {
          eventBus.emit('panel:closed', { panelId });
        } else {
          eventBus.emit('panel:opened', { panel });
        }
      }
      return togglePanelState(prev, panelId);
    });
  }, []);

  const openResourceLayer = useCallback((resourceId: string) => {
    const node = getNode(resourceId) ?? searchNodes(resourceId)[0];
    if (!node) return;
    const taxons = node.taxons.map(t => t.toLowerCase());
    let component: Layer['component'];
    if (node.type === 'course' || taxons.includes('cursos') || taxons.includes('cursos32')) {
      component = 'course';
    } else if (node.type === 'recipe' || taxons.includes('recetas')) {
      component = 'recipe';
    } else if (taxons.includes('biblioteca')) {
      component = 'document';
    } else {
      component = 'node';
    }
    addLayer({
      id: `layer-${++layerCounterRef.current}`,
      type: 'side',
      title: node.title,
      component,
      params: {},
      resourceId: node.id,
    });
  }, [addLayer]);

  // Publica el abridor de recursos para el motor y lo retira al desmontar.
  useEffect(() => registerOpenResourceBridge(openResourceLayer), [openResourceLayer]);

  const value: BrainState = {
    messages,
    composerText,
    isChatOpen,
    unreadCount,
    layers,
    viewAction,
    lastPlan,
    workspace,
    pendingClarifications,
    intentHistory,
    answerProfile,
    setAnswerProfile,
    sendMessage,
    sendClarification,
    setComposerText,
    toggleChat,
    clearConversation,
    clearAllData,
    addLayer,
    removeLayer,
    clearLayers,
    navigateToRoute,
    setNavigator,
    openResourceLayer,
    dispatchViewAction,
    clearViewAction,
    createWorkspaceFromPlan,
    closeWorkspace: closeWorkspaceCb,
    togglePanel,
    submitFeedback: submitFeedbackCb,
    feedbackStats,
  };

  return (
    <BrainContext.Provider value={value}>
      {children}
    </BrainContext.Provider>
  );
}

export function useBrain(): BrainState {
  const ctx = useContext(BrainContext);
  if (!ctx) throw new Error('useBrain must be used within BrainProvider');
  return ctx;
}

export { BrainContext };
