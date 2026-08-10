/** Shown instead of a stack trace when `.env` has no TMDB token. */
export function SetupNotice() {
  return (
    <div className="rounded-2xl border border-accent/40 bg-surface p-6">
      <h2 className="text-lg font-semibold">One setup step left</h2>
      <p className="mt-2 text-sm text-muted">
        This app needs a free TMDB API token to look films up. It takes about five minutes.
      </p>
      <ol className="mt-4 flex list-decimal flex-col gap-2 pl-5 text-sm">
        <li>
          Create an account at{" "}
          <a
            className="text-accent underline underline-offset-4"
            href="https://www.themoviedb.org/signup"
            target="_blank"
            rel="noreferrer"
          >
            themoviedb.org
          </a>
        </li>
        <li>
          Request a Developer key at{" "}
          <a
            className="text-accent underline underline-offset-4"
            href="https://www.themoviedb.org/settings/api"
            target="_blank"
            rel="noreferrer"
          >
            Settings → API
          </a>
        </li>
        <li>
          Copy the <strong>API Read Access Token</strong> (the long one starting{" "}
          <code className="rounded bg-surface-raised px-1">eyJ</code>)
        </li>
        <li>
          Paste it into <code className="rounded bg-surface-raised px-1">.env</code> as{" "}
          <code className="rounded bg-surface-raised px-1">TMDB_ACCESS_TOKEN=…</code>
        </li>
        <li>Restart the dev server</li>
      </ol>
      <p className="mt-4 text-sm text-muted">
        Then run <code className="rounded bg-surface-raised px-1">npm run tmdb:check</code> to
        confirm the token works.
      </p>
    </div>
  );
}
