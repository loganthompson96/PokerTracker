import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createOwner } from '../scripts/create-owner.js';
import { databaseConfig, serverConfig } from '../server/config.js';
import { restoreData } from '../server/services/backup.js';
import { addUser, app, loginAs, pool, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterAll(() => pool.end());

// Three made-up nights. The last one is $1.00 off, as real nights sometimes are.
const NIGHTS = [
  ['2025-12-05', { Ann: 2500, Bob: -1000, Cy: -1500 }],
  ['2026-01-09', { Ann: -500, Bob: 1250, Cy: -750 }],
  ['2026-02-13', { Ann: 1000, Cy: -900 }],
];

describe('standings and history', () => {
  let owner;
  const ids = {};
  beforeEach(async () => {
    await addUser('Olive', 'owner');
    for (const name of ['Ann', 'Bob', 'Cy']) ids[name] = await addUser(name);
    owner = await loginAs('Olive');
    for (const [playedOn, results] of NIGHTS) {
      const night = (await owner.post('/api/sessions').send({ playedOn, closed: true }).expect(201)).body;
      const entries = Object.entries(results).map(([name, amountCents]) => ({ userId: ids[name], amountCents }));
      await owner.put(`/api/sessions/${night.id}/entries`).send({ entries }).expect(200);
    }
  });

  it('lists nights newest first with their balance', async () => {
    const { body } = await owner.get('/api/sessions');
    expect(body.map((night) => [night.playedOn, night.entryCount, night.balanceCents])).toEqual([
      ['2026-02-13', 2, 100],
      ['2026-01-09', 3, 0],
      ['2025-12-05', 3, 0],
    ]);
  });

  it('ranks players and filters by year and night', async () => {
    const all = (await owner.get('/api/leaderboard')).body;
    expect(all.map((row) => [row.rank, row.username, row.totalCents, row.sessionCount])).toEqual([
      [1, 'Ann', 3000, 3],
      [2, 'Bob', 250, 2],
      [3, 'Cy', -3150, 3],
    ]);
    const year = (await owner.get('/api/leaderboard?year=2026')).body;
    expect(year.map((row) => [row.username, row.totalCents])).toEqual([['Bob', 1250], ['Ann', 500], ['Cy', -1650]]);
    expect((await owner.get('/api/leaderboard?year=2024')).body).toEqual([]);
    expect((await owner.get('/api/leaderboard?sessionId=3')).body).toHaveLength(2);
    await owner.get('/api/leaderboard?sessionId=abc').expect(400);
  });

  it('gives a running total per player, oldest first', async () => {
    const { body } = await owner.get(`/api/players/${ids.Ann}/stats`);
    expect(body.totalCents).toBe(3000);
    expect(body.history.map((night) => [night.playedOn, night.amountCents, night.runningCents])).toEqual([
      ['2025-12-05', 2500, 2500],
      ['2026-01-09', -500, 2000],
      ['2026-02-13', 1000, 3000],
    ]);
  });

  it('round-trips through export and restore without passwords', async () => {
    const before = (await owner.get('/api/leaderboard')).body;
    const { body: backup, text } = await owner.get('/api/admin/export').expect(200);
    expect(text).not.toMatch(/password|\$2b\$/);

    await expect(restoreData(pool, backup)).rejects.toThrow(/empty database/);
    await resetDatabase();
    await restoreData(pool, backup);

    const { token } = await createOwner(pool, 'olive');
    const restored = request.agent(app);
    await restored.post(`/api/invites/${token}`).send({ password: 'a new password' }).expect(200);
    expect((await restored.get('/api/leaderboard')).body).toEqual(before);
    await restored.post('/api/players').send({ username: 'Newcomer' }).expect(201);
  });
});

describe('players', () => {
  it('keeps players who have results and enforces unique names', async () => {
    await addUser('Olive', 'owner');
    const samId = await addUser('Sam');
    const owner = await loginAs('Olive');
    await owner.post('/api/players').send({ username: ' SAM ' }).expect(409);

    const night = (await owner.post('/api/sessions').send({ playedOn: '2026-01-02' })).body;
    await owner.put(`/api/sessions/${night.id}/entries`).send({ entries: [{ userId: samId, amountCents: 5 }] });
    await owner.delete(`/api/admin/players/${samId}`).expect(409);
    await owner.delete(`/api/sessions/${night.id}`).expect(204);
    await owner.delete(`/api/admin/players/${samId}`).expect(204);
  });

  it('protects the owner', async () => {
    const id = await addUser('Olive', 'owner');
    const owner = await loginAs('Olive');
    await owner.patch(`/api/admin/players/${id}`).send({ role: 'player' }).expect(400);
    await owner.delete(`/api/admin/players/${id}`).expect(400);
    await expect(createOwner(pool, 'Mallory')).rejects.toThrow(/already Olive/);
  });
});

describe('configuration', () => {
  it('refuses to start with missing or weak settings', () => {
    expect(() => serverConfig({})).toThrow(/SESSION_SECRET/);
    expect(() => serverConfig({ SESSION_SECRET: 'short' })).toThrow(/32/);
    expect(() => databaseConfig({})).toThrow(/DATABASE_URL/);
    expect(() => databaseConfig({ DATABASE_URL: 'mysql://u:p@db.example.com/x' })).toThrow(/DATABASE_URL/);
  });

  it('always verifies TLS for hosted databases, such as Neon', () => {
    const neon = databaseConfig({
      DATABASE_URL: 'postgresql://u:p@ep-x.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
    });
    expect(neon).toEqual({
      connectionString: 'postgresql://u:p@ep-x.us-east-2.aws.neon.tech/neondb',
      ssl: true,
      enableChannelBinding: true,
    });
    // sslmode=disable must not turn TLS off.
    expect(databaseConfig({ DATABASE_URL: 'postgres://u:p@db.example.com/x?sslmode=disable' }).ssl).toBe(true);
  });

  it('uses a custom certificate when given one, and no TLS locally', () => {
    const custom = databaseConfig({ DATABASE_URL: 'postgres://u:p@db.example.com/x', DATABASE_SSL_CA: 'a\\nb' });
    expect(custom.ssl).toEqual({ ca: 'a\nb' });
    expect(databaseConfig({ DATABASE_URL: 'postgres://u:p@localhost:5432/x' }).ssl).toBe(false);
  });
});
