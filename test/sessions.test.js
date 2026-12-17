import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { addUser, loginAs, pool, resetDatabase } from './helpers.js';

let admin;
let player;
let adminId;
let playerId;
const win = (userId, amountCents, rebuyCount = 0) => ({ userId, amountCents, rebuyCount });
const start = async (body = {}) =>
  (await admin.post('/api/sessions').send({ playedOn: '2026-03-06', ...body }).expect(201)).body;

beforeEach(async () => {
  await resetDatabase();
  adminId = await addUser('Alex', 'admin');
  playerId = await addUser('Pat');
  admin = await loginAs('Alex');
  player = await loginAs('Pat');
});
afterAll(() => pool.end());

describe('nights', () => {
  it('keeps the chosen date exactly', async () => {
    const night = await start({ isTournament: true });
    expect(night).toMatchObject({ playedOn: '2026-03-06', isTournament: true, closedAt: null });
  });

  it('allows one open night but any number of closed ones', async () => {
    const first = await start();
    await admin.post('/api/sessions').send({ playedOn: '2026-03-07' }).expect(409);
    await start({ playedOn: '2025-01-01', closed: true });
    await admin.patch(`/api/sessions/${first.id}`).send({ closed: true }).expect(200);
    await start({ playedOn: '2026-03-07' });
    await admin.patch(`/api/sessions/${first.id}`).send({ closed: false }).expect(409);
  });

  it('changes only the fields that were sent', async () => {
    const night = await start({ isTournament: true });
    const closed = await admin.patch(`/api/sessions/${night.id}`).send({ closed: true });
    expect(closed.body).toMatchObject({ playedOn: '2026-03-06', isTournament: true });
    const moved = await admin.patch(`/api/sessions/${night.id}`).send({ playedOn: '2026-03-05' });
    expect(moved.body.closedAt).toBe(closed.body.closedAt);
  });

  it.each(['2026-02-30', '03/06/2026', '', null])('rejects the date %s', async (playedOn) => {
    await admin.post('/api/sessions').send({ playedOn }).expect(400);
  });
});

describe('own entry', () => {
  it('creates one entry and then updates it', async () => {
    const { id } = await start();
    await player.put(`/api/sessions/${id}/my-entry`).send({ amountCents: 2050, rebuyCount: 1 }).expect(200);
    const { body } = await player.put(`/api/sessions/${id}/my-entry`).send({ amountCents: -1000 }).expect(200);
    expect(body.entries).toEqual([{ userId: playerId, username: 'Pat', suit: expect.any(String), amountCents: -1000, rebuyCount: 0 }]);
    expect(body.balanceCents).toBe(-1000);
  });

  it('survives a double tap', async () => {
    const { id } = await start();
    const save = () => player.put(`/api/sessions/${id}/my-entry`).send({ amountCents: 500 });
    const results = await Promise.all([save(), save(), save()]);
    expect(results.map((res) => res.status)).toEqual([200, 200, 200]);
    expect((await pool.query('SELECT * FROM entries')).rows).toHaveLength(1);
  });

  it('is refused once the night is closed', async () => {
    const { id } = await start({ closed: true });
    await player.put(`/api/sessions/${id}/my-entry`).send({ amountCents: 500 }).expect(409);
  });

  it.each([{ amountCents: 10.5 }, { amountCents: '5' }, {}, { amountCents: 1e9 }, { amountCents: 1, rebuyCount: -1 }])(
    'rejects %j',
    async (body) => {
      const { id } = await start();
      await player.put(`/api/sessions/${id}/my-entry`).send(body).expect(400);
    },
  );

  it("hides other people's rebuys from players", async () => {
    const { id } = await start();
    await admin.put(`/api/sessions/${id}/entries`).send({ entries: [win(adminId, 100, 3), win(playerId, -100, 2)] });
    const rebuys = async (agent) =>
      (await agent.get(`/api/sessions/${id}`)).body.entries.map((entry) => entry.rebuyCount);
    expect(await rebuys(player)).toEqual([null, 2]);
    expect(await rebuys(admin)).toEqual([3, 2]);
  });
});

describe('whole night', () => {
  it('saves, updates and removes, even on closed nights', async () => {
    const { id } = await start({ closed: true });
    const save = (body) => admin.put(`/api/sessions/${id}/entries`).send(body);
    const first = await save({ entries: [win(adminId, 1000), win(playerId, -1000)] }).expect(200);
    expect(first.body.balanceCents).toBe(0);
    const second = await save({ entries: [win(adminId, 250)], removeUserIds: [playerId] }).expect(200);
    expect(second.body.entries).toHaveLength(1);
    expect(second.body.balanceCents).toBe(250);
  });

  it('changes nothing if any part fails', async () => {
    const { id } = await start();
    await player.put(`/api/sessions/${id}/my-entry`).send({ amountCents: 700 });
    await admin
      .put(`/api/sessions/${id}/entries`)
      .send({ entries: [win(adminId, 100), win(999, -100)], removeUserIds: [playerId] })
      .expect(409);
    const { body } = await admin.get(`/api/sessions/${id}`);
    expect(body.entries).toMatchObject([{ userId: playerId, amountCents: 700 }]);
  });

  it('leaves alone anyone it does not mention', async () => {
    const { id } = await start();
    await player.put(`/api/sessions/${id}/my-entry`).send({ amountCents: 700 });
    const { body } = await admin.put(`/api/sessions/${id}/entries`).send({ entries: [win(adminId, -700)] });
    expect(body.entries).toHaveLength(2);
  });

  it('rejects the same player twice', async () => {
    const { id } = await start();
    await admin.put(`/api/sessions/${id}/entries`).send({ entries: [win(adminId, 1), win(adminId, 2)] }).expect(400);
  });
});
