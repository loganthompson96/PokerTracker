import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { migrate } from '../scripts/migrate.js';
import { isLocalUrl } from '../server/config.js';

// Uses TEST_DATABASE_URL when set (CI), otherwise a throwaway Postgres.
export default async function setup(project) {
  let url = process.env.TEST_DATABASE_URL;
  let stop = async () => {};

  if (!url) {
    const databaseDir = await mkdtemp(path.join(os.tmpdir(), 'poker-test-'));
    const port = 54330;
    const postgres = new EmbeddedPostgres({
      databaseDir, port, user: 'postgres', password: 'postgres', persistent: true, onLog: () => {},
    });
    await postgres.initialise();
    await postgres.start();
    url = `postgres://postgres:postgres@localhost:${port}/postgres`;
    stop = async () => {
      await postgres.stop();
      await rm(databaseDir, { recursive: true, force: true });
    };
  }

  // The tests erase everything, so never let them near a hosted database.
  if (!isLocalUrl(url)) throw new Error('Tests only run against a local database');

  // Stand-in for the role a host's REST API uses (Supabase's name for it).
  const client = new pg.Client(url);
  await client.connect();
  await client.query(`
    DROP SCHEMA public CASCADE; CREATE SCHEMA public;
    DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    GRANT USAGE ON SCHEMA public TO anon;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon;`);
  await client.end();

  await migrate(url);
  project.provide('databaseUrl', url);
  return stop;
}
