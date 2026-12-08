import { Link, useLocation } from 'react-router-dom';
import { Search, MessageCircle, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useBrain } from '../contexts';
import UnifiedSearch from './UnifiedSearch';

const NAV_ITEMS = [
  { path: '/', label: 'Inicio' },
  { path: '/campus', label: 'Campus' },
  { path: '/biblioteca', label: 'Biblioteca' },
  { path: '/recursos', label: 'Recursos' },
  { path: '/comunidad', label: 'Comunidad' },
  { path: '/instituciones', label: 'Instituciones' },
];

const MOBILE_NAV_ID = 'navbar-mobile-menu';

export function Navbar() {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isChatOpen, toggleChat } = useBrain();

  return (
    <nav aria-label="Navegación principal" className="sticky top-0 z-50 glass-3d border-b border-white/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 h-12">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-3 hover-lift shrink-0">
            <img src="/Inca.png" alt="Logo" className="h-8 w-8 rounded-md object-contain shadow-3d-sm" />
            <span className="text-lg font-bold text-gradient">
              Laboratorio Respaldo Terra
            </span>
          </Link>

          {/*
            Desktop Navigation: antes usaba `ml-[calc(35%+2rem)]` y aparecía desde
            `md`. Entre 768 y ~1200 px los enlaces se salían del viewport (scroll
            horizontal) y la hamburguesa estaba oculta: Recursos, Comunidad e
            Instituciones eran inalcanzables. Ahora entra en `lg`, sin margen fijo.
          */}
          <div className="hidden lg:flex items-center gap-1 xl:gap-4">
            {NAV_ITEMS.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={isActive ? 'page' : undefined}
                  className={`
                    px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-300 whitespace-nowrap
                    ${isActive
                      ? 'bg-gradient-to-br from-sunset/20 to-gold/20 text-sunset shadow-3d-sm'
                      : 'text-gray-700 hover:bg-white/50 hover:shadow-3d-sm'
                    }
                  `}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          {/* Actions */}
          <div className="flex items-center space-x-1 sm:space-x-3 shrink-0">
            {/*
              Buscador global del header. `UnifiedSearch` existia pero no estaba
              montado (solo un enlace a Biblioteca): sus resultados nunca se
              veian. En movil se mantiene el enlace como acceso rapido.
            */}
            <div className="hidden md:block">
              <UnifiedSearch />
            </div>
            <Link
              to="/biblioteca"
              aria-label="Buscar en la biblioteca"
              title="Buscar en la biblioteca"
              className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/50 transition-all hover-lift"
            >
              <Search className="w-5 h-5 text-gray-700" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={toggleChat}
              aria-label={isChatOpen ? 'Ocultar asistente' : 'Abrir asistente'}
              aria-expanded={isChatOpen}
              aria-controls="conversation-column"
              title={isChatOpen ? 'Ocultar asistente' : 'Abrir asistente'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/50 transition-all hover-lift"
            >
              <MessageCircle className="w-5 h-5 text-gray-700" aria-hidden="true" />
            </button>

            {/* Mobile menu button */}
            <button
              type="button"
              className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/50"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
              aria-expanded={mobileMenuOpen}
              aria-controls={MOBILE_NAV_ID}
            >
              {mobileMenuOpen
                ? <X className="w-5 h-5" aria-hidden="true" />
                : <Menu className="w-5 h-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div id={MOBILE_NAV_ID} className="lg:hidden py-4 space-y-2">
            {NAV_ITEMS.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`
                    block px-4 py-2 rounded-lg text-sm font-medium transition-all
                    ${isActive
                      ? 'bg-gradient-to-br from-sunset/20 to-gold/20 text-sunset'
                      : 'text-gray-700 hover:bg-white/50'
                    }
                  `}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </nav>
  );
}
