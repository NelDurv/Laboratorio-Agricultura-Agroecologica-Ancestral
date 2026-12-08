import { useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

const BASE_URL = 'https://agriculturaantigua.com';
const SITE_NAME = 'Agricultura Agroecológica Ancestral';

const ROUTE_CONFIG: Record<string, { title: string; description: string; type: string }> = {
  '/': {
    title: 'Agricultura Agroecológica Ancestral - Sabiduría Milenaria para el Cultivo del Presente',
    description: 'Plataforma educativa de agricultura orgánica con asistente IA. Cursos, documentos, recetas y glosario agroecológico.',
    type: 'website',
  },
  '/campus': {
    title: 'Campus - Cursos Agroecológicos',
    description: '42 cursos de agroecología: desde fundamentos hasta técnicas avanzadas de biofabricación, nutrición vegetal y agroforestería.',
    type: 'website',
  },
  '/biblioteca': {
    title: 'Biblioteca - Documentos Técnicos y Guías',
    description: '9 documentos técnicos sobre compostaje, identificación de plagas, abonos verdes, micorrizas y agroforestería.',
    type: 'website',
  },
  '/recursos': {
    title: 'Recursos - Recetas, Glosario y Herramientas',
    description: 'Recetas de biofertilizantes, caldos minerales, glosario de 1,383 términos y calculadoras agroecológicas.',
    type: 'website',
  },
  '/comunidad': {
    title: 'Comunidad - Preguntas Frecuentes y Experiencias',
    description: '2,934 preguntas y respuestas de agricultores. Haz tu pregunta y comparte tu experiencia.',
    type: 'website',
  },
  '/instituciones': {
    title: 'Instituciones - Organizaciones Aliadas',
    description: 'Red de instituciones, universidades y organizaciones que promueven la agroecología ancestral.',
    type: 'website',
  },
};

interface SEOProps {
  title?: string;
  description?: string;
  image?: string;
  type?: 'website' | 'article' | 'course' | 'howto';
  jsonLd?: Record<string, any>;
  noIndex?: boolean;
}

export function SEOHead({ 
  title, 
  description, 
  image = '/og-default.jpg',
  type = 'website',
  jsonLd,
  noIndex = false,
}: SEOProps) {
  const location = useLocation();
  
  const routeConfig = ROUTE_CONFIG[location.pathname] || { title: '', description: '', type: 'website' };
  const pageTitle = title || routeConfig.title || SITE_NAME;
  const pageDescription = description || routeConfig.description || 'Plataforma educativa de agricultura agroecológica ancestral.';
  const pageType = type || routeConfig.type || 'website';
  const pageImage = image || `${BASE_URL}/og-default.jpg`;
  const url = `${BASE_URL}${location.pathname}`;
  
  // JSON-LD dinámico
  const structuredData = jsonLd || {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${BASE_URL}/#organization`,
        name: SITE_NAME,
        url: BASE_URL,
        logo: `${BASE_URL}/logo.png`,
        sameAs: [
          'https://facebook.com/agricultura-antigua',
          'https://youtube.com/agricultura-antigua',
        ],
      },
      {
        '@type': 'WebSite',
        '@id': `${BASE_URL}/#website`,
        url: BASE_URL,
        name: SITE_NAME,
        publisher: { '@id': `${BASE_URL}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${BASE_URL}/buscar?q={search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };

  return (
    <Helmet>
      <html lang="es" />
      <title>{title || SITE_NAME}</title>
      <meta name="description" content={pageDescription} />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta name="robots" content={noIndex ? 'noindex, nofollow' : 'index, follow'} />
      
      {/* Open Graph */}
      <meta property="og:type" content={type || 'website'} />
      <meta property="og:url" content={url} />
      <meta property="og:title" content={title || SITE_NAME} />
      <meta property="og:description" content={description || 'Plataforma educativa de agricultura agroecológica ancestral.'} />
      <meta property="og:image" content={image || `${BASE_URL}/og-default.jpg`} />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:locale" content="es_ES" />
      
      {/* Twitter Card */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:url" content={url} />
      <meta name="twitter:title" content={title || SITE_NAME} />
      <meta name="twitter:description" content={description || 'Plataforma educativa de agricultura agroecológica ancestral.'} />
      <meta name="twitter:image" content={image || `${BASE_URL}/og-default.jpg`} />
      
      {/* Canonical */}
      <link rel="canonical" href={url} />
      
      {/* JSON-LD Structured Data */}
      <script type="application/ld+json">
        {JSON.stringify(structuredData, null, 2)}
      </script>
      
      {/* Preconnect para performance */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link rel="preconnect" href="https://images.unsplash.com" crossOrigin="anonymous" />
    </Helmet>
  );
}

export { BASE_URL, SITE_NAME };