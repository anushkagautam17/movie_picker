"use client";

import { Chip } from "./Chip";
import { SELECTABLE_GENRES } from "@/lib/genres";
import { MOODS, type MoodId } from "@/lib/moods";
import { MY_PROVIDERS } from "@/lib/providers";
import { TIME_BUCKETS, type TimeBucketId } from "@/lib/time";

interface PickerControlsProps {
  moodId: MoodId | null;
  onMoodChange: (id: MoodId) => void;
  genreOverride: number[];
  onGenreToggle: (id: number) => void;
  onGenreClear: () => void;
  timeBucket: TimeBucketId;
  onTimeChange: (id: TimeBucketId) => void;
  onlyMyServices: boolean;
  onServicesChange: (value: boolean) => void;
  disabled: boolean;
}

export function PickerControls(props: PickerControlsProps) {
  const selectedMood = props.moodId ? MOODS.find((m) => m.id === props.moodId) : null;
  const serviceNames = MY_PROVIDERS.map((p) => p.label).join(", ");

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="mb-3 text-xs font-semibold tracking-[0.2em] text-muted uppercase">
          How do you feel?
        </h2>
        <div className="flex flex-wrap gap-2">
          {MOODS.map((mood) => (
            <Chip
              key={mood.id}
              selected={props.moodId === mood.id}
              onClick={() => props.onMoodChange(mood.id)}
            >
              {mood.label}
            </Chip>
          ))}
        </div>
        <p className="mt-3 h-5 text-sm text-muted">{selectedMood?.blurb ?? ""}</p>
      </section>

      <section>
        <h2 className="mb-3 text-xs font-semibold tracking-[0.2em] text-muted uppercase">
          How long have you got?
        </h2>
        <div className="flex flex-wrap gap-2">
          {TIME_BUCKETS.map((bucket) => (
            <Chip
              key={bucket.id}
              selected={props.timeBucket === bucket.id}
              onClick={() => props.onTimeChange(bucket.id)}
              hint={bucket.hint}
            >
              {bucket.label}
            </Chip>
          ))}
        </div>
      </section>

      <section>
        <details className="group">
          <summary className="cursor-pointer list-none text-xs font-semibold tracking-[0.2em] text-muted uppercase hover:text-foreground">
            <span className="inline-block transition-transform group-open:rotate-90">›</span>{" "}
            Override the genres
            {props.genreOverride.length > 0 ? (
              <span className="ml-2 text-accent normal-case tracking-normal">
                {props.genreOverride.length} selected
              </span>
            ) : null}
          </summary>
          <div className="mt-4 flex flex-wrap gap-2">
            {SELECTABLE_GENRES.map((genre) => (
              <Chip
                key={genre.id}
                selected={props.genreOverride.includes(genre.id)}
                onClick={() => props.onGenreToggle(genre.id)}
              >
                {genre.label}
              </Chip>
            ))}
          </div>
          {props.genreOverride.length > 0 ? (
            <button
              type="button"
              onClick={props.onGenreClear}
              className="mt-3 text-sm text-muted underline underline-offset-4 hover:text-foreground"
            >
              Clear genres
            </button>
          ) : (
            <p className="mt-3 text-sm text-muted">
              Leave these alone and the mood picks the genres for you.
            </p>
          )}
        </details>
      </section>

      <section className="flex flex-col gap-3">
        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={props.onlyMyServices}
            onChange={(event) => props.onServicesChange(event.target.checked)}
            className="size-4 accent-[var(--accent)]"
          />
          <span>
            Only what I can stream
            <span className="ml-2 text-muted">{serviceNames}</span>
          </span>
        </label>

        <button
          type="submit"
          disabled={props.disabled}
          className="self-start rounded-full bg-accent px-8 py-3 font-medium text-accent-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Find me a film
        </button>
      </section>
    </div>
  );
}
