import { API_ENDPOINTS } from './routes/status';

/**
 * Swagger se genera desde el manifiesto real (`API_ENDPOINTS`).
 * Antes documentaba 17 rutas de una API que ya no existía (N-21).
 * Para añadir detalle a un endpoint, agregar una entrada en DETAILS con la
 * clave `${METHOD} ${path}` (el path tal como está en el manifiesto, con `:id`).
 */

interface OperationDetail {
  summary: string;
  description?: string;
  tags?: string[];
  parameters?: Array<Record<string, any>>;
  requestBody?: Record<string, any>;
  responseDescription?: string;
  errors?: Record<string, { description: string }>;
  security?: Array<Record<string, string[]>>;
}

const queryParam = (name: string, description: string, required = false) => ({
  name, in: 'query', required, schema: { type: 'string' }, description,
});

const pathParam = (description: string) => ({
  name: 'id', in: 'path', required: true, schema: { type: 'string' }, description,
});

const jsonBody = (properties: Record<string, any>, required: string[] = []) => ({
  required: required.length > 0,
  content: {
    'application/json': {
      schema: { type: 'object', required, properties },
    },
  },
});

const DETAILS: Record<string, OperationDetail> = {
  'GET /api/health': {
    summary: 'Health check',
    tags: ['Sistema'],
    description: 'Estado del proceso, uptime y memoria.',
  },
  'GET /api/metrics': {
    summary: 'Métricas Prometheus',
    tags: ['Sistema'],
    description: 'Requiere `x-api-key` en producción (D-13).',
  },
  'GET /api/docs': { summary: 'Swagger UI', tags: ['Sistema'] },
  'GET /api/status': {
    summary: 'Estado y manifiesto de endpoints',
    tags: ['Sistema'],
    description: 'Lista los endpoints realmente montados en esta instancia.',
  },
  'GET /api/sitemap.xml': { summary: 'Sitemap XML', tags: ['SEO'] },

  'GET /api/rag/search': {
    summary: 'Búsqueda semántica',
    tags: ['RAG'],
    parameters: [
      queryParam('q', 'Consulta', true),
      { name: 'topK', in: 'query', schema: { type: 'integer', default: 10, maximum: 50 } },
      queryParam('type', 'Filtrar por sourceType'),
      queryParam('tags', 'Tags separados por comas'),
    ],
    errors: { '400': { description: 'Parámetros inválidos (Zod)' } },
  },
  'GET /api/rag/status': {
    summary: 'Estado de ChromaDB',
    tags: ['RAG'],
    description: 'Colección, número de vectores y disponibilidad.',
  },
  'GET /api/rag/answer': {
    summary: 'Respuesta generada (Gemini + RAG)',
    tags: ['RAG'],
    parameters: [queryParam('q', 'Pregunta (máx. 500 caracteres)', true)],
    errors: { '400': { description: 'Falta `q` o excede 500 caracteres' }, '429': { description: 'Rate limit' } },
  },
  'POST /api/rag/reindex': {
    summary: 'Reindexar el corpus',
    tags: ['RAG'],
    description: 'Requiere `x-api-key`.',
    security: [{ ApiKeyAuth: [] }],
    errors: { '401': { description: 'API key ausente o inválida' }, '429': { description: 'Rate limit' } },
  },
  'POST /api/rag/learn': {
    summary: 'Guardar una respuesta aprendida',
    tags: ['RAG'],
    description: 'Requiere `x-api-key`. Persiste sin reindexar.',
    security: [{ ApiKeyAuth: [] }],
    requestBody: jsonBody({
      question: { type: 'string', maxLength: 500 },
      answer: { type: 'string', maxLength: 5000 },
      intent: { type: 'string' },
    }, ['question', 'answer']),
    errors: { '400': { description: 'Body inválido (Zod)' }, '401': { description: 'API key inválida' }, '413': { description: 'Body > 100 KB' } },
  },

  'GET /api/agrovoc': {
    summary: 'Vocabulario AGROVOC',
    tags: ['Datos'],
    parameters: [
      queryParam('q', 'Filtrar conceptos'),
      queryParam('resolve', 'Texto a resolver a IDs AGROVOC'),
    ],
  },
  'GET /api/agrovoc/:id': {
    summary: 'Concepto AGROVOC',
    tags: ['Datos'],
    parameters: [pathParam('ID del concepto (ej: c_7156)')],
    errors: { '404': { description: 'Concepto no encontrado' } },
  },

  'GET /api/knowledge/search': {
    summary: 'Búsqueda híbrida del motor',
    tags: ['Conocimiento'],
    parameters: [queryParam('q', 'Consulta', true), queryParam('type', 'Tipo'), queryParam('category', 'Categoría')],
    errors: { '400': { description: 'Falta `q`' } },
  },
  'GET /api/search/unified': {
    summary: 'Búsqueda unificada del header',
    tags: ['Conocimiento'],
    description:
      'Fachada del KnowledgeEngine (markdown + RAG) para el buscador del header. Normaliza los resultados al shape de la UI.',
    parameters: [
      queryParam('q', 'Consulta (máx. 200 caracteres)', true),
      { name: 'topK', in: 'query', schema: { type: 'integer', default: 10, maximum: 20 } },
    ],
    errors: { '400': { description: 'Falta `q`' } },
  },
  'GET /api/knowledge/list': {
    summary: 'Listado del índice de biblioteca',
    tags: ['Conocimiento'],
    parameters: [queryParam('type', 'Tipo de recurso'), queryParam('limit', 'Máximo de resultados')],
  },
  'GET /api/knowledge/community-qa': { summary: 'Q&A de la comunidad', tags: ['Conocimiento'] },
  'POST /api/knowledge/community-question': {
    summary: 'Enviar una pregunta a la comunidad',
    tags: ['Conocimiento'],
    requestBody: jsonBody({
      name: { type: 'string', maxLength: 120 },
      contactType: { type: 'string', enum: ['correo', 'telefono', 'whatsapp', 'telegram', 'otro'] },
      contact: { type: 'string', maxLength: 200 },
      phone: { type: 'string', maxLength: 40 },
      question: { type: 'string', maxLength: 2000 },
    }, ['name', 'contactType', 'contact', 'question']),
    errors: { '400': { description: 'Datos inválidos (Zod)' }, '413': { description: 'Body > 100 KB' }, '429': { description: 'Rate limit' } },
  },
  'GET /api/knowledge/courses': {
    summary: 'Catálogo docente de la Academia con módulos',
    tags: ['Conocimiento'],
    errors: { '404': { description: 'Export de contenido no encontrado' } },
  },
  'GET /api/knowledge/course/:id': {
    summary: 'Curso completo',
    tags: ['Conocimiento'],
    parameters: [pathParam('ID del curso')],
    errors: { '404': { description: 'Curso no encontrado' } },
  },
  'GET /api/knowledge/document/:id': {
    summary: 'Documento de biblioteca',
    tags: ['Conocimiento'],
    parameters: [pathParam('ID del documento')],
    errors: { '404': { description: 'Documento no encontrado' } },
  },
  'GET /api/knowledge/status': { summary: 'Estado del motor de conocimiento', tags: ['Conocimiento'] },
  'POST /api/knowledge/ask': {
    summary: 'Preguntar al motor',
    tags: ['Conocimiento'],
    requestBody: jsonBody({ question: { type: 'string', maxLength: 500 } }, ['question']),
    errors: { '400': { description: 'Body inválido' } },
  },
};

