/**
 * Verifies the IDs hard-coded in src/lib against the live TMDB API.
 *
 * Provider IDs in particular drift as services rebrand (Hotstar → JioHotstar),
 * and a wrong ID fails silently: the streaming filter just returns nothing.
 *
 * Run: npm run tmdb:check
 */
import { GENRE } from "../src/lib/genres.ts";
import { MY_PROVIDERS, WATCH_REGION } from "../src/lib/providers.ts";

const token = process.env.TMDB_ACCESS_TOKEN?.trim();
if (!token) {
  console.error("TMDB_ACCESS_TOKEN is not set. Copy .env.example to .env — see the README.");
  process.exit(1);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function tmdb<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = `https://api.themoviedb.org/3${path}?${new URLSearchParams(params)}`;

  // Connections to TMDB get reset in bursts on some networks.
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      });
      if (!response.ok) {
        console.error(`TMDB ${response.status} for ${path}`);
        if (response.status === 401) console.error("That token was rejected. Check .env.");
        process.exit(1);
      }
      return (await response.json()) as T;
    } catch (error) {
      if (attempt === 3) {
        console.error(`Could not reach TMDB after 3 attempts: ${String(error)}`);
        process.exit(1);
      }
      await sleep(500 * attempt);
    }
  }

  throw new Error("unreachable");
}

let problems = 0;

console.log("Checking genre IDs…");
const { genres } = await tmdb<{ genres: { id: number; name: string }[] }>("/genre/movie/list", {
  language: "en-US",
});
const liveGenreIds = new Set(genres.map((g) => g.id));
for (const [key, id] of Object.entries(GENRE)) {
  if (!liveGenreIds.has(id)) {
    console.error(`  ✗ ${key} (${id}) is not a TMDB genre any more`);
    problems++;
  }
}
if (problems === 0) console.log(`  ✓ all ${Object.keys(GENRE).length} genre IDs valid`);

console.log(`\nChecking provider IDs for region ${WATCH_REGION}…`);
const { results } = await tmdb<{
  results: { provider_id: number; provider_name: string }[];
}>("/watch/providers/movie", { watch_region: WATCH_REGION });
const liveProviders = new Map(results.map((p) => [p.provider_id, p.provider_name]));

for (const provider of MY_PROVIDERS) {
  const liveName = liveProviders.get(provider.id);
  if (!liveName) {
    console.error(`  ✗ ${provider.label} (${provider.id}) is not available in ${WATCH_REGION}`);
    problems++;
  } else if (liveName !== provider.name) {
    console.warn(`  ! ${provider.id} is now called "${liveName}" (config says "${provider.name}")`);
  } else {
    console.log(`  ✓ ${provider.id} — ${liveName}`);
  }
}

if (problems > 0) {
  console.error(`\n${problems} problem(s) found. Fix src/lib before relying on the filter.`);
  process.exit(1);
}
console.log("\nAll good.");
