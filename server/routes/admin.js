import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { exportData } from '../services/backup.js';
import { createInvite, deletePlayer, listAccounts, updatePlayer } from '../services/users.js';
import * as schemas from './schemas.js';

// Owner only. An invite link doubles as a password reset, so letting admins
// create them would let an admin take over the owner's account.
export function adminRoutes(pool) {
  const router = Router();
  router.use(requireRole('owner'));

  router.get('/players', async (req, res) => {
    res.json(await listAccounts(pool));
  });

  router.patch('/players/:id', async (req, res) => {
    const changes = schemas.playerChanges.parse(req.body);
    res.json(await updatePlayer(pool, schemas.id.parse(req.params.id), changes));
  });

  router.delete('/players/:id', async (req, res) => {
    await deletePlayer(pool, schemas.id.parse(req.params.id));
    res.status(204).end();
  });

  router.post('/players/:id/invite', async (req, res) => {
    res.status(201).json(await createInvite(pool, schemas.id.parse(req.params.id), req.user.id));
  });

  router.get('/export', async (req, res) => {
    const backup = await exportData(pool);
    res.attachment(`poker-backup-${backup.exportedAt.slice(0, 10)}.json`).json(backup);
  });

  return router;
}
