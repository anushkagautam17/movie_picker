export type LanguageCode = "en" | "hi" | "ko";

export interface LanguageConfig {
  code: LanguageCode;
  label: string;
  /**
   * `vote_count.gte` floor. English titles accumulate far more TMDB votes than
   * Hindi or Korean ones, so a single global floor would quietly erase
   * everything that isn't Hollywood.
   */
  minVoteCount: number;
  /** Floor used after the relaxation ladder gives up on quality. */
  relaxedMinVoteCount: number;
}

export const LANGUAGES: LanguageConfig[] = [
  { code: "en", label: "English", minVoteCount: 300, relaxedMinVoteCount: 50 },
  { code: "hi", label: "Hindi", minVoteCount: 100, relaxedMinVoteCount: 20 },
  { code: "ko", label: "Korean", minVoteCount: 100, relaxedMinVoteCount: 20 },
];
