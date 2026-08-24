import type { RelaxStep } from "./relax";
import type { MoviePick } from "./tmdb";

export interface RecommendResponse {
  /** The film to show, already hydrated with runtime and providers. */
  pick: MoviePick | null;
  /** TMDB ids to fall back on for "Show me another", in order. */
  queue: number[];
  /** Set when the relaxation ladder had to give something up. */
  message: string | null;
  step: RelaxStep;
  page: number;
  hasMorePages: boolean;
}

export interface PickResponse {
  pick: MoviePick | null;
  /** The queue with everything consumed by this call removed. */
  queue: number[];
  /** Set when the chosen film overshot the requested time bucket. */
  message: string | null;
}

export interface ApiErrorBody {
  code: "NO_API_KEY" | "TMDB_ERROR" | "DATABASE_ERROR" | "BAD_REQUEST" | "NOT_FOUND";
  error: string;
}
