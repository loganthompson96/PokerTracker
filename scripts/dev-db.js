// Runs a real Postgres from node_modules for local development. Data is kept in .pgdata.
import { existsSync } from 'node:fs';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import { migrate } from './migrate.js';

const PORT = 54329;
const databaseDir = path.resolve(import.meta.dirname, '../.pgdata');

const postgres = new EmbeddedPostgres({
  databaseDir,
  port: PORT,
  user: 'postgres',
  password: 'postgres',
  persistent: true,
  postgresFlags: ['-c', 'listen_addresses=localhost'],
  onLog: () => {},
});

const isNew = !existsSync(path.join(databaseDir, 'PG_VERSION'));
if (isNew) await postgres.initialise();
await postgres.start();
if (isNew) await postgres.createDatabase('poker_dev');

const url = `postgres://postgres:postgres@localhost:${PORT}/poker_dev`;
await migrate(url);
console.log(`Database ready at ${url}`);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await postgres.stop();
    process.exit(0);
  });
}
