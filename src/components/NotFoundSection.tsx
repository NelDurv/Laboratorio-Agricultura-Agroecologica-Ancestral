import { Link } from 'react-router-dom';
import { Home, BookOpen, Compass } from 'lucide-react';

/**
 * Ruta comodín (`*`). Antes, una URL desconocida no montaba ni el `Layout` y el
 * usuario veía una pantalla en blanco: sin navegación, sin mensaje y sin salida.
 * Ahora devuelve una página 404 dentro del layout, con título y accesos útiles.
 */
export default function NotFoundSection() {
  return (
    <section className="max-w-2xl mx-auto py-10 sm:py-14 text-center" aria-labelledby="not-found-title">
      <p className="font-mono text-[11px] tracking-[0.35em] uppercase text-stone-500">Error 404</p>

      <span
        className="mt-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-wheat-light/40 text-forest"
        aria-hidden="true"
      >
        <Compass className="h-7 w-7" />
      </span>

      <h1 id="not-found-title" className="mt-4 font-serif text-3xl sm:text-4xl font-bold text-stone-900">
        No encontramos esta página
      </h1>

      <p className="mt-3 text-sm text-stone-600 leading-relaxed">
        El enlace puede estar mal escrito o el recurso pudo moverse. Puedes volver al inicio o
        buscar el contenido en la biblioteca y el campus.
      </p>

      <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
        <Link
          to="/"
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-forest px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-forest-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          Volver al inicio
        </Link>
        <Link
          to="/biblioteca"
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-stone-800 transition-colors hover:border-forest hover:text-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          Ir a la biblioteca
        </Link>
      </div>
    </section>
  );
}
