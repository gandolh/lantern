import type { ListRow, PoolTitle, TitleState } from "@lantern/shared";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const PAGE_SIZE = 50;

/** Film 1, Series 2, Film 3 and so on. The first 160 are rated, every other pair of them good; the rest are listed. */
const TITLES: PoolTitle[] = Array.from({ length: 220 }, (_, i) => {
  const kind = i % 2 === 0 ? "movie" : "series";
  return {
    imdbId: `tt92${String(i + 1).padStart(5, "0")}`,
    kind,
    imdbType: kind === "movie" ? "movie" : "tvSeries",
    title: `${kind === "movie" ? "Film" : "Series"} ${i + 1}`,
    year: 1990 + (i % 30),
    endYear: null,
    runtime: 100,
    genres: ["Drama"],
    rating: 7.5,
    votes: 90_000 - i,
  };
});

/** The lists, search and suggestions over enough titles to scroll. A verdict given on a page moves the title. */
async function stubLongLists(page: Page) {
  const states = new Map<string, TitleState>(
    TITLES.map((title, i) => [title.imdbId, i >= 160 ? "want_to_watch" : i % 4 < 2 ? "good" : "amazing"]),
  );
  await page.route(/\/lantern-api\/v1\/(lists|search|suggestions|titles)/, (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^.*\/v1/, "");
    const query = url.searchParams;
    const json = (body: unknown) => route.fulfill({ contentType: "application/json", body: JSON.stringify(body) });
    const found = TITLES.filter((title) => !query.get("kind") || title.kind === query.get("kind"));

    if (path.startsWith("/lists/")) {
      const wanted = (state: TitleState | undefined) =>
        path === "/lists/watchlist"
          ? state === "want_to_watch"
          : query.get("rating") === null
            ? state === "good" || state === "amazing"
            : state === query.get("rating");
      const all = found.filter(({ imdbId }) => wanted(states.get(imdbId)));
      const from = Number(query.get("cursor") ?? 0);
      const rows = all.slice(from, from + PAGE_SIZE).map((title): ListRow => ({
        title,
        state: states.get(title.imdbId) ?? "good",
        updatedAt: 1_700_000_000_000,
        poster: false,
        inPool: true,
      }));
      const counts = { awful: 0, meh: 0, good: 0, amazing: 0, not_interested: 0, want_to_watch: 0 };
      for (const state of states.values()) counts[state] += 1;
      return json({ rows, next: from + PAGE_SIZE < all.length ? String(from + PAGE_SIZE) : null, counts });
    }
    if (path === "/search") {
      const words = (query.get("q") ?? "").toLowerCase();
      const results = found.filter(({ title }) => title.toLowerCase().includes(words)).slice(0, 30);
      return json({ results: results.map((title) => ({ title, state: null, poster: false })) });
    }
    if (path === "/suggestions") {
      const because = { imdbId: "tt9100028", title: "Quiet Tide" };
      return json({
        suggestions: found.slice(0, 30).map((title) => ({ title, poster: false, because })),
        rated: 11,
        liked: 6,
      });
    }
    const [, , id = "", rest] = path.split("/");
    const title = TITLES.find(({ imdbId }) => imdbId === id);
    if (title === undefined || rest === "record") return route.fallback();
    if (rest === undefined) return json({ title, state: states.get(id) ?? null, poster: false });
    if (route.request().method() === "DELETE") return json({ cleared: states.delete(id) });
    const { state } = route.request().postDataJSON() as { state: TitleState };
    states.set(id, state);
    return json({ imdbId: id, state, updatedAt: 1_700_000_000_000 });
  });
}

const heading = (page: Page, name: string) => page.getByRole("heading", { level: 2, name, exact: true });
const titlePage = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });
const scrolled = (page: Page) => page.evaluate(() => window.scrollY);

/** Opens the title of this row from the middle of the screen, and says how far down the page that was. */
async function openRow(page: Page, row: Locator): Promise<{ name: string; y: number }> {
  const link = row.getByRole("heading", { level: 2 }).getByRole("link");
  await link.evaluate((element) => element.scrollIntoView({ block: "center" }));
  const name = await link.innerText();
  const y = await scrolled(page);
  expect(y).toBeGreaterThan(800);
  await link.click();
  await expect(titlePage(page, name)).toBeVisible();
  expect(await scrolled(page)).toBe(0);
  return { name, y };
}

async function expectPlace(page: Page, { name, y }: { name: string; y: number }) {
  await expect(heading(page, name)).toBeInViewport({ ratio: 1 });
  expect(Math.abs((await scrolled(page)) - y)).toBeLessThan(2);
}

const rows = (page: Page) => page.locator("main li").filter({ has: page.getByRole("heading", { level: 2 }) });

