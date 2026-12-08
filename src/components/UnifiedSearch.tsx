import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useBrain } from '../contexts/BrainContext';

interface SearchResult {
  chunkId: string;
  text: string;
  source: string;
  sourceType: string;
  title: string;
  tags: string[];
  score: number;
}

interface UnifiedSearchProps {
  className?: string;
}

export default function UnifiedSearch({ className = '' }: UnifiedSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [showResults, setShowResults] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const { dispatchViewAction } = useBrain();
  const navigate = useNavigate();

  const search = useCallback(async (q: string) => {
    if (!q.trim() || q.length < 2) {
      setResults([]);
      return;
    }
    // Cancela la peticion anterior: evita que una respuesta lenta pise a otra
    // mas reciente cuando el usuario sigue escribiendo.
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const response = await fetch(
        `/api/search/unified?q=${encodeURIComponent(q.trim())}&topK=10`,
        { signal: controller.signal }
      );
      if (!response.ok) throw new Error(`Search failed (${response.status})`);
      const data = await response.json();
      const items: SearchResult[] = Array.isArray(data.results) ? data.results : [];
      setResults(items);
      setSelectedIndex(items.length > 0 ? 0 : -1);
      // El dropdown no se abria al escribir: `showResults` solo cambiaba en
      // onFocus, que ocurre antes de que llegue la primera respuesta.
      setShowResults(true);
    } catch (error) {
      if ((error as Error)?.name === 'AbortError') return;
      console.error('Search error:', error);
      setResults([]);
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);

  const handleResultClick = useCallback((result: SearchResult) => {
    setShowResults(false);
    setQuery('');

    // Navigate based on source type
    if (result.sourceType === 'course' || result.sourceType === 'course32') {
      // Los aciertos del RAG traen ids `rag-*`, que no son ids de curso: en ese
      // caso se abre el catálogo en lugar de un detalle inexistente.
      if (result.source.startsWith('rag-')) {
        navigate('/campus');
      } else {
        navigate(`/academia/${encodeURIComponent(result.source)}`);
      }
    } else if (result.sourceType === 'biblioteca') {
      dispatchViewAction({ type: 'biblioteca-filter', payload: { search: result.title } });
      navigate('/biblioteca');
    } else if (result.sourceType === 'glossary') {
      // Debt: los documentos del glosario llegan agrupados ("Glosario: ...").
      // Cuando el acierto es un término suelto se filtra y se desplaza a él.
      const term = result.title.startsWith('Glosario:') ? undefined : result.title;
      navigate('/recursos', { state: { tab: 'glosario', term } });
    } else if (result.sourceType === 'receta') {
      navigate('/recursos');
    } else if (result.sourceType === 'comunidad') {
      navigate('/comunidad');
    } else {
      // Default: open in chat with context
      navigate('/');
    }
  }, [navigate, dispatchViewAction]);

  useEffect(() => {
    const timer = setTimeout(() => {
      search(query);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, search]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!showResults || results.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => Math.min(prev + 1, results.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (selectedIndex >= 0 && results[selectedIndex]) {
          handleResultClick(results[selectedIndex]);
        }
      } else if (e.key === 'Escape') {
        setShowResults(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showResults, results, selectedIndex, handleResultClick]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (inputRef.current && !inputRef.current.contains(e.target as Node) &&
          resultsRef.current && !resultsRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleFocus = () => {
    if (query.length >= 2 && results.length > 0) {
      setShowResults(true);
    }
  };

  return (
    <div className={`relative ${className}`}>
      <div className="relative">
        <label htmlFor="unified-search" className="sr-only">Buscar en toda la plataforma</label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" aria-hidden="true" />
          <input
            ref={inputRef}
            id="unified-search"
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onFocus={handleFocus}
            onBlur={() => setTimeout(() => setShowResults(false), 200)}
            placeholder="Buscar cursos, documentos, recetas, glosario..."
            className="w-full sm:w-72 pl-10 pr-10 py-2 text-sm border border-stone-200 rounded-full bg-white/90 backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-forest/50 focus:border-transparent transition-all placeholder:text-stone-400 [&::-webkit-search-cancel-button]:hidden"
            autoComplete="off"
            role="combobox"
            aria-autocomplete="list"
            aria-label="Buscar en toda la plataforma"
            aria-expanded={showResults && results.length > 0}
            aria-controls="search-results"
            aria-activedescendant={selectedIndex >= 0 ? `search-result-${selectedIndex}` : undefined}
          />
          {query && (
            <button
              onClick={() => { setQuery(''); setResults([]); inputRef.current?.focus(); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-600 transition-colors"
              aria-label="Limpiar búsqueda"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          {loading && (
            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-forest animate-spin" aria-hidden="true" />
          )}
        </div>
      </div>

      {showResults && results.length > 0 && (
        <div
          ref={resultsRef}
          id="search-results"
          role="listbox"
          className="absolute top-full left-0 right-0 mt-2 bg-white border border-stone-200 rounded-xl shadow-xl overflow-hidden z-50 max-h-96 overflow-y-auto"
        >
          {results.map((result, index) => (
            <button
              key={result.chunkId}
              id={`search-result-${index}`}
              role="option"
              aria-selected={index === selectedIndex}
              onClick={() => handleResultClick(result)}
              onMouseEnter={() => setSelectedIndex(index)}
              className={`w-full px-4 py-3 text-left transition-colors ${
                index === selectedIndex ? 'bg-forest/10' : 'hover:bg-stone-50'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-forest/10 text-forest capitalize">
                  {result.sourceType === 'course32' ? 'curso avanzado' : result.sourceType}
                </span>
                <span className="text-xs text-stone-400">·</span>
                <span className="text-xs text-stone-500">{Math.round(result.score * 100)}%</span>
              </div>
              <p className="font-medium text-stone-900 truncate">{result.title}</p>
              <p className="text-sm text-stone-600 line-clamp-2 mt-1">{result.text.slice(0, 150)}...</p>
              {Array.isArray(result.tags) && result.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {result.tags.slice(0, 3).map(tag => (
                    <span key={tag} className="text-[10px] px-2 py-0.5 rounded bg-stone-100 text-stone-600">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {showResults && results.length === 0 && query.length >= 2 && !loading && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-stone-200 rounded-xl shadow-xl p-4 text-center z-50">
          <p className="text-stone-500 text-sm">No se encontraron resultados para "{query}"</p>
          <p className="text-xs text-stone-400 mt-1">Intenta con términos más generales</p>
        </div>
      )}
    </div>
  );
}