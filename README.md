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

Storage is PostgreSQL on [Neon](https://neon.tech). Create a project, then copy both
connection strings it gives you into `.env`:

```
DATABASE_URL="…-pooler…"   # pooled — used by the running app
DIRECT_URL="…"             # direct  — used by `prisma migrate` only
```

Both are needed. Poolers can't run the DDL that migrations issue, and serverless
functions open a connection each, so the app must use the pooled endpoint.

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

1. Set `TMDB_ACCESS_TOKEN`, `DATABASE_URL` (pooled) and `DIRECT_URL` (direct) in the
   Vercel project's environment variables.
2. Push. Vercel runs the `vercel-build` script, which applies migrations before
   building: `prisma migrate deploy && next build`.

`build` deliberately stays as plain `next build`, so running a local build can never
apply migrations to production. `postinstall` handles `prisma generate`, which matters
because the generated client is gitignored.

> **This app has no authentication.** It was built single-tenant — one user, no login.
> On a public URL, anyone with the link can read and change your watchlist and seen list.
> Use Vercel's deployment protection, or add auth, before sharing the URL.

## How it works

Each mood in [`src/lib/moods.ts`](src/lib/moods.ts) is a plain config object — genres to
include, genres to exclude, a rating floor, a sort order. That gets turned into TMDB
`/discover` parameters by [`src/lib/query.ts`](src/lib/query.ts).

If your filters return nothing, [`src/lib/relax.ts`](src/lib/relax.ts) drops them in a
fixed order — streaming filter, then runtime, then genre override, then the rating floor —
and the UI tells you which one it dropped.

Your seen list and watchlist live in PostgreSQL (Neon) via Prisma. There is no user table —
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

**`prisma migrate` fails but the app works.** Migrations need `DIRECT_URL` — Neon's pooled
endpoint can't run DDL. Check that the direct string (no `-pooler` in the host) is set.

**`too many connections` from Neon.** The app is using a direct endpoint instead of the
pooled one. `DATABASE_URL` must be the `-pooler` host.

**`TEST_DATABASE_URL is not set`** when running e2e. The suite wipes its database on every
run, so it needs a database of its own — it refuses to run against `DATABASE_URL`.

**e2e fails at `prisma migrate reset`.** Prisma 7 gates that command as a destructive
action and demands explicit consent, which blocks unattended runs. The suite has not been
run since the PostgreSQL migration. The narrower fix is to replace the reset in
[e2e/global-setup.ts](e2e/global-setup.ts) with `prisma migrate deploy` followed by
`TRUNCATE "SeenMovie", "SavedMovie"` — same clean slate, no gate.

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
([`e2e/mock-tmdb.mjs`](e2e/mock-tmdb.mjs)) — no API token needed, and it uses a throwaway
database so your real seen list is never touched.
