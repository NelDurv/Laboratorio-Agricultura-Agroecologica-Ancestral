import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import { requireApiKey } from '../../server/middleware/auth';
import { ragRouter } from '../../server/routes/rag';

/**
 * S-08 — Regresión: los endpoints admin no deben poder ejecutarse sin `x-api-key`.
 *
 * El bug original era que `routes/rag.ts` importaba por defecto el router de
 * `routes/knowledge.ts` en lugar del middleware, y Express lo dejaba pasar.
 */

const VALID_KEY = 'test-key-0123456789abcdef0123456789';

function mockResponse() {
  const res = {
    statusCode: 0,
    body: null as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  return res as unknown as Response & { statusCode: number; body: unknown };
}

function callMiddleware(apiKey?: string) {
  const req = { headers: apiKey ? { 'x-api-key': apiKey } : {} } as unknown as Request;
  const res = mockResponse();
  let nextCalled = false;
  const next: NextFunction = () => {
    nextCalled = true;
  };

  requireApiKey(req, res, next);

  return { res, nextCalled };
}

describe('requireApiKey (S-08)', () => {
  const originalKey = process.env.ADMIN_API_KEY;

  beforeEach(() => {
    process.env.ADMIN_API_KEY = VALID_KEY;
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.ADMIN_API_KEY;
    else process.env.ADMIN_API_KEY = originalKey;
  });

  it('rechaza con 401 cuando falta x-api-key', () => {
    const { res, nextCalled } = callMiddleware();
    expect(res.statusCode).toBe(401);
    expect(nextCalled).toBe(false);
  });

  it('rechaza con 401 cuando la clave es incorrecta', () => {
    const { res, nextCalled } = callMiddleware('clave-equivocada');
    expect(res.statusCode).toBe(401);
    expect(nextCalled).toBe(false);
  });

  it('deja pasar con la clave correcta', () => {
    const { res, nextCalled } = callMiddleware(VALID_KEY);
    expect(nextCalled).toBe(true);
    expect(res.statusCode).toBe(0);
  });

  it('responde 500 (nunca 200) si ADMIN_API_KEY no está configurada', () => {
    delete process.env.ADMIN_API_KEY;
    const { res, nextCalled } = callMiddleware('cualquier-cosa');
    expect(res.statusCode).toBe(500);
    expect(nextCalled).toBe(false);
  });

  it('está montado en /reindex y /learn de ragRouter', () => {
    const stack = (ragRouter as unknown as { stack: any[] }).stack;
    for (const routePath of ['/reindex', '/learn']) {
      const layer = stack.find((l) => l.route?.path === routePath);
      expect(layer, `ruta ${routePath} no encontrada`).toBeDefined();
      const guard = layer.route.stack[0];
      expect(guard.name).toBe('requireApiKey');
    }
  });
});
