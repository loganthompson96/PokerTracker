import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { getLeaderboard, getPlayerStats } from '../services/stats.js';
import { createPlayer, listPlayers } from '../services/users.js';
import * as schemas from './schemas.js';

export function playerRoutes(pool) {
  const router = Router();
  const player = requireRole('player');

  router.get('/leaderboard', player, async (req, res) => {
    res.json(await getLeaderboard(pool, schemas.leaderboardQuery.parse(req.query)));
  });

  router.get('/players', player, async (req, res) => {
    res.json(await listPlayers(pool));
  });

  // Admins can add a newcomer while recording a night. Only the owner can give
  // that player a login.
  router.post('/players', requireRole('admin'), async (req, res) => {
    const { username } = schemas.newPlayer.parse(req.body);
    res.status(201).json(await createPlayer(pool, username));
  });

  router.get('/players/:id/stats', player, async (req, res) => {
    res.json(await getPlayerStats(pool, schemas.id.parse(req.params.id)));
  });

  return router;
}
