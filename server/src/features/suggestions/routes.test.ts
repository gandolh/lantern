import type { ErrorBody, SuggestionsResponse } from "@lantern/shared";
import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { seedPool, signIn, TEST_ORIGIN, buildTestApp, type TestApp } from "../../testing.js";

let app: FastifyInstance;
let t: TestApp;
let cookie: string;

beforeEach(async () => {
  t = await buildTestApp();
  app = t.app;
  cookie = await signIn(t);
  seedPool(t.db, [
    { imdbId: "tt0000001", title: "Liked", genres: "Sci-Fi,Thriller", directors: "nm0000001", writers: "nm0000001" },
    { imdbId: "tt0000002", title: "Same Director", genres: "Drama", directors: "nm0000001", votes: 500_000 },
    { imdbId: "tt0000003", title: "Same Director Series", kind: "series", genres: "Drama", writers: "nm0000001" },
    { imdbId: "tt0000004", title: "Unrelated", genres: "Comedy", directors: "nm0000009" },
    { imdbId: "tt0000005", title: "On The Watchlist", genres: "Drama", directors: "nm0000001" },
  ]);
});
afterEach(async () => {
  await app.close();
});

const setState = (id: string, state: string) =>
  app.inject({
    method: "PUT",
    url: `/lantern-api/v1/titles/${id}/state`,
    headers: { cookie, origin: TEST_ORIGIN },
    payload: { state },
  });
const suggest = async (query = "") =>
  (await app.inject({ url: `/lantern-api/v1/suggestions${query}`, headers: { cookie } })).json<SuggestionsResponse>();

describe("GET /v1/suggestions", () => {
  it("is empty until something is liked", async () => {
    expect(await suggest()).toEqual({ suggestions: [], rated: 0, liked: 0 });
    await setState("tt0000004", "meh");
    expect(await suggest()).toEqual({ suggestions: [], rated: 1, liked: 0 });
  });

  it("ranks the pool by taste, says why, and leaves out titles with a state", async () => {
    await setState("tt0000001", "amazing");
    await setState("tt0000005", "want_to_watch");
    const answer = await suggest();
    expect(answer.rated).toBe(1);
    expect(answer.suggestions.map((s) => s.title.title)).toEqual(["Same Director", "Same Director Series"]);
    expect(answer.suggestions[0]!.because).toEqual({ imdbId: "tt0000001", title: "Liked" });
    expect(answer.suggestions[0]!.poster).toBe(false);
  });

  it("filters by kind", async () => {
    await setState("tt0000001", "good");
    expect((await suggest("?kind=series")).suggestions.map((s) => s.title.imdbId)).toEqual(["tt0000003"]);
  });

  it("sees a re-import: the pool's features are read again", async () => {
    await setState("tt0000001", "good");
    expect((await suggest()).suggestions).toHaveLength(3);
    t.db.prepare("DELETE FROM titles WHERE imdb_id = 'tt0000002'").run();
    t.db
      .prepare("INSERT INTO pool_imports (imported_at, min_votes, movies, series, took_ms) VALUES (1, 1000, 1, 1, 1)")
      .run();
    expect((await suggest()).suggestions.map((s) => s.title.imdbId)).not.toContain("tt0000002");
  });
});

describe("titles the page names in exclude", () => {
  const tt = (n: number) => `tt${String(2_000_000 + n)}`;
  const ids = (answer: SuggestionsResponse) => answer.suggestions.map((s) => s.title.imdbId);
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => tt(from + i));

  beforeEach(async () => {
    // Alike but for their votes, so number 1 ranks first and number 45 last.
    seedPool(
      t.db,
      Array.from({ length: 45 }, (_, i) => ({
        imdbId: tt(i + 1),
        title: `Film ${i + 1}`,
        directors: "nm0000077",
        votes: 900_000 - i * 10_000,
      })),
    );
    seedPool(t.db, [{ imdbId: "tt0000077", title: "Liked too", genres: "Horror", directors: "nm0000077" }]);
    await setState("tt0000077", "amazing");
  });

  it("leaves them out before it picks thirty", async () => {
    const first = ids(await suggest());
    expect(first).toEqual(range(1, 30));
    expect(ids(await suggest(`?exclude=${first.join(",")}`))).toEqual(range(31, 45));
    expect(ids(await suggest(`?limit=2&exclude=${tt(1)},${tt(3)}`))).toEqual([tt(2), tt(4)]);
  });

  it("takes 200 of them, and answers one more or another kind of value with a 400", async () => {
    const many = Array.from({ length: 200 }, (_, i) => `tt${String(9_000_000_000 + i)}`);
    expect(ids(await suggest(`?limit=1&exclude=${many.join(",")}`))).toEqual([tt(1)]);
    for (const exclude of [[...many, tt(1)].join(","), "603", "nm0000001", `${tt(1)},`, ""]) {
      const res = await app.inject({ url: `/lantern-api/v1/suggestions?exclude=${exclude}`, headers: { cookie } });
      expect(res.statusCode, exclude.slice(0, 20)).toBe(400);
      expect(res.json<ErrorBody>().message).toBe("exclude: exclude must be up to 200 IMDb ids, comma-separated");
    }
  });
});

describe("the suggestions route's schema", () => {
  it("answers a limit that is not a number with a 400 naming the field", async () => {
    const res = await app.inject({ url: "/lantern-api/v1/suggestions?limit=abc", headers: { cookie } });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({
      code: "invalid_request",
      message: "limit: Invalid input: expected number, received NaN",
    });
  });
});
