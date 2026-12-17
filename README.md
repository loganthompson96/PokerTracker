# Poker Tracker

Track poker nights with friends: who won, who lost, and whether the night adds up.

- **Players** enter their own result while a night is open, and see standings and history.
- **Admins** also start and close nights, enter or fix everyone's results, and log past nights.
- **The owner** also manages players, roles, login links and backups.

There is no open registration. The owner creates a one-time login link for each player.

**Live:** https://pokertracker.onrender.com (invite only, so there is no public login)

**Stack:** React 19 (Vite), TanStack Query, Chart.js, Node 24, Express 5, Postgres (Neon), Render.

## How it is built

- **Money is exact.** Amounts are integer cents end to end. Totals, ranks and running winnings are computed in SQL, not in JavaScript.
- **The database enforces the rules.** One entry per player per night, at most one open night, a single owner, case-insensitive unique names, and no deleting a player who has results.
- **Saves are all or nothing.** An admin's edit of a whole night runs in one transaction, with a row lock so the night cannot close halfway through.
- **Logins are hardened.** bcrypt passwords, sessions stored in Postgres with a new session ID at login, secure cookies, rate-limited login, and login times that don't reveal which names exist.
- **Invite links instead of sign-up.** Tokens are random, stored only as hashes, work once, expire after 7 days, and are kept out of the Referer header. Using one as a password reset signs the player out everywhere.
- **Roles are checked on every request** and read fresh from the database, so a demotion applies immediately. Rebuy counts are visible only to the player and to admins.
- **Tested against a real Postgres.** 114 API tests cover every role on every endpoint, plus client tests. CI runs lint, tests and the build on every push.

## Run it locally

```bash
npm install
cp .env.example .env
npm run dev
```

This starts a local Postgres (kept in `.pgdata/`, nothing to install), the API and the client. Then, in a second terminal:

```bash
npm run create-owner -- <your-name>  # prints a link to set your password
```

Open the link. The app is at http://localhost:5173.

| Command | What it does |
|---|---|
| `npm test` | API tests on a throwaway Postgres, then client tests |
| `npm run lint` | Check code style and common mistakes |
| `npm run build` / `npm start` | Build the client, then serve everything on port 3000 |
| `npm run migrate` | Apply new files in `migrations/` |

## Deploy

The app runs on Render's free plan and the database on Neon's free plan.

- **Render** puts the app to sleep after 15 idle minutes. The first visit after that waits about a minute.
- **Neon** pauses the database after 5 idle minutes and wakes it in about a second. Nothing is deleted for being idle.

1. Create a Neon project. This repo is linked to one through `neon.ts` and the Neon CLI (`npm i -g neon`, then `neon login`).
2. Create a file named `.env.production.local`, which git ignores. Use Neon's **direct** connection string
   (under **Connect**, with connection pooling off), because the migration tool needs it:
   ```
   DATABASE_URL=postgresql://...neon.tech/neondb?sslmode=require&channel_binding=require
   APP_URL=https://your-app.onrender.com
   ```
   Keep `.env` pointed at the local database. Neon commands such as `neon link` and `neon checkout` write
   Neon settings into `.env` unless you pass `--no-env-pull`.
3. Create the tables, and your account:
   ```bash
   node --env-file=.env.production.local scripts/migrate.js
   node --env-file=.env.production.local scripts/create-owner.js <your-name>
   ```
4. In Render, create a Blueprint from this repository and enter the same `DATABASE_URL`.
5. Once Render shows the app as live, open the link from step 3. Then send login links from the **Players** page.

When a change adds a migration, run step 3's `migrate.js` **before** deploying it.

## Backups and lockouts

- **Back up:** Players > Download backup. Passwords are not included.
- **Restore:** into an empty, migrated database, run `scripts/restore.js <backup.json>`, then `create-owner.js` with the owner's name, and send new links.
- **Player forgot their password:** send them a new login link.
- **Owner locked out:** run `create-owner.js` again with the same name.

## Good to know

- Money is stored in whole cents and dates as plain calendar dates.
- Only one night can be open at a time. Nights may be closed even if they do not add up to $0.
- Each player picks a card suit, which everyone sees, and a felt colour that only they see.
- Every new table needs `ENABLE ROW LEVEL SECURITY`, in case a host exposes tables through a REST API. A test checks this.

## License

[MIT](LICENSE)
