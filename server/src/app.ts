import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express, { type ErrorRequestHandler } from 'express';
import type { GameConfig } from './config.js';
import { HttpError } from './errors.js';
import { createRoutes } from './routes.js';
import type { Store } from './store.js';

const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url));

export function createApp(store: Store, game: GameConfig) {
  const app = express();
  app.use(express.json({ limit: '10kb' }));
  app.use('/api', createRoutes(store, game));

  // In production the same server also serves the built React app.
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.use((_req, res) => res.sendFile('index.html', { root: clientDist }));
  }

  app.use(errorHandler);
  return app;
}

const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
  } else if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Invalid JSON body' } });
  } else {
    console.error(err);
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
  }
};
