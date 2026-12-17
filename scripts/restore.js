// Loads an exported backup into an empty, migrated database.
// Usage: npm run restore -- <backup.json>
import { readFile } from 'node:fs/promises';
import { createPool } from '../server/db.js';
import { restoreData } from '../server/services/backup.js';

const file = process.argv[2];
if (!file) {
  console.error('Usage: npm run restore -- <backup.json>');
  process.exit(1);
}
const pool = createPool();
try {
  await restoreData(pool, JSON.parse(await readFile(file, 'utf8')));
  console.log('Restored. Passwords are not in backups, so run create-owner and send new invite links.');
} finally {
  await pool.end();
}
