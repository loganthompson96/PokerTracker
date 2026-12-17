import bcrypt from 'bcrypt';
import request from 'supertest';
import { inject } from 'vitest';
import { createApp } from '../server/app.js';
import { createPool } from '../server/db.js';

export const PASSWORD = 'correct horse';
const PASSWORD_HASH = bcrypt.hashSync(PASSWORD, 4);

export const pool = createPool({ connectionString: inject('databaseUrl') });

export const makeApp = (options) =>
  createApp({ pool, sessionSecret: 'x'.repeat(32), loginLimit: 1000, ...options });

export const app = makeApp();

export const resetDatabase = () =>
  pool.query('TRUNCATE users, sessions, entries, invites, http_sessions RESTART IDENTITY CASCADE');

export async function addUser(username, role = 'player', { claimed = true } = {}) {
  const { rows } = await pool.query(
    'INSERT INTO users (username, role, password_hash) VALUES ($1, $2, $3) RETURNING id',
    [username, role, claimed ? PASSWORD_HASH : null],
  );
  return rows[0].id;
}

export async function loginAs(username) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ username, password: PASSWORD }).expect(200);
  return agent;
}
