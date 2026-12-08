import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { breadcrumbList, webPage, toJsonLdScript } from '../core/seo/jsonld';
import { ROUTE_META, resolveRouteMeta } from '../constants/routeMeta';

const BASE_URL = 'https://agriculturaantigua.com';
const OG_IMAGE = `${BASE_URL}/og-default.jpg`;
const OG_IMAGE_ALT = 'Infografía del campus agroecológico: cursos, biblioteca y asistente de IA';

function injectScript(id: string, json: string) {
  const existing = document.getElementById(id);
  if (existing) existing.remove();
  const script = document.createElement('script');
  script.id = id;
  script.type = 'application/ld+json';
  script.textContent = json;
  document.head.appendChild(script);
}

function setMeta(name: string, content: string) {
  let el = document.querySelector(`meta[name="${name}"], meta[property="${name}"]`);
  if (el) {
    el.setAttribute('content', content);
    return;
  }
  el = document.createElement('meta');
  // Open Graph usa `property`; Twitter Cards usa `name` (especificación propia).
  el.setAttribute(name.startsWith('og:') ? 'property' : 'name', name);
  el.setAttribute('content', content);
  document.head.appendChild(el);
}

export default function StructuredData() {
  const location = useLocation();

  useEffect(() => {
    const pageMeta = resolveRouteMeta(location.pathname);
    const title = pageMeta.title;
    const desc = pageMeta.description;

    // Update document title + meta tags
    document.title = title;
    setMeta('description', desc);
    setMeta('og:title', title);
    setMeta('og:description', desc);
    setMeta('og:url', `${BASE_URL}${location.pathname}`);
    setMeta('og:site_name', 'Laboratorio Respaldo Terra');
    setMeta('og:image', OG_IMAGE);
    setMeta('og:image:alt', OG_IMAGE_ALT);
    setMeta('og:image:width', '1200');
    setMeta('og:image:height', '630');
    setMeta('twitter:title', title);
    setMeta('twitter:description', desc);
    setMeta('twitter:image', OG_IMAGE);
    setMeta('twitter:image:alt', OG_IMAGE_ALT);

    /*
     * Organization y WebSite viven como JSON-LD estático en `index.html`.
     * Inyectarlos también aquí duplicaba entidades con el mismo `@id`; el
     * breadcrumb y el WebPage sí dependen de la ruta y se generan en cliente.
     */
    const scripts: { id: string; json: string }[] = [];

    // Breadcrumb
    const crumbs = [{ name: 'Inicio', url: '/' }];
    const pathParts = location.pathname.split('/').filter(Boolean);
    let acc = '';
    for (const part of pathParts) {
      acc += `/${part}`;
      const meta = ROUTE_META[acc];
      crumbs.push({ name: meta?.title?.replace(' — Laboratorio Respaldo Terra', '') ?? part, url: acc });
    }
    scripts.push({ id: 'ld-breadcrumb', json: toJsonLdScript(breadcrumbList(crumbs)) });

    // WebPage
    scripts.push({
      id: 'ld-page',
      json: toJsonLdScript(webPage({
        name: title,
        description: desc,
        url: location.pathname,
      })),
    });

    for (const s of scripts) injectScript(s.id, s.json);

    return () => {
      for (const s of scripts) {
        const el = document.getElementById(s.id);
        if (el) el.remove();
      }
    };
  }, [location.pathname]);

  return null;
}
