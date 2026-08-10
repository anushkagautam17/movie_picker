import { defineConfig } from "@playwright/test";

const APP_PORT = 3100;
const MOCK_PORT = 4010;

/** A throwaway database, so the suite never touches your real seen list. */
const TEST_DATABASE_URL = "file:./e2e-test.db";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  reporter: process.env.CI ? "list" : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    trace: "on-first-retry",
  },
  globalSetup: "./e2e/global-setup.ts",
  webServer: [
    {
      command: `node e2e/mock-tmdb.mjs`,
      port: MOCK_PORT,
      reuseExistingServer: false,
      env: { MOCK_TMDB_PORT: String(MOCK_PORT) },
    },
    {
      // Built rather than `next dev`: Next 16 refuses a second dev server in
      // the same project, and you'll usually have one already running.
      command: `npm run build && npx next start --port ${APP_PORT}`,
      port: APP_PORT,
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        TMDB_ACCESS_TOKEN: "e2e-fake-token",
        TMDB_BASE_URL: `http://localhost:${MOCK_PORT}`,
        DATABASE_URL: TEST_DATABASE_URL,
      },
    },
  ],
});

export { TEST_DATABASE_URL };
