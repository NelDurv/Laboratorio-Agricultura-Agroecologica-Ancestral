import React, { lazy } from 'react';
import { BrowserRouter, Routes, Route, useLocation, useParams, Navigate } from 'react-router-dom';
import { AuthProvider, ProgressProvider, UIProvider, BrainProvider } from './contexts';
import { HelmetProvider } from 'react-helmet-async';
import Layout from './layouts/Layout';
import { HomeSection } from './components/HomeSection';
import NotFoundSection from './components/NotFoundSection';
import { ErrorBoundary } from './components/errors/ErrorBoundary';

const CampusSection = lazy(() => import('./components/CampusSection'));
const BibliotecaSection = lazy(() => import('./components/BibliotecaSection'));
const AcademiaSection = lazy(() => import('./components/AcademiaSection'));
const ComunidadSection = lazy(() => import('./components/ComunidadSection'));
const RecursosSection = lazy(() => import('./components/RecursosSection'));
const InstitucionesSection = lazy(() => import('./components/InstitucionesSection'));
const AIReadySection = lazy(() => import('./components/AIReadySection'));

// Nota: no se usa Chakra UI en ningún componente. `ChakraProvider` + el sistema
// de tema solo se importaban aquí y arrastraban @chakra-ui/react y @emotion al
// bundle inicial (N-05). Tailwind 4 ya aplica su propio preflight/reset.
function Providers({ children }: { children: React.ReactNode }) {
  return (
    <HelmetProvider>
      <UIProvider>
        <AuthProvider>
          <ProgressProvider>
            <BrainProvider>
              {children}
            </BrainProvider>
          </ProgressProvider>
        </AuthProvider>
      </UIProvider>
    </HelmetProvider>
  );
}

/**
 * Las rutas viven dentro de un boundary propio: un fallo de una sección no
 * desmonta la navegación y el boundary se reintenta al cambiar de ruta.
 */

/**
 * `/campus/:courseId` nunca abrió el curso: `CampusSection` no lee `useParams`.
 * El detalle de un curso vive en Academia, que sí lo soporta, así que el enlace
 * antiguo redirige allí en lugar de mostrar el catálogo como si nada.
 */
function CampusCourseRedirect() {
  const { courseId } = useParams();
  return <Navigate to={courseId ? `/academia/${encodeURIComponent(courseId)}` : '/campus'} replace />;
}

function AppRoutes() {
  const location = useLocation();
  return (
    <ErrorBoundary resetKey={location.pathname}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomeSection />} />
          <Route path="campus" element={<CampusSection />} />
          <Route path="campus/:courseId" element={<CampusCourseRedirect />} />
          <Route path="biblioteca" element={<BibliotecaSection />} />
          <Route path="biblioteca/:docId" element={<BibliotecaSection />} />
          <Route path="academia" element={<AcademiaSection />} />
          <Route path="academia/:courseId" element={<AcademiaSection />} />
          <Route path="comunidad" element={<ComunidadSection />} />
          <Route path="aiready" element={<AIReadySection />} />
          <Route path="recursos" element={<RecursosSection />} />
          <Route path="instituciones" element={<InstitucionesSection />} />
          <Route path="*" element={<NotFoundSection />} />
        </Route>
      </Routes>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    // Q-18: dos redes de seguridad. La exterior cubre fallos de proveedores;
    // la interior (AppRoutes) aísla las páginas y se reinicia al navegar.
    <ErrorBoundary>
      <Providers>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </Providers>
    </ErrorBoundary>
  );
}
