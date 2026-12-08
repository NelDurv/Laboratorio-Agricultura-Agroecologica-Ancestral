import { useEffect, useState } from 'react';

const MOBILE_QUERY = '(max-width: 767px)';
const BELOW_DESKTOP_QUERY = '(max-width: 1023px)';

function getInitialMatch(query: string): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(query).matches
    : false;
}

/** Media query reactiva y segura en SSR. */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => getInitialMatch(query));

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia(query);
    const onChange = (event: MediaQueryListEvent) => setMatches(event.matches);

    setMatches(mediaQuery.matches);
    mediaQuery.addEventListener('change', onChange);
    return () => mediaQuery.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}

/** Viewport móvil (breakpoint `md` de Tailwind). */
export function useIsMobile(): boolean {
  return useMediaQuery(MOBILE_QUERY);
}

/** Viewport sin la columna lateral de escritorio (breakpoint `lg`). */
export function useIsBelowDesktop(): boolean {
  return useMediaQuery(BELOW_DESKTOP_QUERY);
}
