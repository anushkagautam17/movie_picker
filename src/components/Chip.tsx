"use client";

import type { ReactNode } from "react";

interface ChipProps {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  /** Small secondary line inside the chip. */
  hint?: string;
}

export function Chip({ selected, onClick, children, hint }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={[
        "rounded-full border px-4 py-2 text-sm transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        selected
          ? "border-accent bg-accent text-accent-ink font-medium"
          : "border-border bg-surface text-foreground hover:border-muted hover:bg-surface-raised",
      ].join(" ")}
    >
      {children}
      {hint ? (
        <span className={selected ? "ml-2 opacity-70" : "ml-2 text-muted"}>{hint}</span>
      ) : null}
    </button>
  );
}
