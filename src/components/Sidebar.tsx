import { Link, useLocation } from 'react-router-dom';
import {
  Home, Compass, BookOpen, FlaskConical, Users, Building2, ChevronLeft, ChevronRight, Sparkles
} from 'lucide-react';
import { useUI } from '../contexts';

const NAV_ITEMS = [
  { path: '/', label: 'Inicio', icon: Home },
  { path: '/campus', label: 'Campus', icon: Compass },
  { path: '/biblioteca', label: 'Biblioteca', icon: BookOpen },
  { path: '/recursos', label: 'Recursos', icon: FlaskConical },
  { path: '/comunidad', label: 'Preguntas Frecuentes', icon: Users },
  { path: '/instituciones', label: 'Instituciones', icon: Building2 },
];

export function Sidebar() {
  const location = useLocation();
  const { sidebarCollapsed, toggleSidebar } = useUI();

  return (
    <aside
      aria-label="Barra lateral"
      className={`h-full flex flex-col bg-gradient-to-b from-[#1a3a18] to-[#0d1f0c] transition-all duration-300 ${
        sidebarCollapsed ? 'w-[64px]' : 'w-[220px]'
      }`}
    >
      {/* Logo + toggle */}
      <div className="flex items-center h-16 px-3 border-b border-white/10 shrink-0">
        <Link to="/" className="flex items-center gap-3 min-w-0 flex-1">
          <img src="/Inca.png" alt="Logo" className="h-9 w-9 shrink-0 rounded-lg" />
          {!sidebarCollapsed && (
            <span className="text-sm font-bold text-white truncate">
              Laboratorio Respaldo Terra
            </span>
          )}
        </Link>
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? 'Expandir menú lateral' : 'Contraer menú lateral'}
          aria-expanded={!sidebarCollapsed}
          aria-controls="sidebar-nav"
          className="h-7 w-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-white/50 hover:text-white transition-colors shrink-0"
        >
          {sidebarCollapsed
            ? <ChevronRight className="h-4 w-4" aria-hidden="true" />
            : <ChevronLeft className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>

      {/* Nav items */}
      <nav id="sidebar-nav" aria-label="Navegación principal" className="flex-1 overflow-y-auto px-2 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const isActive = location.pathname === item.path;
          const Icon = item.icon;
          return (
            <Link
              key={item.path}
              to={item.path}
              aria-current={isActive ? 'page' : undefined}
              aria-label={sidebarCollapsed ? item.label : undefined}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-white/15 text-white shadow-sm'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
              title={sidebarCollapsed ? item.label : undefined}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Bottom section */}
      {!sidebarCollapsed && (
        <div className="px-3 py-4 border-t border-white/10 shrink-0">
          <Link
            to="/academia"
            aria-current={location.pathname.startsWith('/academia') ? 'page' : undefined}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-white/50 hover:text-white hover:bg-white/5 transition-all"
          >
            <Sparkles className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Mi progreso</span>
          </Link>
        </div>
      )}
    </aside>
  );
}
