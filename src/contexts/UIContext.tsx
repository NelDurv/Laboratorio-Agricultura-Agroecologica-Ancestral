import React, { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';

const A11Y_STORAGE_KEY = 'agricultura-antigua-a11y';
// Clave heredada: versiones anteriores guardaban el tema en `darkMode`.
const LEGACY_DARK_KEY = 'darkMode';

export const BASE_FONT_SIZE = 16;
export const MIN_FONT_SIZE = 12;
export const MAX_FONT_SIZE = 24;

interface A11ySettings {
  fontSize: number;
  underlineLinks: boolean;
  darkMode: boolean;
}

interface UIContextValue {
  dataSaver: boolean;
  toggleDataSaver: (val: boolean) => void;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  layoutNew: boolean;
  setLayoutNew: (val: boolean) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  fontSize: number;
  adjustFontSize: (delta: number) => void;
  underlineLinks: boolean;
  toggleUnderlineLinks: () => void;
  resetA11y: () => void;
}

const UIContext = createContext<UIContextValue | null>(null);

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
}

function readRaw(key: string): string | null {
  if (!canUseStorage()) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): void {
  if (!canUseStorage()) return;
  try {
    localStorage.setItem(key, value);
  } catch {
    /* almacenamiento no disponible (modo privado) */
  }
}

function removeRaw(key: string): void {
  if (!canUseStorage()) return;
  try {
    localStorage.removeItem(key);
  } catch {
    /* noop */
  }
}

function readFlag(key: string): boolean {
  return readRaw(key) === 'true';
}

function clampFontSize(value: unknown): number {
  const parsed = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : BASE_FONT_SIZE;
  return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, parsed));
}

function loadA11ySettings(): A11ySettings {
  try {
    const raw = readRaw(A11Y_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<A11ySettings>;
      return {
        fontSize: clampFontSize(parsed.fontSize),
        underlineLinks: Boolean(parsed.underlineLinks),
        darkMode: Boolean(parsed.darkMode),
      };
    }
    // Migración: adoptar el tema guardado con la clave antigua.
    return {
      fontSize: BASE_FONT_SIZE,
      underlineLinks: false,
      darkMode: readRaw(LEGACY_DARK_KEY) === 'true',
    };
  } catch {
    return { fontSize: BASE_FONT_SIZE, underlineLinks: false, darkMode: false };
  }
}

export function UIProvider({ children }: { children: ReactNode }) {
  // H-06: los inicializadores no tocan `localStorage` fuera del navegador.
  // En SSR el primer render es determinista y la hidratación aplica lo guardado.
  const [dataSaver, setDataSaver] = useState<boolean>(() => readFlag('dataSaver'));
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => readFlag('sidebarCollapsed'));
  const [layoutNew, setLayoutNew] = useState<boolean>(() => readFlag('layoutNew'));
  const [a11y, setA11y] = useState<A11ySettings>(() => loadA11ySettings());

  // Única fuente de verdad para el tema y las preferencias de accesibilidad.
  // `dark-mode` es la clase que consumen `index.css` y sus utilidades.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark-mode', a11y.darkMode);
    root.classList.toggle('a11y-underline-links', a11y.underlineLinks);
    root.style.fontSize = `${a11y.fontSize}px`;
    writeRaw(A11Y_STORAGE_KEY, JSON.stringify(a11y));
    removeRaw(LEGACY_DARK_KEY);
  }, [a11y]);

  const toggleDataSaver = useCallback((val: boolean) => {
    setDataSaver(val);
    writeRaw("dataSaver", String(val));
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      writeRaw("sidebarCollapsed", String(next));
      return next;
    });
  }, []);

  const setLayout = useCallback((val: boolean) => {
    setLayoutNew(val);
    writeRaw("layoutNew", String(val));
  }, []);

  const toggleDarkMode = useCallback(() => {
    setA11y(prev => ({ ...prev, darkMode: !prev.darkMode }));
  }, []);

  const adjustFontSize = useCallback((delta: number) => {
    setA11y(prev => ({ ...prev, fontSize: clampFontSize(prev.fontSize + delta) }));
  }, []);

  const toggleUnderlineLinks = useCallback(() => {
    setA11y(prev => ({ ...prev, underlineLinks: !prev.underlineLinks }));
  }, []);

  const resetA11y = useCallback(() => {
    setA11y({ fontSize: BASE_FONT_SIZE, underlineLinks: false, darkMode: false });
  }, []);

  return (
    <UIContext.Provider value={{
      dataSaver, toggleDataSaver,
      sidebarCollapsed, toggleSidebar,
      layoutNew, setLayoutNew: setLayout,
      darkMode: a11y.darkMode, toggleDarkMode,
      fontSize: a11y.fontSize, adjustFontSize,
      underlineLinks: a11y.underlineLinks, toggleUnderlineLinks,
      resetA11y,
    }}>
      {children}
    </UIContext.Provider>
  );
}

export function useUI(): UIContextValue {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useUI must be used within UIProvider');
  return ctx;
}
