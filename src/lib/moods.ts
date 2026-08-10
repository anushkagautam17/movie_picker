import { GENRE, type GenreId } from "./genres";

export type MoodId =
  | "cozy"
  | "thrilling"
  | "laugh"
  | "cry"
  | "mind-bending"
  | "romantic"
  | "dark"
  | "feel-good";

/** TMDB `sort_by` values this app uses. */
export type SortBy =
  | "popularity.desc"
  | "vote_average.desc"
  | "revenue.desc"
  | "primary_release_date.desc";

export interface Mood {
  id: MoodId;
  label: string;
  /** Shown under the mood chips and reused as the "why this matched" line. */
  blurb: string;
  /** Any one of these genres qualifies a film (OR). */
  includeGenres: GenreId[];
  /** None of these may be present (AND NOT). Survives a genre override. */
  excludeGenres: GenreId[];
  /** TMDB `vote_average.gte` floor. */
  minVoteAverage: number;
  sortBy: SortBy;
}

/**
 * The heart of the app. Editing these numbers is how you make the
 * recommendations feel like yours — no other file needs to change.
 */
export const MOODS: Mood[] = [
  {
    id: "cozy",
    label: "Cozy",
    blurb: "Warm, low-stakes, easy to sink into.",
    includeGenres: [GENRE.family, GENRE.animation, GENRE.comedy, GENRE.fantasy],
    excludeGenres: [GENRE.horror, GENRE.thriller, GENRE.war, GENRE.crime],
    minVoteAverage: 6.5,
    sortBy: "popularity.desc",
  },
  {
    id: "thrilling",
    label: "Thrilling",
    blurb: "Tense, fast, hard to look away from.",
    includeGenres: [GENRE.thriller, GENRE.action, GENRE.mystery],
    excludeGenres: [GENRE.family, GENRE.documentary],
    minVoteAverage: 6.3,
    sortBy: "popularity.desc",
  },
  {
    id: "laugh",
    label: "Need a Laugh",
    blurb: "Built to be funny, nothing heavier underneath.",
    includeGenres: [GENRE.comedy],
    excludeGenres: [GENRE.horror, GENRE.war, GENRE.documentary],
    minVoteAverage: 6.4,
    sortBy: "popularity.desc",
  },
  {
    id: "cry",
    label: "Want to Cry",
    blurb: "Earns its tears — go in with tissues.",
    includeGenres: [GENRE.drama, GENRE.romance],
    excludeGenres: [GENRE.comedy, GENRE.action, GENRE.horror],
    minVoteAverage: 7.0,
    sortBy: "vote_average.desc",
  },
  {
    id: "mind-bending",
    label: "Mind-Bending",
    blurb: "Rearranges something in your head.",
    includeGenres: [GENRE.scienceFiction, GENRE.mystery],
    excludeGenres: [GENRE.family, GENRE.romance],
    minVoteAverage: 6.8,
    sortBy: "vote_average.desc",
  },
  {
    id: "romantic",
    label: "Romantic",
    blurb: "Two people, and whether they make it.",
    includeGenres: [GENRE.romance],
    excludeGenres: [GENRE.horror, GENRE.war],
    minVoteAverage: 6.3,
    sortBy: "popularity.desc",
  },
  {
    id: "dark",
    label: "Dark & Gritty",
    blurb: "Morally murky, no one gets out clean.",
    includeGenres: [GENRE.crime, GENRE.thriller, GENRE.drama],
    excludeGenres: [GENRE.family, GENRE.animation, GENRE.comedy, GENRE.music],
    minVoteAverage: 6.8,
    sortBy: "vote_average.desc",
  },
  {
    id: "feel-good",
    label: "Feel-Good",
    blurb: "You'll finish it lighter than you started.",
    includeGenres: [GENRE.comedy, GENRE.family, GENRE.music, GENRE.adventure],
    excludeGenres: [GENRE.horror, GENRE.war, GENRE.crime, GENRE.thriller],
    minVoteAverage: 7.0,
    sortBy: "popularity.desc",
  },
];

const MOODS_BY_ID = new Map(MOODS.map((m) => [m.id, m]));

export function getMood(id: MoodId): Mood {
  const mood = MOODS_BY_ID.get(id);
  if (!mood) throw new Error(`Unknown mood: ${id}`);
  return mood;
}

export function isMoodId(value: unknown): value is MoodId {
  return typeof value === "string" && MOODS_BY_ID.has(value as MoodId);
}