const paths: Record<string, any> = {};

for (const endpoint of API_ENDPOINTS) {
  const openApiPath = endpoint.path.replace(/:([^/]+)/g, '{$1}');
  const pathItem = (paths[openApiPath] ??= {});

  for (const method of endpoint.methods) {
    const detail = DETAILS[`${method} ${endpoint.path}`];
    const base = detail ?? { summary: `${method} ${endpoint.path}` };
    pathItem[method.toLowerCase()] = {
      summary: base.summary,
      ...(base.description ? { description: base.description } : {}),
      ...(base.tags ? { tags: base.tags } : {}),
      ...(base.parameters ? { parameters: base.parameters } : {}),
      ...(base.requestBody ? { requestBody: base.requestBody } : {}),
      ...(base.security ? { security: base.security } : {}),
      responses: {
        '200': { description: base.responseDescription ?? 'OK' },
        ...(base.errors ?? {}),
      },
    };
  }
}

const spec = {
  openapi: '3.0.0',
  info: {
    title: 'Laboratorio Respaldo Terra API',
    version: '2.0.0',
    description: `API REST del campus digital y base de conocimientos de agricultura sostenible. ${API_ENDPOINTS.length} endpoints reales, generados desde el manifiesto de /api/status.`,
    contact: { name: 'Laboratorio Respaldo Terra', url: process.env.SITE_URL || 'https://agriculturaantigua.com' },
  },
  servers: [
    { url: 'http://localhost:3001', description: 'Development' },
    { url: process.env.SITE_URL || 'https://agriculturaantigua.com', description: 'Production' },
  ],
  components: {
    securitySchemes: {
      ApiKeyAuth: { type: 'apiKey', in: 'header', name: 'x-api-key' },
    },
  },
  paths,
};

export const openapiSpec = spec;
