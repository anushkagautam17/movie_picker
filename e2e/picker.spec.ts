import { expect, test } from "@playwright/test";

const card = "article";

test.describe("picking a film", () => {
  test("mood, time and a single recommendation", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Movie Picker" })).toBeVisible();

    // Nothing to find until a mood is chosen.
    const find = page.getByRole("button", { name: "Find me a film" });
    await expect(find).toBeDisabled();

    await page.getByRole("button", { name: "Cozy" }).click();
    await expect(page.getByText("Warm, low-stakes, easy to sink into.")).toBeVisible();
    await expect(find).toBeEnabled();

    await page.getByRole("button", { name: "Quick", exact: false }).first().click();
    await find.click();

    await expect(page.locator(card)).toBeVisible();
    // The stub returns every film whatever the runtime filter says, just as
    // TMDB does. Only Alpha (85m) and Delta (88m) fit "Quick", so anything
    // else here would mean the runtime rule isn't being enforced.
    await expect(page.locator(card).getByRole("heading")).toHaveText(/Alpha|Delta/);
    await expect(page.locator(card).getByText(/1h 2[58]m/)).toBeVisible();
    await expect(page.locator(card).getByText("Netflix")).toBeVisible();
    await expect(page.getByText(/Nothing that short matched/)).toBeHidden();
  });

  test("shuffle offers a different film", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Cozy" }).click();
    await page.getByRole("button", { name: "Find me a film" }).click();

    const title = page.locator(card).getByRole("heading");
    await expect(title).toBeVisible();
    const first = await title.textContent();

    await page.getByRole("button", { name: "Show me another" }).click();
    await expect(title).not.toHaveText(first ?? "");
  });

  test("a film marked seen never comes back", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Thrilling" }).click();
    await page.getByRole("button", { name: "Find me a film" }).click();

    const title = page.locator(card).getByRole("heading");
    await expect(title).toBeVisible();
    const seenTitle = await title.textContent();

    await page.getByRole("button", { name: "Seen it" }).click();
    await expect(title).not.toHaveText(seenTitle ?? "");

    // A fresh search must not resurrect it — the exclusion is server-side.
    await page.reload();
    await page.getByRole("button", { name: "Thrilling" }).click();
    await page.getByRole("button", { name: "Find me a film" }).click();
    await expect(title).toBeVisible();

    for (let i = 0; i < 3; i++) {
      await expect(title).not.toHaveText(seenTitle ?? "");
      await page.getByRole("button", { name: "Show me another" }).click();
    }
  });
});

test.describe("runtime honesty", () => {
  test("says so when nothing fits the time bucket", async ({ page, request }) => {
    // Seed via the API rather than by clicking through shuffle: this needs an
    // exact pair of films marked seen, and reading a heading straight after a
    // click races the re-render.
    for (const [tmdbId, title] of [
      [101, "Alpha Test Film"],
      [104, "Delta Test Film"],
    ] as const) {
      await request.post("/api/seen", { data: { tmdbId, title } });
    }

    await page.goto("/");
    await page.getByRole("button", { name: "Cozy" }).click();
    await page.getByRole("button", { name: "Quick", exact: false }).first().click();
    await page.getByRole("button", { name: "Find me a film" }).click();

    // Every remaining film overshoots, so it must say so rather than pretend.
    await expect(page.getByText(/Nothing that short matched/)).toBeVisible();
    await expect(page.locator(card)).toBeVisible();
  });
});

test.describe("watchlist", () => {
  test("saving a film puts it on the watchlist, removing takes it off", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Feel-Good" }).click();
    await page.getByRole("button", { name: "Find me a film" }).click();

    const title = page.locator(card).getByRole("heading");
    await expect(title).toBeVisible();
    const savedTitle = (await title.textContent()) ?? "";

    await page.getByRole("button", { name: "♡ Save" }).click();
    await expect(page.getByRole("button", { name: "♥ Saved" })).toBeVisible();

    await page.getByRole("link", { name: "Watchlist →" }).click();
    await expect(page.getByRole("heading", { name: "Watchlist" })).toBeVisible();
    await expect(page.getByText(savedTitle)).toBeVisible();

    await page.getByRole("button", { name: "Remove" }).first().click();
    await expect(page.getByText("Nothing saved yet.")).toBeVisible();
  });

  test("a save survives a reload", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Romantic" }).click();
    await page.getByRole("button", { name: "Find me a film" }).click();
    await expect(page.locator(card)).toBeVisible();

    await page.getByRole("button", { name: "♡ Save" }).click();
    await expect(page.getByRole("button", { name: "♥ Saved" })).toBeVisible();

    await page.goto("/watchlist");
    await expect(page.getByText("1 film saved for later.")).toBeVisible();
  });
});
