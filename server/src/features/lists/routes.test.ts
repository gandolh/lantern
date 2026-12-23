import type { ExportResponse, ListResponse } from "@lantern/shared";
import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createOmdbClient } from "../sources/index.js";
import { fakeFetch, fixture, immediateQueue, json } from "../../testing/sources.js";
import { seedPool, signIn, TEST_ORIGIN, buildTestApp, type TestApp } from "../../testing.js";

let app: FastifyInstance;
let t: TestApp;
let cookie: string;
let clock: number;

beforeEach(async () => {
  clock = Date.UTC(2026, 10, 4, 12);
  t = await buildTestApp({
    now: () => clock,
    omdb: createOmdbClient({
      apiKey: "k",
      fetch: fakeFetch(() => json(fixture("omdb-found"))),
      queue: immediateQueue(),
    }),
  });
  app = t.app;
  cookie = await signIn(t);
  seedPool(t.db, [
    { imdbId: "tt0000001", title: "Film One" },
    { imdbId: "tt0000002", title: "Series Two", kind: "series" },
    { imdbId: "tt0000003", title: "Film Three" },
    { imdbId: "tt0000004", title: "Film Four" },
  ]);
});
afterEach(async () => {
  await app.close();
});

const setState = async (id: string, state: string) => {
  clock += 1000;
  await app.inject({
    method: "PUT",
    url: `/lantern-api/v1/titles/${id}/state`,
    headers: { cookie, origin: TEST_ORIGIN },
    payload: { state },
  });
};
const list = async (path: string) =>
  (await app.inject({ url: `/lantern-api/v1/lists/${path}`, headers: { cookie } })).json<ListResponse>();
const names = (answer: ListResponse) => answer.rows.map((row) => row.title.title);

describe("the lists", () => {
  beforeEach(async () => {
    await setState("tt0000001", "want_to_watch");
    await setState("tt0000002", "want_to_watch");
    await setState("tt0000003", "good");
    await setState("tt0000004", "awful");
  });

  it("show the watchlist newest first, with the pool's facts and counts per state", async () => {
    const answer = await list("watchlist");
    expect(names(answer)).toEqual(["Series Two", "Film One"]);
    expect(answer.rows[0]).toMatchObject({
      state: "want_to_watch",
      inPool: true,
      poster: false,
      title: { kind: "series" },
    });
    expect(answer.counts).toMatchObject({ want_to_watch: 2, good: 1, awful: 1, amazing: 0 });
  });

  it("show the ratings, all four or one step, and not interested", async () => {
    expect(names(await list("ratings"))).toEqual(["Film Four", "Film Three"]);
    expect(names(await list("ratings?rating=good"))).toEqual(["Film Three"]);
    await setState("tt0000003", "not_interested");
    expect(names(await list("not-interested"))).toEqual(["Film Three"]);
  });

  it("filter by kind", async () => {
    expect(names(await list("watchlist?kind=movie"))).toEqual(["Film One"]);
  });

  it("show a title the pool dropped from OMDb's kept record, or by its id", async () => {
    await setState("tt1375666", "amazing");
    await setState("tt9999999", "meh");
    await t.records.get("tt1375666");
    const rows = (await list("ratings")).rows;
    expect(rows[0]).toMatchObject({ inPool: false, title: { imdbId: "tt9999999", title: "tt9999999", votes: 0 } });
    expect(rows[1]).toMatchObject({
      inPool: false,
      poster: true,
      title: { title: "Inception", year: 2010, rating: 8.8 },
    });
  });

  it("refuse an unknown list or a bad query", async () => {
    expect((await app.inject({ url: "/lantern-api/v1/lists/favourites", headers: { cookie } })).statusCode).toBe(404);
    expect(
      (await app.inject({ url: "/lantern-api/v1/lists/ratings?rating=great", headers: { cookie } })).statusCode,
    ).toBe(400);
  });
});

describe("the lists route's schema", () => {
  it("answers an unknown query key with a 400, and an unknown list with a 404 `not_found`", async () => {
    const unknownKey = await app.inject({ url: "/lantern-api/v1/lists/ratings?x=1", headers: { cookie } });
    expect(unknownKey.statusCode).toBe(400);
    expect(unknownKey.json()).toEqual({ code: "invalid_request", message: 'request: Unrecognized key: "x"' });
    const unknownList = await app.inject({ url: "/lantern-api/v1/lists/nope", headers: { cookie } });
    expect(unknownList.statusCode).toBe(404);
    expect(unknownList.json()).toEqual({ code: "not_found", message: "no list nope" });
  });
});

describe("the export", () => {
  const download = async (as = cookie) =>
    (await app.inject({ url: "/lantern-api/v1/lists/export", headers: { cookie: as } })).json<ExportResponse>();

  it("has all six verdicts with the title, year and date, newest first, and no skip", async () => {
    await setState("tt0000001", "awful");
    await setState("tt0000002", "meh");
    await setState("tt0000003", "good");
    await setState("tt0000004", "amazing");
    await setState("tt0000005", "not_interested");
    await setState("tt0000006", "want_to_watch");
    await app.inject({
      method: "POST",
      url: "/lantern-api/v1/titles/tt0000007/skip",
      headers: { cookie, origin: TEST_ORIGIN },
    });
    const { titles } = await download();
    expect(titles.map((title) => title.verdict)).toEqual([
      "want_to_watch",
      "not_interested",
      "amazing",
      "good",
      "meh",
      "awful",
    ]);
    expect(titles[5]).toEqual({
      imdbId: "tt0000001",
      title: "Film One",
      year: 2000,
      verdict: "awful",
      date: "2026-11-04T12:00:01.000Z",
    });
  });

  it("names a title the pool dropped from OMDb's kept record, or by its id", async () => {
    await setState("tt1375666", "amazing");
    await setState("tt9999999", "meh");
    await t.records.get("tt1375666");
    expect((await download()).titles).toEqual([
      { imdbId: "tt9999999", title: "tt9999999", year: null, verdict: "meh", date: "2026-11-04T12:00:02.000Z" },
      { imdbId: "tt1375666", title: "Inception", year: 2010, verdict: "amazing", date: "2026-11-04T12:00:01.000Z" },
    ]);
  });

  it("has every title past a page of fifty, as many as the counts say", async () => {
    for (let n = 1; n <= 61; n++) await setState(`tt${String(n).padStart(7, "0")}`, "good");
    expect((await download()).titles).toHaveLength(61);
  });

  it("has nothing of another account, and needs a session", async () => {
    await setState("tt0000001", "good");
    const second = await signIn(t, "second");
    expect(await download(second)).toEqual({ titles: [] });
    await app.inject({
      method: "PUT",
      url: "/lantern-api/v1/titles/tt0000002/state",
      headers: { cookie: second, origin: TEST_ORIGIN },
      payload: { state: "awful" },
    });
    expect((await download()).titles.map((title) => title.imdbId)).toEqual(["tt0000001"]);
    expect((await download(second)).titles.map((title) => title.imdbId)).toEqual(["tt0000002"]);
    expect((await app.inject({ url: "/lantern-api/v1/lists/export" })).statusCode).toBe(401);
  });
});