for (const size of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test.describe(`Back at ${size.width} px`, () => {
    test.use({ viewport: size });
    test.beforeEach(({ page }) => stubLongLists(page));

    test("opens Ratings at the tab and the row it was left at", async ({ page }) => {
      await page.goto("/lantern/ratings");
      await page.getByRole("tab", { name: /^Good/ }).click();
      await expect(heading(page, "Film 77")).toHaveCount(1);
      const left = await openRow(page, rows(page).nth(39));
      await page.goBack();
      await expect(page.getByRole("tab", { name: /^Good/, selected: true })).toBeVisible();
      await expectPlace(page, left);
    });

    test("opens Ratings with the rows that Show more brought, and Forward returns to the title", async ({ page }) => {
      await page.goto("/lantern/ratings");
      await page.getByRole("button", { name: "Show more" }).click();
      await expect(rows(page)).toHaveCount(100);
      const left = await openRow(page, rows(page).nth(69));
      await page.goBack();
      await expect(rows(page)).toHaveCount(100);
      await expectPlace(page, left);
      await expect(page.getByRole("button", { name: "Show more" })).toBeEnabled();

      await page.goForward();
      await expect(titlePage(page, left.name)).toBeVisible();
      await page.goBack();
      await expectPlace(page, left);
    });

    test("opens the watchlist with the kind that was chosen", async ({ page }) => {
      await page.goto("/lantern/watchlist");
      await page.getByRole("radio", { name: "Series" }).click();
      await expect(rows(page)).toHaveCount(30);
      const left = await openRow(page, rows(page).nth(19));
      await page.goBack();
      await expect(page.getByRole("radio", { name: "Series" })).toBeChecked();
      await expectPlace(page, left);
    });

    test("opens a search with its words and its kind, chosen before the last word was typed", async ({ page }) => {
      await page.goto("/lantern/search");
      const field = page.getByRole("searchbox");
      await field.fill("ser");
      await expect(page).toHaveURL(/q=ser$/);
      await page.getByRole("radio", { name: "Series" }).click();
      await field.fill("series 1");
      await expect(page).toHaveURL(/q=series\+1$/);
      await expect(heading(page, "Series 118")).toHaveCount(1);
      const left = await openRow(page, rows(page).nth(19));
      await page.goBack();
      await expect(field).toHaveValue("series 1");
      await expect(page.getByRole("radio", { name: "Series" })).toBeChecked();
      await expectPlace(page, left);
    });

    test("opens Suggestions at the tile it was left at", async ({ page }) => {
      await page.goto("/lantern/");
      await expect(rows(page)).toHaveCount(30);
      const left = await openRow(page, rows(page).nth(19));
      await page.goBack();
      await expectPlace(page, left);
    });

    test("opens a list without the title whose verdict changed on its own page", async ({ page }) => {
      await page.goto("/lantern/ratings");
      await page.getByRole("tab", { name: /^Good/ }).click();
      await expect(heading(page, "Film 77")).toHaveCount(1);
      const { name } = await openRow(page, rows(page).nth(39));
      await page.getByRole("button", { name: "Awful" }).click();
      await expect(page.getByRole("button", { name: "Awful", pressed: true })).toBeVisible();
      await page.goBack();
      await expect(rows(page)).toHaveCount(50);
      await expect(heading(page, name)).toHaveCount(0);
      await expect(page.getByRole("tab", { name: /^Good/, selected: true })).toBeVisible();
      expect(await scrolled(page)).toBeGreaterThan(800);
    });

    test("doesn't hold a tap on the Ratings tab back: it opens All at the top", async ({ page }) => {
      await page.goto("/lantern/ratings");
      await page.getByRole("tab", { name: /^Good/ }).click();
      await expect(heading(page, "Film 77")).toHaveCount(1);
      const left = await openRow(page, rows(page).nth(39));
      await page.getByRole("link", { name: "Ratings" }).click();
      await expect(page.getByRole("tab", { name: /^All/, selected: true })).toBeVisible();
      await expect(rows(page)).toHaveCount(50);
      expect(await scrolled(page)).toBe(0);

      // Both entries of Ratings have the same address.
      await page.evaluate(() => window.history.go(-2));
      await expect(page.getByRole("tab", { name: /^Good/, selected: true })).toBeVisible();
      await expectPlace(page, left);
    });

    test("keeps the place through a reload", async ({ page }) => {
      await page.goto("/lantern/ratings");
      await page.getByRole("button", { name: "Show more" }).click();
      await expect(rows(page)).toHaveCount(100);
      await heading(page, "Film 73").evaluate((element) => element.scrollIntoView({ block: "center" }));
      const y = await scrolled(page);
      // The entry gets the position when the scrolling rests.
      await expect.poll(() => page.evaluate(() => (window.history.state as { y?: number } | null)?.y)).toBe(y);
      await page.reload();
      await expect(rows(page)).toHaveCount(100);
      await expectPlace(page, { name: "Film 73", y });
    });
  });
}
