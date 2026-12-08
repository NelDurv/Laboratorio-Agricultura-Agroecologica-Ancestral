import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '../App';

vi.mock('../components/HomeSection', () => ({
  HomeSection: () => {
    throw new Error('fallo de render simulado');
  },
}));

describe('ErrorBoundary global (Q-18)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('muestra el fallback y no propaga el error técnico', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(<App />);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/Algo salió mal en esta sección/i)).toBeInTheDocument();
    expect(screen.queryByText(/fallo de render simulado/)).not.toBeInTheDocument();
    expect(errorSpy).toHaveBeenCalled();
  });
});
