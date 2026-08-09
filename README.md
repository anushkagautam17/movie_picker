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
npm install
npx prisma migrate dev
npm run dev
```

Open <http://localhost:3000>.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app |
| `npm test` | Unit + route tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright) |
| `npm run build` | Production build |
| `npx prisma studio` | Browse your seen/saved data |

## How it works

Each mood in [`src/lib/moods.ts`](src/lib/moods.ts) is a plain config object — genres to
include, genres to exclude, a rating floor, a sort order. That gets turned into TMDB
`/discover` parameters by [`src/lib/query.ts`](src/lib/query.ts).

If your filters return nothing, [`src/lib/relax.ts`](src/lib/relax.ts) drops them in a
fixed order — streaming filter, then runtime, then genre override, then the rating floor —
and the UI tells you which one it dropped.

Tuning the recommendations means editing `moods.ts`. That's the intended way to make it
yours.
