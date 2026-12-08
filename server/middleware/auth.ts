// server/middleware/auth.ts
// Middleware de autenticación compartido por endpoints administrativos.
//
// Vive en su propio módulo a propósito: antes estaba definido en `routes/knowledge.ts`
// sin export, y `routes/rag.ts` lo importaba por defecto obteniendo el *router* de
// knowledge. Express trataba ese router como middleware, no encontraba ruta interna,
// llamaba a next() y la request llegaba al handler sin autenticación (S-08).

import { NextFunction, Request, Response } from 'express';

export function requireApiKey(req: Request, res: Response, next: NextFunction): void {
  const apiKey = req.headers['x-api-key'] as string | undefined;
  const validKey = process.env.ADMIN_API_KEY;

  if (!validKey) {
    console.error('[SECURITY] ADMIN_API_KEY no configurado en entorno');
    res.status(500).json({ error: 'Server configuration error' });
    return;
  }

  if (!apiKey || apiKey !== validKey) {
    res.status(401).json({ error: 'Unauthorized: Invalid or missing API key' });
    return;
  }

  next();
}
