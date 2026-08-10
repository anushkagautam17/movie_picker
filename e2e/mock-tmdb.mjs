/**
 * A tiny stand-in for TMDB, so the e2e suite is deterministic and needs no
 * API token. TMDB calls happen server-side, so they can't be intercepted from
 * the browser — the app is pointed here with TMDB_BASE_URL instead.
 */
import { createServer } from "node:http";

const PORT = Number(process.env.MOCK_TMDB_PORT ?? 4010);

/** Three English films; Hindi and Korean deliberately return nothing. */
const CATALOGUE = [
  { id: 101, title: "Alpha Test Film" },
  { id: 102, title: "Beta Test Film" },
  { id: 103, title: "Gamma Test Film" },
];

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

function details({ id, title }) {
  return {
    id,
    title,
    overview: `${title} is a fixture used by the end-to-end tests.`,
    runtime: 100,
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
