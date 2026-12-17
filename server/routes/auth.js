import { Router } from 'express';
import { requireRole, startLogin } from '../middleware/auth.js';
import { acceptInvite, findInvite, updateLook, verifyLogin } from '../services/users.js';
import * as schemas from './schemas.js';

export const SESSION_COOKIE = 'poker.sid';

export function authRoutes(pool, limiter) {
  const router = Router();

  router.post('/auth/login', limiter, async (req, res) => {
    const { username, password } = schemas.login.parse(req.body);
    const user = await verifyLogin(pool, username, password);
    await startLogin(req, user.id);
    res.json({ user });
  });

  router.post('/auth/logout', async (req, res) => {
    await new Promise((resolve, reject) => {
      req.session.destroy((error) => (error ? reject(error) : resolve()));
    });
    res.clearCookie(SESSION_COOKIE).status(204).end();
  });

  router.get('/auth/me', requireRole('player'), (req, res) => {
    res.json({ user: req.user });
  });

  router.patch('/auth/me', requireRole('player'), async (req, res) => {
    res.json({ user: await updateLook(pool, req.user.id, schemas.lookChanges.parse(req.body)) });
  });

  router.get('/invites/:token', limiter, async (req, res) => {
    res.json(await findInvite(pool, req.params.token));
  });

  router.post('/invites/:token', limiter, async (req, res) => {
    const { password } = schemas.newPassword.parse(req.body);
    const user = await acceptInvite(pool, req.params.token, password);
    await startLogin(req, user.id);
    res.json({ user });
  });

  return router;
}
