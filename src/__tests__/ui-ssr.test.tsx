import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { UIProvider, useUI } from '../contexts/UIContext';
import AccessibilityToolbar from '../components/AccessibilityToolbar';

function LayoutProbe() {
  const { layoutNew } = useUI();
  return <span>{layoutNew ? 'nuevo' : 'clasico'}</span>;
}

describe('UIContext en SSR (H-06)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renderiza sin window ni localStorage', () => {
    vi.stubGlobal('window', undefined);
    vi.stubGlobal('localStorage', undefined);

    const html = renderToString(
      <UIProvider>
        <LayoutProbe />
      </UIProvider>,
    );

    expect(html).toContain('clasico');
  });
});

describe('UIContext en navegador', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('el toggle de diseño (F-02) cambia y persiste layoutNew', () => {
    render(
      <UIProvider>
        <AccessibilityToolbar />
        <LayoutProbe />
      </UIProvider>,
    );

    expect(screen.getByText('clasico')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Herramientas de accesibilidad/i }));
    const toggle = screen.getByRole('button', { name: /Diseño clásico/i });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(toggle);

    expect(screen.getByText('nuevo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Diseño nuevo/i })).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem('layoutNew')).toBe('true');
  });

  it('no lanza si localStorage rechaza la escritura', () => {
    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('modo privado');
    });
    try {
      render(
        <UIProvider>
          <AccessibilityToolbar />
        </UIProvider>,
      );
      fireEvent.click(screen.getByRole('button', { name: /Herramientas de accesibilidad/i }));
      expect(() => fireEvent.click(screen.getByRole('button', { name: /Diseño clásico/i }))).not.toThrow();
    } finally {
      setItem.mockRestore();
    }
  });
});
