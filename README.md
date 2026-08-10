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

### 3. Install and run

```bash
npm install                # also generates the Prisma client
npx prisma migrate dev     # creates dev.db
npm run tmdb:check         # confirms your token and the hard-coded IDs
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
| `npm run build` | Production build |
| `npx prisma studio` | Browse your seen/saved data |

First e2e run only: `npx playwright install chromium`.

## How it works

Each mood in [`src/lib/moods.ts`](src/lib/moods.ts) is a plain config object — genres to
include, genres to exclude, a rating floor, a sort order. That gets turned into TMDB
`/discover` parameters by [`src/lib/query.ts`](src/lib/query.ts).

If your filters return nothing, [`src/lib/relax.ts`](src/lib/relax.ts) drops them in a
fixed order — streaming filter, then runtime, then genre override, then the rating floor —
and the UI tells you which one it dropped.

Your seen list and watchlist live in a local SQLite file (`dev.db`) via Prisma. There is no
user table — single tenant means one user, so there's nobody to scope rows to.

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
some networks. The app retries three times per request, so this usually recovers on its
own; if `npm run tmdb:check` fails, run it again.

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
