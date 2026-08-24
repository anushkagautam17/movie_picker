# Movie Picker

Tell it how you feel and how long you've got. It hands you **one** film to watch tonight.

Single-tenant by design: no accounts, no login, runs on your machine for you.

- **Mood-first** — pick one of 8 moods; optionally override the genres it implies
- **Time-aware** — Quick / Standard / Long haul / Any
- **One pick, not a wall** — shuffle until something lands
- **Remembers** — "Seen it" never comes back; ♡ saves to your watchlist
- **India streaming** — shows what's on Netflix / Prime Video / JioHotstar, with an
  optional "only what I can stream" filter

## Setup

### 1. Get a TMDB API key (free)

1. Go to <https://www.themoviedb.org/signup> and create an account.
2. Verify your email, then sign in.
3. Open <https://www.themoviedb.org/settings/api>.
4. Click **Request an API Key** and choose **Developer**.
5. Accept the terms. On the application form, any honest answer works — it's a personal
   project, URL can be `http://localhost:3000`, description can be
   "personal movie recommendation app".
6. Once approved (usually instant), the API page shows two credentials. Copy the
   **API Read Access Token** — the long one that starts with `eyJ`, *not* the short
   32-character API Key.

### 2. Configure the app

```bash
cp .env.example .env
```

Paste the token into `.env`:

```
TMDB_ACCESS_TOKEN=eyJhbGciOi...
```

The token is only ever read on the server — it never reaches your browser.

### 3. Add a database

Storage is PostgreSQL. This project runs on [Prisma Postgres](https://console.prisma.io),
but any Postgres works — Neon, Supabase, Vercel Postgres, or a local server.

Create a database, then put its connection string in `.env`:

```
DATABASE_URL="postgres://…"   # used by the running app
DIRECT_URL="postgres://…"     # used by `prisma migrate`
```

On Prisma Postgres both are the same pooled string; migrations run through it fine. On
Neon they differ: `DATABASE_URL` must be the `-pooler` host (serverless functions open a
connection each and exhaust a direct endpoint), while `DIRECT_URL` must be the direct one,
because poolers can't run migration DDL.

> Don't run the `prisma bootstrap` command the Prisma Console offers. It writes a starter
> schema and would overwrite `prisma/schema.prisma`. This project already has its schema
> and migration — the connection string is all you need.

### 4. Install and run

```bash
npm install                  # also generates the Prisma client
npx prisma migrate deploy    # creates the tables
npm run tmdb:check           # confirms your token and the hard-coded IDs
npm run dev
```

Open <http://localhost:3000>.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app |
| `npm test` | Unit + route tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright, against a stubbed TMDB) |
| `npm run tmdb:check` | Verify your token and the genre/provider IDs |
| `npm run db:restore` | Re-insert the rows in `prisma/backup-2026-08-14.json` |
| `npm run build` | Production build (no migrations) |
| `npx prisma studio` | Browse your seen/saved data |

First e2e run only: `npx playwright install chromium`.

## Deploying to Vercel

1. Set **all three** of `TMDB_ACCESS_TOKEN`, `DATABASE_URL` and `DIRECT_URL` in the Vercel
   project's environment variables, for the Production environment. A missing one fails
   the build with `Connection url is empty`.
2. Push. Vercel runs the `vercel-build` script, which applies migrations before building.

Do **not** set `TEST_DATABASE_URL` in Vercel — it is only for the local e2e suite.

`build` deliberately stays as plain `next build`, so running a local build can never
apply migrations to production. `postinstall` handles `prisma generate`, which matters
because the generated client is gitignored.

3. Set `APP_PASSWORD` to lock the deployment (see below). Without it, anyone with
   the URL can read and change your watchlist.

## The password gate

This app is single-tenant — one user, no accounts — so it uses a single shared password
rather than a login system.

Set `APP_PASSWORD` and every page and API requires a session; leave it empty and the app
behaves exactly as it always has, with no login at all. That keeps local development and
the e2e suite unchanged while making a public deployment safe to share.

