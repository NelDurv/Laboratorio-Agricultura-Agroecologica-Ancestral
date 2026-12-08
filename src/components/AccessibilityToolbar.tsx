import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Accessibility, Moon, Sun, Minus, Plus, Type, RefreshCw, LayoutTemplate } from 'lucide-react';
import { useUI, MIN_FONT_SIZE, MAX_FONT_SIZE } from '../contexts/UIContext';

/**
 * Única interfaz de accesibilidad de la aplicación.
 * El estado (tema, tamaño de fuente y subrayado) vive en `UIContext`;
 * este componente solo lo presenta y lo modifica.
 */
export default function AccessibilityToolbar() {
  const {
    darkMode, toggleDarkMode,
    fontSize, adjustFontSize,
    underlineLinks, toggleUnderlineLinks,
    layoutNew, setLayoutNew,
    resetA11y,
  } = useUI();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const close = useCallback(() => setOpen(false), []);

  // Escape cierra el panel y devuelve el foco al botón que lo abrió.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  const handleReset = useCallback(() => {
    resetA11y();
    close();
  }, [resetA11y, close]);

  return (
    <div ref={containerRef} className="fixed left-3 bottom-8 z-50 flex flex-col items-start print:hidden">
      <button
        type="button"
        onClick={() => setOpen(value => !value)}
        className="flex flex-col items-center gap-0.5 bg-white border border-stone-200 rounded-r-xl rounded-l-none px-2 py-2.5 shadow-md hover:bg-wheat-light/20 transition-all text-stone-700 hover:text-[#2C2420]"
        aria-label="Herramientas de accesibilidad"
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="true"
        title="Herramientas de accesibilidad"
      >
        <Accessibility className="h-4 w-4" aria-hidden="true" />
        <span className="text-[8px] font-bold font-mono uppercase tracking-wider hidden md:inline leading-tight text-center">
          Accesibilidad
        </span>
      </button>

      {open && (
        <div
          id={panelId}
          role="group"
          aria-label="Ajustes de accesibilidad"
          className="mt-1 bg-white border border-stone-200 rounded-xl shadow-xl p-3 w-52 space-y-2"
        >
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-pressed={darkMode}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[11px] font-semibold transition-all ${
              darkMode
                ? 'bg-stone-800 text-stone-100'
                : 'bg-stone-100 text-stone-800 hover:bg-stone-200'
            }`}
          >
            {darkMode
              ? <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              : <Sun className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{darkMode ? 'Modo oscuro' : 'Modo claro'}</span>
          </button>

          <div className="flex items-center gap-1 px-1" role="group" aria-label="Tamaño del texto">
            <Type className="h-3.5 w-3.5 text-stone-500 shrink-0" aria-hidden="true" />
            <span className="text-[10px] font-mono text-stone-500 flex-1" aria-hidden="true">Tamaño texto</span>
            <button
              type="button"
              onClick={() => adjustFontSize(-1)}
              disabled={fontSize <= MIN_FONT_SIZE}
              className="h-7 w-7 flex items-center justify-center rounded-lg bg-stone-100 hover:bg-stone-200 disabled:opacity-30 transition-all text-stone-700"
              aria-label="Reducir tamaño del texto"
            >
              <Minus className="h-3 w-3" aria-hidden="true" />
            </button>
            <span className="text-[11px] font-mono font-bold w-6 text-center text-stone-700" aria-live="polite">
              {fontSize}
            </span>
            <button
              type="button"
              onClick={() => adjustFontSize(1)}
              disabled={fontSize >= MAX_FONT_SIZE}
              className="h-7 w-7 flex items-center justify-center rounded-lg bg-stone-100 hover:bg-stone-200 disabled:opacity-30 transition-all text-stone-700"
              aria-label="Aumentar tamaño del texto"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={toggleUnderlineLinks}
            aria-pressed={underlineLinks}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[11px] font-semibold transition-all ${
              underlineLinks
                ? 'bg-amber-100 text-amber-900'
                : 'bg-stone-100 text-stone-800 hover:bg-stone-200'
            }`}
          >
            <span className="text-sm leading-none" aria-hidden="true">U</span>
            <span>Subrayar enlaces</span>
          </button>

          {/* F-02: el contexto ya exponía `layoutNew`; ahora hay un control real. */}
          <button
            type="button"
            onClick={() => setLayoutNew(!layoutNew)}
            aria-pressed={layoutNew}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[11px] font-semibold transition-all ${
              layoutNew
                ? 'bg-emerald-100 text-emerald-900'
                : 'bg-stone-100 text-stone-800 hover:bg-stone-200'
            }`}
          >
            <LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{layoutNew ? 'Diseño nuevo' : 'Diseño clásico'}</span>
          </button>

          <div className="border-t border-stone-100 pt-2">
            <button
              type="button"
              onClick={handleReset}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-mono text-stone-500 hover:text-stone-700 hover:bg-stone-100 transition-all"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>Restablecer</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
