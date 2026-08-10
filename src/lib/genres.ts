/**
 * TMDB movie genre IDs.
 *
 * These are fixed values from TMDB's `/genre/movie/list` endpoint. Run
 * `npm run tmdb:check` to confirm them against the live API.
 */
export const GENRE = {
  action: 28,
  adventure: 12,
  animation: 16,
  comedy: 35,
  crime: 80,
  documentary: 99,
  drama: 18,
  family: 10751,
  fantasy: 14,
  history: 36,
  horror: 27,
  music: 10402,
  mystery: 9648,
  romance: 10749,
  scienceFiction: 878,
  tvMovie: 10770,
  thriller: 53,
  war: 10752,
  western: 37,
} as const;

export type GenreId = (typeof GENRE)[keyof typeof GENRE];

/** Genres offered as override chips in the UI, in display order. */
export const SELECTABLE_GENRES: { id: GenreId; label: string }[] = [
  { id: GENRE.action, label: "Action" },
  { id: GENRE.adventure, label: "Adventure" },
  { id: GENRE.animation, label: "Animation" },
  { id: GENRE.comedy, label: "Comedy" },
  { id: GENRE.crime, label: "Crime" },
  { id: GENRE.documentary, label: "Documentary" },
  { id: GENRE.drama, label: "Drama" },
  { id: GENRE.family, label: "Family" },
  { id: GENRE.fantasy, label: "Fantasy" },
  { id: GENRE.history, label: "History" },
  { id: GENRE.horror, label: "Horror" },
  { id: GENRE.music, label: "Music" },
  { id: GENRE.mystery, label: "Mystery" },
  { id: GENRE.romance, label: "Romance" },
  { id: GENRE.scienceFiction, label: "Sci-Fi" },
  { id: GENRE.thriller, label: "Thriller" },
  { id: GENRE.war, label: "War" },
  { id: GENRE.western, label: "Western" },
];

const GENRE_LABELS = new Map(SELECTABLE_GENRES.map((g) => [g.id as number, g.label]));

export function genreLabel(id: number): string | undefined {
  return GENRE_LABELS.get(id);
}