The cookie holds only an expiry and an HMAC over it, signed with the password itself —
the password is never stored in the browser, and changing it signs out every existing
session. The gate lives in [`src/proxy.ts`](src/proxy.ts), which must sit beside `app/`
rather than at the project root, since this project uses `src/`.

## How it works

Each mood in [`src/lib/moods.ts`](src/lib/moods.ts) is a plain config object — genres to
include, genres to exclude, a rating floor, a sort order. That gets turned into TMDB
`/discover` parameters by [`src/lib/query.ts`](src/lib/query.ts).

If your filters return nothing, [`src/lib/relax.ts`](src/lib/relax.ts) drops them in a
fixed order — streaming filter, then runtime, then genre override, then the rating floor —
and the UI tells you which one it dropped.

Your seen list and watchlist live in PostgreSQL via Prisma. There is no user table —
single tenant means one user, so there's nobody to scope rows to.

### TMDB's runtime filter can't be trusted

TMDB's `/discover` runtime filter disagrees with TMDB's own details endpoint. A single
"under 90 minutes" search came back with 10 of 17 films longer than that — the worst was
115 minutes.

So the app checks the real runtime itself ([`fitsBucket`](src/lib/time.ts)) and skips the
films TMDB got wrong ([`choosePick`](src/lib/pick.ts)). If nothing in the first ten
candidates genuinely fits, it shows the closest one and says so rather than quietly
handing you a two-hour film labelled "Quick".

## Troubleshooting

**`EPERM: operation not permitted, unlink '.next\...'` during a build.** OneDrive is
holding files in `.next` open. Delete the folder and retry (`rm -rf .next`). To stop it
recurring, exclude `.next` from OneDrive sync, or keep the project outside your OneDrive
folder.

**`fetch failed` / `ECONNRESET` reaching TMDB.** Connections to TMDB get reset in bursts on
some networks. The app makes four attempts per request with backoff, so this usually
recovers on its own; if `npm run tmdb:check` fails, run it again.

**`prisma migrate` fails but the app works.** On Neon, migrations need `DIRECT_URL` — its
pooled endpoint can't run DDL. Check the direct string (no `-pooler` in the host) is set.
Prisma Postgres has no such split.

**`too many connections`.** On Neon, the app is using a direct endpoint instead of the
pooled one. `DATABASE_URL` must be the `-pooler` host.

**`TEST_DATABASE_URL is not set`** when running e2e. The suite empties its tables on every
run, so it needs a schema of its own: the same connection string as `DATABASE_URL` with
`?schema=e2e_test` appended. It refuses to start if the schema is missing or is `public`.

**`Timed out trying to acquire a postgres advisory lock`** during a migration. Pooled
endpoints break Prisma's session-scoped advisory lock. Set
`PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=true` for that command — `vercel-build` and the e2e
setup already do.

### Making it yours

| Want to change | Edit |
|---|---|
| What a mood means | [`src/lib/moods.ts`](src/lib/moods.ts) |
| Which languages are in the pool | [`src/lib/languages.ts`](src/lib/languages.ts) |
| Your streaming subscriptions | [`src/lib/providers.ts`](src/lib/providers.ts) |
| The time buckets | [`src/lib/time.ts`](src/lib/time.ts) |

After editing `providers.ts`, run `npm run tmdb:check` — a wrong provider ID fails
silently, by returning nothing.

## Tests

Vitest covers the mood mapping, genre-override semantics, time buckets, every rung of the
relaxation ladder, request validation and the API routes (TMDB mocked at the module
boundary).

Playwright drives a real browser against a built app and a local TMDB stub
([`e2e/mock-tmdb.mjs`](e2e/mock-tmdb.mjs)) — no API token needed. Its tables live in a
separate `e2e_test` PostgreSQL schema inside the same database, so nothing expires and
your real data is never touched.

That isolation only works because [`src/lib/db.ts`](src/lib/db.ts) passes the schema to
the adapter explicitly: the Prisma CLI honours `?schema=` in the connection string but
`pg` ignores it, so without that the app would read and write `public` while migrations
targeted `e2e_test`.
