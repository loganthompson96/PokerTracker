import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addUser, app, loginAs, pool, resetDatabase } from './helpers.js';

const agents = {};

beforeAll(async () => {
  await resetDatabase();
  agents.nobody = request(app);
  for (const role of ['player', 'admin', 'owner']) {
    await addUser(role, role);
    agents[role] = await loginAs(role);
  }
});
afterAll(() => pool.end());

// Id 999 never exists, so reaching the handler gives 400/404, not 401/403.
const ROUTES = [
  ['get', '/auth/me', 'player'],
  ['get', '/sessions', 'player'],
  ['get', '/sessions/999', 'player'],
  ['put', '/sessions/999/my-entry', 'player'],
  ['get', '/leaderboard', 'player'],
  ['get', '/players', 'player'],
  ['get', '/players/999/stats', 'player'],
  ['post', '/players', 'admin'],
  ['post', '/sessions', 'admin'],
  ['patch', '/sessions/999', 'admin'],
  ['delete', '/sessions/999', 'admin'],
  ['put', '/sessions/999/entries', 'admin'],
  ['get', '/admin/players', 'owner'],
  ['patch', '/admin/players/999', 'owner'],
  ['delete', '/admin/players/999', 'owner'],
  ['post', '/admin/players/999/invite', 'owner'],
  ['get', '/admin/export', 'owner'],
];
const ORDER = ['nobody', 'player', 'admin', 'owner'];

describe.each(ROUTES)('%s %s', (method, path, minimum) => {
  it.each(ORDER)(`needs ${minimum}: %s`, async (who) => {
    const { status } = await agents[who][method](`/api${path}`).send({});
    if (who === 'nobody') expect(status).toBe(401);
    else if (ORDER.indexOf(who) < ORDER.indexOf(minimum)) expect(status).toBe(403);
    else expect([200, 400, 404]).toContain(status);
  });
});

it('does not bring back the old unsafe endpoints', async () => {
  for (const path of ['/api/emergency-clear', '/register', '/api/admin/import-database', '/api/admin/populate-all-data']) {
    await agents.owner.post(path).send({ username: 'LOGAN', password: 'whatever1' }).expect(404);
  }
});

it('applies role changes to people who are already logged in', async () => {
  const id = await addUser('Temp', 'admin');
  const temp = await loginAs('Temp');
  await agents.owner.patch(`/api/admin/players/${id}`).send({ role: 'player' }).expect(200);
  await temp.post('/api/players').send({ username: 'X' }).expect(403);
});

it('blocks a REST API role from every table', async () => {
  const client = await pool.connect();
  try {
    await client.query('SET ROLE anon');
    for (const table of ['users', 'sessions', 'entries', 'invites', 'http_sessions']) {
      await expect(client.query(`SELECT * FROM ${table}`)).rejects.toThrow(/permission denied/);
    }
  } finally {
    await client.query('RESET ROLE');
    client.release();
  }
  const { rows } = await pool.query(
    "SELECT relname FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND NOT relrowsecurity",
  );
  expect(rows).toEqual([]);
});
