// Creates the owner, or prints a new login link if the owner is locked out.
// Usage: npm run create-owner -- <name>
import { createPool } from '../server/db.js';
import { createInvite } from '../server/services/users.js';

export async function createOwner(pool, name) {
  const { rows: owners } = await pool.query(`SELECT id, username FROM users WHERE role = 'owner'`);
  if (owners[0] && owners[0].username.toLowerCase() !== name.toLowerCase()) {
    throw new Error(`The owner is already ${owners[0].username}`);
  }
  const { rows } = await pool.query(
    `INSERT INTO users (username, role) VALUES ($1, 'owner')
     ON CONFLICT (lower(username)) DO UPDATE SET role = 'owner' RETURNING id`,
    [name],
  );
  return createInvite(pool, rows[0].id);
}

if (import.meta.main) {
  const name = process.argv[2]?.trim();
  if (!name) {
    console.error('Usage: npm run create-owner -- <name>');
    process.exit(1);
  }
  const pool = createPool();
  try {
    const { token, username } = await createOwner(pool, name);
    const appUrl = process.env.APP_URL ?? 'http://localhost:5173';
    console.log(`${username} can set a password here (works once, for 7 days):\n${appUrl}/invite/${token}`);
  } finally {
    await pool.end();
  }
}
