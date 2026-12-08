// src/ui/store.ts
// Store global de Zustand - Estado reactivo de la UI

import { create } from 'zustand';
import { KnowledgeItem } from '../providers/IProvider';
import { AssistantCommand, AssistantResponse } from '../assistant/orchestrator';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: KnowledgeItem[];
  timestamp: number;
}

export interface UIState {
  // Conversación
  messages: Message[];
  isLoading: boolean;
  
  // Navegación
  currentSection: string;
  
  // Paneles abiertos
  openPanels: string[];
  activePanel: string | null;
  
  // Búsqueda
  lastQuery: string;
  lastResults: KnowledgeItem[];
  
  // Acciones
  addMessage: (message: Message) => void;
  setLoading: (loading: boolean) => void;
  setCurrentSection: (section: string) => void;
  openPanel: (panelId: string) => void;
  closePanel: (panelId: string) => void;
  setActivePanel: (panelId: string | null) => void;
  setLastResults: (query: string, results: KnowledgeItem[]) => void;
  clearMessages: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  // Estado inicial
  messages: [],
  isLoading: false,
  currentSection: 'inicio',
  openPanels: [],
  activePanel: null,
  lastQuery: '',
  lastResults: [],
  
  // Acciones
  addMessage: (message) => set((state) => ({
    messages: [...state.messages, message],
  })),
  
  setLoading: (loading) => set({ isLoading: loading }),
  
  setCurrentSection: (section) => set({ currentSection: section }),
  
  openPanel: (panelId) => set((state) => ({
    openPanels: state.openPanels.includes(panelId) 
      ? state.openPanels 
      : [...state.openPanels, panelId],
    activePanel: panelId,
  })),
  
  closePanel: (panelId) => set((state) => ({
    openPanels: state.openPanels.filter(id => id !== panelId),
    activePanel: state.activePanel === panelId ? null : state.activePanel,
  })),
  
  setActivePanel: (panelId) => set({ activePanel: panelId }),
  
  setLastResults: (query, results) => set({
    lastQuery: query,
    lastResults: results,
  }),
  
  clearMessages: () => set({ messages: [] }),
}));

// Helper para procesar comandos del Orchestrator
export function executeCommand(command: AssistantCommand): void {
  const store = useUIStore.getState();
  
  switch (command.action) {
    case 'navigate':
      if (command.target) {
        store.setCurrentSection(command.target);
      }
      break;
      
    case 'open-panel':
      if (command.target) {
        store.openPanel(command.target);
      }
      break;
      
    case 'show-results':
      if (command.params?.results) {
        store.setLastResults('', command.params.results as KnowledgeItem[]);
      }
      break;
      
    case 'highlight':
      // Futuro: resaltar elementos en la UI
      console.log('Highlight:', command.target);
      break;
      
    case 'search':
      // Futuro: disparar búsqueda global
      console.log('Search:', command.params);
      break;
  }
}
