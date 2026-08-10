/**
 * A tiny stand-in for TMDB, so the e2e suite is deterministic and needs no
 * API token. TMDB calls happen server-side, so they can't be intercepted from
 * the browser — the app is pointed here with TMDB_BASE_URL instead.
 */
import { createServer } from "node:http";

const PORT = Number(process.env.MOCK_TMDB_PORT ?? 4010);

/**
 * Three English films; Hindi and Korean deliberately return nothing.
 *
 * Runtimes differ on purpose, and /discover returns all three whatever the
 * runtime filter says — that mirrors TMDB, whose runtime filter leaks films
 * that its own details endpoint reports as far longer. Only Alpha fits "Quick".
 */
const CATALOGUE = [
  { id: 101, title: "Alpha Test Film", runtime: 85 },
  { id: 102, title: "Beta Test Film", runtime: 100 },
  { id: 103, title: "Gamma Test Film", runtime: 140 },
  { id: 104, title: "Delta Test Film", runtime: 88 },
  { id: 105, title: "Epsilon Test Film", runtime: 120 },
  { id: 106, title: "Zeta Test Film", runtime: 150 },
];

/** The only two that fit the "Quick" bucket. */
export const SHORT_FILM_IDS = [101, 104];

function discoverResult({ id, title }) {
  return {
    id,
    title,
    original_language: "en",
    poster_path: null,
    backdrop_path: null,
    release_date: "2016-05-01",
    vote_average: 7.5,
    overview: `${title} is a fixture used by the end-to-end tests.`,
  };
}

function details({ id, title, runtime }) {
  return {
    id,
    title,
    overview: `${title} is a fixture used by the end-to-end tests.`,
    runtime,
    release_date: "2016-05-01",
    vote_average: 7.5,
    poster_path: null,
    backdrop_path: null,
    genres: [{ id: 35, name: "Comedy" }],
    "watch/providers": {
      results: {
        IN: { flatrate: [{ provider_id: 8, provider_name: "Netflix", logo_path: null }] },
      },
    },
  };
}

const server = createServer((request, response) => {
  const url = new URL(request.url, `http://localhost:${PORT}`);
  const send = (status, body) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(body));
  };

  if (url.pathname === "/discover/movie") {
    const language = url.searchParams.get("with_original_language");
    const results = language === "en" ? CATALOGUE.map(discoverResult) : [];
    return send(200, { page: 1, total_pages: 1, total_results: results.length, results });
  }

  const movieMatch = url.pathname.match(/^\/movie\/(\d+)$/);
  if (movieMatch) {
    const movie = CATALOGUE.find((m) => m.id === Number(movieMatch[1]));
    return movie ? send(200, details(movie)) : send(404, { status_message: "Not found" });
  }

  return send(404, { status_message: `No stub for ${url.pathname}` });
});

server.listen(PORT, () => console.log(`mock TMDB listening on ${PORT}`));
