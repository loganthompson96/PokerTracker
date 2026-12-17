import { existsSync } from 'node:fs';
import path from 'node:path';
import connectPgSimple from 'connect-pg-simple';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import session from 'express-session';
import helmet from 'helmet';
import { loadUser } from './middleware/auth.js';
import { apiNotFound, errorHandler } from './middleware/errors.js';
import { adminRoutes } from './routes/admin.js';
import { SESSION_COOKIE, authRoutes } from './routes/auth.js';
import { playerRoutes } from './routes/players.js';
import { sessionRoutes } from './routes/sessions.js';

const CLIENT_DIST = path.resolve(import.meta.dirname, '../client/dist');
const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

export function createApp({ pool, sessionSecret, isProduction = false, loginLimit = 20 }) {
  const app = express();
  app.disable('x-powered-by');
  // Render ends TLS at one proxy. Secure cookies and rate limits need to know.
  if (isProduction) app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { upgradeInsecureRequests: isProduction ? [] : null },
      },
      // Invite tokens are in the URL and must not leak through the Referer header.
      referrerPolicy: { policy: 'no-referrer' },
    }),
  );

  app.get('/health', (req, res) => res.json({ status: 'ok' }));
  app.get('/health/db', async (req, res) => {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  });

  const PgStore = connectPgSimple(session);
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: loginLimit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { error: 'Too many attempts. Try again in a few minutes.' },
  });

  app.use(
    '/api',
    express.json({ limit: '50kb' }),
    session({
      name: SESSION_COOKIE,
      // Clear expired logins every 6 hours instead of every 15 minutes, so the
      // database can stay asleep between games.
      store: new PgStore({ pool, tableName: 'http_sessions', pruneSessionInterval: 6 * 60 * 60 }),
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      rolling: true,
      cookie: { httpOnly: true, sameSite: 'lax', secure: isProduction, maxAge: THIRTY_DAYS },
    }),
    loadUser(pool),
    (req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    },
    authRoutes(pool, limiter),
    playerRoutes(pool),
  );
  app.use('/api/sessions', sessionRoutes(pool));
  app.use('/api/admin', adminRoutes(pool));
  app.use('/api', apiNotFound);

  if (existsSync(CLIENT_DIST)) {
    // Vite puts a content hash in these file names, so they never change.
    app.use('/assets', express.static(path.join(CLIENT_DIST, 'assets'), { immutable: true, maxAge: '1y' }));
    app.use('/assets', apiNotFound);
    app.use(express.static(CLIENT_DIST));
    app.get('/{*path}', (req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
