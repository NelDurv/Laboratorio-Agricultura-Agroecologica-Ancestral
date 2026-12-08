import express, { Router, Express } from 'express';
import { statusRouter } from './status';
import { ragRouter } from './rag';
import { agrovocRouter } from './agrovoc';
import knowledgeRoutes from './knowledge';
import { searchRouter } from './search';

/**
 * Registro central de rutas.
 * Cada entrada: { path: '/api/xxx', router: xxxRouter }
 * Al añadir un router nuevo hay que agregarlo a este array y a `status.ts`.
 */
export const routes = [
  { path: '/api', router: statusRouter },
  { path: '/api/rag', router: ragRouter },
  { path: '/api/agrovoc', router: agrovocRouter },
  { path: '/api/search', router: searchRouter },
  { path: '/api/knowledge', router: knowledgeRoutes },
] as const;

export type RouteConfig = typeof routes[number];

/**
 * Registra todas las rutas en la aplicación Express
 */
export function registerRoutes(app: Express): void {
  for (const { path, router } of routes) {
    app.use(path, router);
  }
}

// Re-export para compatibilidad
export { statusRouter } from './status';
export { ragRouter } from './rag';
export { agrovocRouter } from './agrovoc';
export { searchRouter } from './search';
export { default as knowledgeRoutes } from './knowledge';