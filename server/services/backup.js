import { withTransaction } from '../db.js';

// Parents first. Passwords, invites and logins are left out on purpose.
const TABLES = {
  users: ['id', 'username', 'role', 'suit', 'felt', 'created_at'],
  sessions: ['id', 'played_on', 'is_tournament', 'closed_at', 'created_by', 'created_at'],
  entries: [
    'id', 'session_id', 'user_id', 'amount_cents', 'rebuy_count',
    'created_at', 'updated_at', 'updated_by',
  ],
};

export function exportData(pool) {
  return withTransaction(pool, async (tx) => {
    // One snapshot, so the three tables always agree with each other.
    await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const backup = { version: 3, exportedAt: new Date().toISOString() };
    for (const [table, columns] of Object.entries(TABLES)) {
      const { rows } = await tx.query(`SELECT ${columns.join(', ')} FROM ${table} ORDER BY id`);
      backup[table] = rows;
    }
    return backup;
  });
}

/** Loads a backup into an empty database. Everyone needs a new invite link afterwards. */
export function restoreData(pool, backup) {
  if (![2, 3].includes(backup?.version)) throw new Error('Not a PokerTracker backup');
  // Version 2 came before suits and felts.
  if (backup.version === 2) {
    backup = { ...backup, users: backup.users.map((user) => ({ suit: 'spade', felt: 'navy', ...user })) };
  }
  return withTransaction(pool, async (tx) => {
    const { rows } = await tx.query('SELECT count(*)::int AS count FROM users');
    if (rows[0].count > 0) throw new Error('Restore needs an empty database, but users already exist');
    for (const [table, columns] of Object.entries(TABLES)) {
      const list = columns.join(', ');
      await tx.query(
        `INSERT INTO ${table} (${list}) SELECT ${list} FROM json_populate_recordset(NULL::${table}, $1)`,
        [JSON.stringify(backup[table])],
      );
      await tx.query(
        `SELECT setval(pg_get_serial_sequence('${table}', 'id'), (SELECT coalesce(max(id), 0) + 1 FROM ${table}), false)`,
      );
    }
  });
}
