import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import { withTransaction } from '../db.js';
import { HttpError } from '../middleware/errors.js';

const BCRYPT_ROUNDS = 12;
const INVITE_DAYS = 7;

// Compared against when a user is missing or unclaimed, so the response time
// does not reveal which names exist.
const DUMMY_HASH = bcrypt.hashSync(randomBytes(16).toString('hex'), BCRYPT_ROUNDS);

const USER_COLUMNS = 'id, username, role, suit, felt';

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export async function findUserById(db, id) {
  const { rows } = await db.query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
  return rows[0];
}

export async function verifyLogin(db, username, password) {
  const { rows } = await db.query(
    `SELECT ${USER_COLUMNS}, password_hash FROM users WHERE lower(username) = lower($1)`,
    [username],
  );
  const user = rows[0];
  const matches = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!matches || !user?.password_hash) throw new HttpError(401, 'Wrong name or password');
  const { id, role, suit, felt } = user;
  return { id, username: user.username, role, suit, felt };
}

export async function listPlayers(db) {
  const { rows } = await db.query('SELECT id, username, suit FROM users ORDER BY lower(username)');
  return rows;
}

export async function listAccounts(db) {
  const { rows } = await db.query(`
    SELECT u.id, u.username, u.role, u.suit,
           u.password_hash IS NOT NULL AS claimed,
           count(e.id)::int AS "entryCount"
    FROM users u LEFT JOIN entries e ON e.user_id = u.id
    GROUP BY u.id ORDER BY lower(u.username)`);
  return rows;
}

export async function createPlayer(db, username) {
  const { rows } = await db.query(
    `INSERT INTO users (username) VALUES ($1) RETURNING ${USER_COLUMNS}`,
    [username],
  );
  return rows[0];
}

export async function updatePlayer(db, id, { username, role }) {
  const user = await findUserById(db, id);
  if (!user) throw new HttpError(404, 'Player not found');
  if (role && user.role === 'owner') throw new HttpError(400, "The owner's role cannot be changed");
  const { rows } = await db.query(
    `UPDATE users SET username = coalesce($2, username), role = coalesce($3, role)
     WHERE id = $1 RETURNING ${USER_COLUMNS}`,
    [id, username ?? null, role ?? null],
  );
  return rows[0];
}

/** A player's own card: the suit everyone sees and the felt they play on. */
export async function updateLook(db, id, { suit, felt }) {
  const { rows } = await db.query(
    `UPDATE users SET suit = coalesce($2, suit), felt = coalesce($3, felt)
     WHERE id = $1 RETURNING ${USER_COLUMNS}`,
    [id, suit ?? null, felt ?? null],
  );
  return rows[0];
}

export async function deletePlayer(db, id) {
  const user = await findUserById(db, id);
  if (!user) throw new HttpError(404, 'Player not found');
  if (user.role === 'owner') throw new HttpError(400, 'The owner cannot be removed');
  await db.query('DELETE FROM users WHERE id = $1', [id]);
}

/** Creates a one-time link token. Any earlier unused link for the user stops working. */
export async function createInvite(pool, userId, createdBy = null) {
  const token = randomBytes(32).toString('base64url');
  return withTransaction(pool, async (tx) => {
    const { rows } = await tx.query('SELECT username FROM users WHERE id = $1 FOR UPDATE', [userId]);
    if (!rows[0]) throw new HttpError(404, 'Player not found');
    await tx.query('DELETE FROM invites WHERE user_id = $1 AND used_at IS NULL', [userId]);
    const invite = await tx.query(
      `INSERT INTO invites (user_id, token_hash, expires_at, created_by)
       VALUES ($1, $2, now() + make_interval(days => $3), $4) RETURNING expires_at AS "expiresAt"`,
      [userId, hashToken(token), INVITE_DAYS, createdBy],
    );
    return { token, username: rows[0].username, expiresAt: invite.rows[0].expiresAt };
  });
}

const INVALID_INVITE = 'This link has expired or was already used. Ask for a new one.';
const VALID_INVITE_SQL = `
  SELECT i.id, i.user_id AS "userId", u.username
  FROM invites i JOIN users u ON u.id = i.user_id
  WHERE i.token_hash = $1 AND i.used_at IS NULL AND i.expires_at > now()`;

export async function findInvite(db, token) {
  const { rows } = await db.query(VALID_INVITE_SQL, [hashToken(token)]);
  if (!rows[0]) throw new HttpError(404, INVALID_INVITE);
  return { username: rows[0].username };
}

export async function acceptInvite(pool, token, password) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  return withTransaction(pool, async (tx) => {
    const { rows } = await tx.query(`${VALID_INVITE_SQL} FOR UPDATE OF i`, [hashToken(token)]);
    const invite = rows[0];
    if (!invite) throw new HttpError(404, INVALID_INVITE);
    await tx.query('UPDATE invites SET used_at = now() WHERE id = $1', [invite.id]);
    await tx.query('UPDATE users SET password_hash = $2 WHERE id = $1', [invite.userId, passwordHash]);
    // A password reset signs the user out everywhere.
    await tx.query(`DELETE FROM http_sessions WHERE sess->>'userId' = $1`, [String(invite.userId)]);
    return findUserById(tx, invite.userId);
  });
}
