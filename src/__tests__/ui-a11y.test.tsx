import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { UIProvider, useUI } from '../contexts/UIContext';
import { ErrorBoundary } from '../components/errors/ErrorBoundary';
import AccessibilityToolbar from '../components/AccessibilityToolbar';
import { Modal } from '../components/Modal';

function UIProbe() {
  const { darkMode, toggleDarkMode, fontSize, adjustFontSize, underlineLinks, toggleUnderlineLinks } = useUI();
  return (
    <div>
      <span data-testid="dark">{String(darkMode)}</span>
      <span data-testid="font">{fontSize}</span>
      <span data-testid="underline">{String(underlineLinks)}</span>
      <button type="button" onClick={toggleDarkMode}>tema</button>
      <button type="button" onClick={() => adjustFontSize(1)}>fuente+</button>
      <button type="button" onClick={toggleUnderlineLinks}>enlaces</button>
    </div>
  );
}

describe('UIContext — tema y accesibilidad unificados', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
    document.documentElement.removeAttribute('style');
  });

  afterEach(() => {
    document.documentElement.className = '';
    document.documentElement.removeAttribute('style');
  });

  it('aplica la clase dark-mode (no .dark) y guarda una sola clave', async () => {
    render(<UIProvider><UIProbe /></UIProvider>);

    fireEvent.click(screen.getByText('tema'));

    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark-mode')).toBe(true);
    });
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    const stored = JSON.parse(localStorage.getItem('agricultura-antigua-a11y') || '{}');
    expect(stored.darkMode).toBe(true);
    expect(localStorage.getItem('darkMode')).toBeNull();
  });

  it('migra la clave heredada darkMode al arrancar', () => {
    localStorage.setItem('darkMode', 'true');
    render(<UIProvider><UIProbe /></UIProvider>);

    expect(screen.getByTestId('dark').textContent).toBe('true');
    expect(document.documentElement.classList.contains('dark-mode')).toBe(true);
  });

  it('ajusta el tamaño de fuente y el subrayado con límites', async () => {
    render(<UIProvider><UIProbe /></UIProvider>);

    fireEvent.click(screen.getByText('fuente+'));
    await waitFor(() => expect(screen.getByTestId('font').textContent).toBe('17'));
    expect(document.documentElement.style.fontSize).toBe('17px');

    fireEvent.click(screen.getByText('enlaces'));
    await waitFor(() => {
      expect(document.documentElement.classList.contains('a11y-underline-links')).toBe(true);
    });
  });
});

function Bomb(): never {
  throw new Error('detalle-interno-secreto');
}

describe('ErrorBoundary', () => {
  it('oculta el mensaje técnico y ofrece reintentar', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(<ErrorBoundary><Bomb /></ErrorBoundary>);

    expect(screen.queryByText(/detalle-interno-secreto/)).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(/Algo salió mal/);
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();

    spy.mockRestore();
  });

  it('reinicia cuando cambia resetKey', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { rerender } = render(
      <ErrorBoundary resetKey="a"><Bomb /></ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();

    rerender(
      <ErrorBoundary resetKey="b"><p>contenido recuperado</p></ErrorBoundary>,
    );
    expect(screen.getByText('contenido recuperado')).toBeInTheDocument();

    spy.mockRestore();
  });
});

describe('Overlays accesibles', () => {
  it('la barra de accesibilidad expone aria-expanded y cierra con Escape', async () => {
    render(<UIProvider><AccessibilityToolbar /></UIProvider>);

    const toggle = screen.getByRole('button', { name: 'Herramientas de accesibilidad' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('group', { name: 'Ajustes de accesibilidad' })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(toggle).toHaveAttribute('aria-expanded', 'false'));
  });

  it('el Modal se monta como diálogo modal y avisa al cerrarse', () => {
    const onClose = vi.fn();
    render(
      <Modal labelledBy="dialog-title" onClose={onClose}>
        <h2 id="dialog-title">Asistente</h2>
        <p>Contenido</p>
      </Modal>,
    );

    const dialog = document.querySelector('dialog');
    expect(dialog).not.toBeNull();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('open');
    expect(screen.getByRole('dialog', { name: 'Asistente' })).toBeInTheDocument();

    fireEvent(dialog!, new Event('close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
