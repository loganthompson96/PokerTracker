import path from 'node:path';
import { runner } from 'node-pg-migrate';
import { databaseConfig } from '../server/config.js';

export function migrate(databaseUrl = databaseConfig()) {
  return runner({
    databaseUrl,
    dir: path.resolve(import.meta.dirname, '../migrations'),
    direction: 'up',
    migrationsTable: 'pgmigrations',
    log: () => {},
  });
}

if (import.meta.main) {
  const applied = await migrate();
  console.log(applied.length ? `Applied: ${applied.map((m) => m.name).join(', ')}` : 'Already up to date');
}
