import { HttpError } from '../middleware/errors.js';

export async function getLeaderboard(db, { year, sessionId }) {
  const { rows } = await db.query(
    `SELECT u.id AS "userId", u.username, u.suit,
            sum(e.amount_cents)::int AS "totalCents",
            count(*)::int AS "sessionCount",
            rank() OVER (ORDER BY sum(e.amount_cents) DESC)::int AS rank
     FROM entries e
     JOIN users u ON u.id = e.user_id
     JOIN sessions s ON s.id = e.session_id
     WHERE ($1::int IS NULL OR extract(year FROM s.played_on) = $1)
       AND ($2::int IS NULL OR s.id = $2)
     GROUP BY u.id ORDER BY rank, lower(u.username)`,
    [year ?? null, sessionId ?? null],
  );
  return rows;
}

export async function getPlayerStats(db, userId) {
  const { rows } = await db.query('SELECT id, username, suit FROM users WHERE id = $1', [userId]);
  if (!rows[0]) throw new HttpError(404, 'Player not found');
  const { rows: history } = await db.query(
    `SELECT s.id AS "sessionId", s.played_on AS "playedOn", s.is_tournament AS "isTournament",
            e.amount_cents AS "amountCents",
            sum(e.amount_cents) OVER (ORDER BY s.played_on, s.id)::int AS "runningCents"
     FROM entries e JOIN sessions s ON s.id = e.session_id
     WHERE e.user_id = $1 ORDER BY s.played_on, s.id`,
    [userId],
  );
  return { ...rows[0], totalCents: history.at(-1)?.runningCents ?? 0, history };
}
