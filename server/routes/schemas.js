import { z } from 'zod';

export const id = z.coerce.number().int().positive().max(2_147_483_647);
export const username = z
  .string('Enter a name')
  .trim()
  .min(1, 'Enter a name')
  .max(30, 'Names can be at most 30 characters');

export const login = z.object({
  username,
  password: z.string('Enter your password').min(1, 'Enter your password').max(200),
});

export const newPassword = z.object({
  password: z
    .string('Choose a password')
    .min(8, 'Use at least 8 characters')
    // bcrypt ignores everything past 72 bytes.
    .refine((value) => Buffer.byteLength(value) <= 72, 'That password is too long'),
});

const sessionFields = {
  playedOn: z.iso.date('Pick a date'),
  isTournament: z.boolean(),
  closed: z.boolean(),
};
export const newSession = z.object({
  playedOn: sessionFields.playedOn,
  isTournament: sessionFields.isTournament.default(false),
  closed: sessionFields.closed.default(false),
});
export const sessionChanges = z.object(sessionFields).partial();

const LIMIT_CENTS = 10_000_000;
const entryFields = {
  amountCents: z
    .int('Enter a valid amount')
    .min(-LIMIT_CENTS, 'That amount is too large')
    .max(LIMIT_CENTS, 'That amount is too large'),
  rebuyCount: z.int('Enter a whole number of rebuys').min(0, 'Rebuys cannot be negative').max(100).default(0),
};
export const ownEntry = z.object(entryFields);
export const manyEntries = z
  .object({
    entries: z.array(z.object({ userId: id, ...entryFields })).max(100).default([]),
    removeUserIds: z.array(id).max(100).default([]),
  })
  .refine(({ entries, removeUserIds }) => {
    const ids = [...entries.map((entry) => entry.userId), ...removeUserIds];
    return new Set(ids).size === ids.length;
  }, 'Each player can only appear once');

export const leaderboardQuery = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  sessionId: id.optional(),
});

export const SUITS = ['spade', 'heart', 'diamond', 'club'];
export const FELTS = ['navy', 'green', 'red', 'purple', 'black'];
export const lookChanges = z
  .object({ suit: z.enum(SUITS, 'Pick a suit'), felt: z.enum(FELTS, 'Pick a felt') })
  .partial();

export const newPlayer = z.object({ username });
export const playerChanges = z.object({ username, role: z.enum(['admin', 'player']) }).partial();
