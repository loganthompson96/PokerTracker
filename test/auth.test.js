import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { PASSWORD, addUser, app, loginAs, makeApp, pool, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterAll(() => pool.end());

describe('login', () => {
  it('ignores case in names and starts a session', async () => {
    await addUser('Dana');
    const agent = await loginAs('dANA');
    const { body } = await agent.get('/api/auth/me').expect(200);
    expect(body.user).toMatchObject({ id: 1, username: 'Dana', role: 'player', felt: 'navy' });
    expect(['spade', 'heart', 'diamond', 'club']).toContain(body.user.suit);
  });

  it('lets players pick their own suit and felt, and nothing else', async () => {
    await addUser('Dana');
    const agent = await loginAs('Dana');
    const { body } = await agent.patch('/api/auth/me').send({ suit: 'club', felt: 'red' }).expect(200);
    expect(body.user).toMatchObject({ username: 'Dana', suit: 'club', felt: 'red', role: 'player' });
    await agent.patch('/api/auth/me').send({ felt: 'green' }).expect(200);
    expect((await agent.get('/api/auth/me')).body.user).toMatchObject({ suit: 'club', felt: 'green' });
    await agent.patch('/api/auth/me').send({ suit: 'joker' }).expect(400);
    await agent.patch('/api/auth/me').send({ role: 'owner', suit: 'heart' }).expect(200);
    expect((await agent.get('/api/auth/me')).body.user).toMatchObject({ role: 'player', suit: 'heart' });
    await request(app).patch('/api/auth/me').send({ suit: 'club' }).expect(401);
  });

  it('gives the same answer for wrong passwords, unknown names and unclaimed players', async () => {
    await addUser('Dana');
    await addUser('Sam', 'player', { claimed: false });
    for (const [username, password] of [['Dana', 'nope'], ['Nobody', PASSWORD], ['Sam', PASSWORD], ['Sam', 'poker123']]) {
      const { body } = await request(app).post('/api/auth/login').send({ username, password }).expect(401);
      expect(body.error).toBe('Wrong name or password');
    }
  });

  it('logs out for real', async () => {
    await addUser('Dana');
    const agent = await loginAs('Dana');
    await agent.post('/api/auth/logout').expect(204);
    await agent.get('/api/auth/me').expect(401);
    expect((await pool.query('SELECT * FROM http_sessions')).rows).toHaveLength(0);
  });

  it('keeps logins when the server restarts', async () => {
    await addUser('Dana');
    const login = await request(app).post('/api/auth/login').send({ username: 'Dana', password: PASSWORD });
    await request(makeApp()).get('/api/auth/me').set('Cookie', login.headers['set-cookie']).expect(200);
  });

  it('replaces the session id at login', async () => {
    await addUser('Dana');
    const agent = request.agent(app);
    const send = () => agent.post('/api/auth/login').send({ username: 'Dana', password: PASSWORD });
    const first = (await send()).headers['set-cookie'][0].split(';')[0];
    const second = (await send()).headers['set-cookie'][0].split(';')[0];
    expect(second).not.toBe(first);
    await request(app).get('/api/auth/me').set('Cookie', first).expect(401);
  });

  it('limits failed attempts', async () => {
    const strict = makeApp({ loginLimit: 2 });
    const attempt = () => request(strict).post('/api/auth/login').send({ username: 'Dana', password: 'nope' });
    await attempt().expect(401);
    await attempt().expect(401);
    await attempt().expect(429);
  });

  it('sets a secure cookie in production', async () => {
    await addUser('Dana');
    const res = await request(makeApp({ isProduction: true }))
      .post('/api/auth/login')
      .set('X-Forwarded-Proto', 'https')
      .send({ username: 'Dana', password: PASSWORD });
    expect(res.headers['set-cookie'][0]).toMatch(/Secure/);
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly/);
  });
});

describe('invites', () => {
  let owner;
  let samId;
  const invite = async () => (await owner.post(`/api/admin/players/${samId}/invite`).expect(201)).body.token;

  beforeEach(async () => {
    await addUser('Olive', 'owner');
    samId = await addUser('Sam', 'player', { claimed: false });
    owner = await loginAs('Olive');
  });

  it('lets a player claim their account exactly once', async () => {
    const token = await invite();
    const { body } = await request(app).get(`/api/invites/${token}`).expect(200);
    expect(body).toEqual({ username: 'Sam' });

    const sam = request.agent(app);
    await sam.post(`/api/invites/${token}`).send({ password: PASSWORD }).expect(200);
    await sam.get('/api/auth/me').expect(200);
    await request(app).post(`/api/invites/${token}`).send({ password: 'another password' }).expect(404);
    await loginAs('Sam');
  });

  it('only accepts one of two simultaneous claims', async () => {
    const token = await invite();
    const claim = (password) => request(app).post(`/api/invites/${token}`).send({ password });
    const results = await Promise.all([claim('first password'), claim('second password')]);
    expect(results.map((res) => res.status).sort()).toEqual([200, 404]);
  });

  it('rejects expired, replaced and made-up links', async () => {
    const replaced = await invite();
    const expired = await invite();
    await request(app).get(`/api/invites/${replaced}`).expect(404);
    await pool.query("UPDATE invites SET expires_at = now() - interval '1 minute'");
    await request(app).post(`/api/invites/${expired}`).send({ password: PASSWORD }).expect(404);
    await request(app).get('/api/invites/made-up').expect(404);
  });

  it('rejects weak passwords without using up the link', async () => {
    const token = await invite();
    await request(app).post(`/api/invites/${token}`).send({ password: 'short' }).expect(400);
    await request(app).get(`/api/invites/${token}`).expect(200);
  });

  it('signs the player out everywhere when the password is reset', async () => {
    await request(app).post(`/api/invites/${await invite()}`).send({ password: PASSWORD });
    const oldDevice = await loginAs('Sam');
    await request(app).post(`/api/invites/${await invite()}`).send({ password: 'brand new one' }).expect(200);
    await oldDevice.get('/api/auth/me').expect(401);
    await owner.get('/api/auth/me').expect(200);
  });

  it('never stores the token itself', async () => {
    const token = await invite();
    const { rows } = await pool.query('SELECT token_hash FROM invites');
    expect(rows[0].token_hash).not.toBe(token);
  });
});
