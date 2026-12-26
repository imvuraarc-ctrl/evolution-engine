# The City

The shared, online half of Evo Engine: accounts, Rooms, posts and notes, for people with or without an engine.
Plan: [docs/social/phase-5-plan.md](../docs/social/phase-5-plan.md). **Not online yet**; private test, by invitation.

It is a separate app from the engine. It shares only the design (colours, fonts, the mark) and the joining rules in
`lib/domain/joining.ts`. It never reads the engine's database or settings, and the engine never gets the City's.

## Trying it on your own computer

From the main folder: `npm install`, then `npm run city:try`. Nothing else to install: the database is PGlite, kept in
`city/.data/try`, and sign-in codes are printed in the window instead of being emailed. Delete that folder to start again.

## Running it with PostgreSQL

You need PostgreSQL (tested on 16). Copy `.env.example` to `.env.local`, fill it in, load it into the shell, then from
this folder:

| Command | What it does |
| --- | --- |
| `npm run migrate` | Brings the database up to date. Safe to repeat |
| `npm run invite -- "Name"` | Prints one invitation link. Needed for the first account |
| `npm run dev` | The app at http://localhost:3200 |
| `npm run cleanup` | The nightly job: removes whatever has expired |
| `npm test` | Tests on a real PostgreSQL. Set `CITY_TEST_SERVER` first; each run makes and drops its own database |
| `npm run test:e2e` | Builds the app and tests it in a browser, the same way |

Use `localhost`, not `127.0.0.1`: passkeys need a name. A passkey only works on the address it was made on, so settle
the real address before testers join.

## Where things are

- `server/`: every rule, as plain functions that take the database and the person asking. `auth.ts` sets up the sign-in
  library (Better Auth) and what it may not do; `joining.ts` is the only way to a new account.
- `app/*-actions.ts`: what a browser may ask for. Each one works out who is asking before anything else.
- `proxy.ts`: the content security policy. Only our own scripts can run.
- `server/migrations/`: numbered SQL files, each applied once. Never edit one that has been applied.

## Kept, and not kept

- **Never stored:** passwords, birth dates, states, network addresses, browser names.
- **Stored only as fingerprints:** invitation links, sign-in codes, limits, a deleted account's handle (90 days).
- **After an account is deleted:** only reports about it, without the name, for up to 90 days after they are decided.
