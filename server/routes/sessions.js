import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import * as sessions from '../services/sessions.js';
import * as schemas from './schemas.js';

const player = requireRole('player');
const admin = requireRole('admin');

export function sessionRoutes(pool) {
  const router = Router();

  router.get('/', player, async (req, res) => {
    res.json(await sessions.listSessions(pool));
  });

  router.post('/', admin, async (req, res) => {
    const input = schemas.newSession.parse(req.body);
    res.status(201).json(await sessions.createSession(pool, input, req.user.id));
  });

  router.get('/:id', player, async (req, res) => {
    res.json(await sessions.getSession(pool, schemas.id.parse(req.params.id), req.user));
  });

  router.patch('/:id', admin, async (req, res) => {
    const changes = schemas.sessionChanges.parse(req.body);
    res.json(await sessions.updateSession(pool, schemas.id.parse(req.params.id), changes));
  });

  router.delete('/:id', admin, async (req, res) => {
    await sessions.deleteSession(pool, schemas.id.parse(req.params.id));
    res.status(204).end();
  });

  router.put('/:id/my-entry', player, async (req, res) => {
    const id = schemas.id.parse(req.params.id);
    await sessions.saveOwnEntry(pool, id, req.user.id, schemas.ownEntry.parse(req.body));
    res.json(await sessions.getSession(pool, id, req.user));
  });

  router.put('/:id/entries', admin, async (req, res) => {
    const id = schemas.id.parse(req.params.id);
    await sessions.saveEntries(pool, id, schemas.manyEntries.parse(req.body), req.user.id);
    res.json(await sessions.getSession(pool, id, req.user));
  });

  return router;
}
