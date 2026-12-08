import { describe, it, expect, vi, afterEach } from 'vitest';
import { prefersReducedMotion, scrollBehavior } from '../utils/motion';

function stubMatchMedia(matches: boolean | undefined) {
  if (matches === undefined) {
    vi.stubGlobal('matchMedia', undefined);
    return;
  }
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('preferencias de movimiento (F-09)', () => {
  it('devuelve false si el entorno no soporta matchMedia', () => {
    stubMatchMedia(undefined);
    expect(prefersReducedMotion()).toBe(false);
  });

  it('detecta prefers-reduced-motion: reduce', () => {
    stubMatchMedia(true);
    expect(prefersReducedMotion()).toBe(true);
  });

  it('scrollBehavior usa smooth por defecto y auto con movimiento reducido', () => {
    stubMatchMedia(false);
    expect(scrollBehavior()).toBe('smooth');

    stubMatchMedia(true);
    expect(scrollBehavior()).toBe('auto');
  });
});
