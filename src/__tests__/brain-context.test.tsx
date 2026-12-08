import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { BrainProvider, useBrain, type Message } from '../contexts/BrainContext';
import { MAX_STORED_MESSAGES } from '../core/persistence';

function BrainProbe() {
  const { messages, sendMessage, clearConversation, pendingClarifications } = useBrain();

  return (
    <div>
      <span data-testid="count">{messages.length}</span>
      <span data-testid="first">{messages[0]?.id}</span>
      <span data-testid="last">{messages[messages.length - 1]?.id}</span>
      <span data-testid="pending">{pendingClarifications ? pendingClarifications.length : 0}</span>
      <button type="button" onClick={clearConversation}>limpiar</button>
      <button type="button" onClick={() => sendMessage('Quiero aprender sobre compostaje')}>enviar</button>
    </div>
  );
}

function seedHistory(total: number) {
  const messages: Message[] = [
    { id: 'system-welcome', role: 'system', content: 'Bienvenido', timestamp: 1 },
    ...Array.from({ length: total }, (_, i) => ({
      id: `msg-${i + 1}`,
      role: (i % 2 === 0 ? 'user' : 'assistant') as Message['role'],
      content: `mensaje ${i + 1}`,
      timestamp: i + 2,
    })),
  ];
  localStorage.setItem('aa_messages', JSON.stringify(messages));
}

describe('BrainContext — historial acotado y conversación (Q-16)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('restaura el historial recortado conservando la bienvenida', async () => {
    seedHistory(120);

    render(<BrainProvider><BrainProbe /></BrainProvider>);

    await waitFor(() => expect(screen.getByTestId('count').textContent).toBe(String(MAX_STORED_MESSAGES)));
    expect(screen.getByTestId('first').textContent).toBe('system-welcome');
  });

  it('clearConversation deja solo el mensaje de bienvenida', async () => {
    seedHistory(30);
    render(<BrainProvider><BrainProbe /></BrainProvider>);

    await waitFor(() => expect(screen.getByTestId('count').textContent).toBe('31'));

    fireEvent.click(screen.getByText('limpiar'));

    await waitFor(() => expect(screen.getByTestId('count').textContent).toBe('1'));
    expect(screen.getByTestId('first').textContent).toBe('system-welcome');
  });

  it('sendMessage añade usuario y respuesta sin superar el tope', async () => {
    render(<BrainProvider><BrainProbe /></BrainProvider>);

    expect(screen.getByTestId('count').textContent).toBe('1');
    fireEvent.click(screen.getByText('enviar'));

    await waitFor(() => {
      expect(screen.getByTestId('count').textContent).toBe('3');
    });
    expect(Number(screen.getByTestId('count').textContent)).toBeLessThanOrEqual(MAX_STORED_MESSAGES);
  });
});
