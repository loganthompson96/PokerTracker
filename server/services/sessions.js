import { withTransaction } from '../db.js';
import { HttpError } from '../middleware/errors.js';

const SESSION_COLUMNS = `
  s.id, s.played_on AS "playedOn", s.is_tournament AS "isTournament", s.closed_at AS "closedAt"`;

export async function listSessions(db) {
  const { rows } = await db.query(`
    SELECT ${SESSION_COLUMNS},
           count(e.id)::int AS "entryCount",
           coalesce(sum(e.amount_cents), 0)::int AS "balanceCents"
    FROM sessions s LEFT JOIN entries e ON e.session_id = s.id
    GROUP BY s.id ORDER BY s.played_on DESC, s.id DESC`);
  return rows;
}

/** Rebuy counts are private: admins see all of them, players only their own. */
export async function getSession(db, id, viewer) {
  const { rows } = await db.query(`SELECT ${SESSION_COLUMNS} FROM sessions s WHERE s.id = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Night not found');
  const { rows: entries } = await db.query(
    `SELECT e.user_id AS "userId", u.username, u.suit, e.amount_cents AS "amountCents",
            CASE WHEN $2 OR e.user_id = $3 THEN e.rebuy_count END AS "rebuyCount"
     FROM entries e JOIN users u ON u.id = e.user_id
     WHERE e.session_id = $1 ORDER BY e.amount_cents DESC, lower(u.username)`,
    [id, viewer.role !== 'player', viewer.id],
  );
  const balanceCents = entries.reduce((sum, entry) => sum + entry.amountCents, 0);
  return { ...rows[0], entries, balanceCents };
}

export async function createSession(db, { playedOn, isTournament, closed }, createdBy) {
  const { rows } = await db.query(
    `INSERT INTO sessions AS s (played_on, is_tournament, closed_at, created_by)
     VALUES ($1, $2, CASE WHEN $3 THEN now() END, $4) RETURNING ${SESSION_COLUMNS}`,
    [playedOn, isTournament, closed, createdBy],
  );
  return rows[0];
}

export async function updateSession(db, id, { playedOn, isTournament, closed }) {
  const { rows } = await db.query(
    `UPDATE sessions s SET
       played_on = coalesce($2, played_on),
       is_tournament = coalesce($3, is_tournament),
       closed_at = CASE WHEN $4::boolean IS NULL THEN closed_at
                        WHEN $4 THEN coalesce(closed_at, now()) END
     WHERE id = $1 RETURNING ${SESSION_COLUMNS}`,
    [id, playedOn ?? null, isTournament ?? null, closed ?? null],
  );
  if (!rows[0]) throw new HttpError(404, 'Night not found');
  return rows[0];
}

export async function deleteSession(db, id) {
  const { rowCount } = await db.query('DELETE FROM sessions WHERE id = $1', [id]);
  if (!rowCount) throw new HttpError(404, 'Night not found');
}

// The row lock stops a night from being closed or deleted halfway through a save.
async function lockSession(tx, id) {
  const { rows } = await tx.query(
    'SELECT closed_at AS "closedAt" FROM sessions WHERE id = $1 FOR SHARE',
    [id],
  );
  if (!rows[0]) throw new HttpError(404, 'Night not found');
  return rows[0];
}

const upsertEntry = (tx, sessionId, { userId, amountCents, rebuyCount }, updatedBy) =>
  tx.query(
    `INSERT INTO entries (session_id, user_id, amount_cents, rebuy_count, updated_by)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (session_id, user_id) DO UPDATE SET
       amount_cents = excluded.amount_cents, rebuy_count = excluded.rebuy_count,
       updated_by = excluded.updated_by, updated_at = now()`,
    [sessionId, userId, amountCents, rebuyCount, updatedBy],
  );

export function saveOwnEntry(pool, sessionId, userId, entry) {
  return withTransaction(pool, async (tx) => {
    const session = await lockSession(tx, sessionId);
    if (session.closedAt) throw new HttpError(409, 'This night is closed. Ask an admin to fix it.');
    await upsertEntry(tx, sessionId, { ...entry, userId }, userId);
  });
}

/**
 * Admin edit of many entries at once: all saved or none. Removals are explicit,
 * so a player who submits while the admin is typing is not wiped out.
 */
export function saveEntries(pool, sessionId, { entries, removeUserIds }, adminId) {
  return withTransaction(pool, async (tx) => {
    await lockSession(tx, sessionId);
    await tx.query('DELETE FROM entries WHERE session_id = $1 AND user_id = ANY($2::int[])', [
      sessionId,
      removeUserIds,
    ]);
    for (const entry of entries) await upsertEntry(tx, sessionId, entry, adminId);
  });
}
