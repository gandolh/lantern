import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { NoKeyError, SourceError } from "./http.js";
import { createOmdbClient } from "./omdb.js";
import { createPosterStore } from "./poster-store.js";
import { MAX_POSTER_BYTES, POSTER_CACHE_CONTROL, posterUrlFor, STORED_POSTER_CACHE_CONTROL } from "./posters.js";
import { fakeFetch, fixture, immediateQueue, json, type FakeFetch } from "../../testing/sources.js";
import { signIn, buildTestApp, TEST_ORIGIN, type TestApp } from "../../testing.js";
import type { AppOptions } from "../../app.js";
import { sourceFailure } from "./routes.js";

let app: FastifyInstance | undefined;
let t: TestApp;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const POSTER = "/images/M/MV5BMjAxMzY3NjcxNF5BMl5BanBnXkFtZTcwNTI5OTM0Mw@@._V1_SX300.jpg";

function posterHost(answers: Record<string, () => Response> = {}): FakeFetch {
  return fakeFetch((url) => {
    const answer = answers[url.pathname];
    if (answer) return answer();
    if (url.pathname === POSTER) return new Response(JPEG, { headers: { "content-type": "image/jpeg" } });
    return new Response("", { status: 404 });
  });
}

async function start(
  posterFetch: FakeFetch,
  omdbAnswer: unknown = fixture("omdb-found"),
  options: Omit<AppOptions, "db" | "dbPath"> = {},
) {
  const omdbFetch = fakeFetch(() => json(omdbAnswer));
  t = await buildTestApp({
    posterFetch,
    omdb: createOmdbClient({ apiKey: "omdb-test-key", fetch: omdbFetch, queue: immediateQueue() }),
    ...options,
  });
  app = t.app;
  return { app, t, cookie: await signIn(t), omdbFetch };
}

describe("the poster proxy", () => {
  it("serves only a kept record's poster, and never asks OMDb for one", async () => {
    const fetch = posterHost();
    const { app, cookie, omdbFetch } = await start(fetch);
    expect((await app.inject({ url: "/lantern-api/v1/posters/tt1375666", headers: { cookie } })).statusCode).toBe(404);
    expect(omdbFetch.calls).toHaveLength(0);

    await t.records.get("tt1375666");
    const res = await app.inject({ url: "/lantern-api/v1/posters/tt1375666", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toBe("image/jpeg");
    expect(res.headers["cache-control"]).toBe(POSTER_CACHE_CONTROL);
    expect(res.rawPayload.equals(JPEG)).toBe(true);
    expect(fetch.calls[0]!.url.hostname).toBe("m.media-amazon.com");
    expect(fetch.calls[0]!.redirect).toBe("error");
  });

  it("asks for the large size, and falls back to OMDb's own", async () => {
    const fetch = posterHost();
    const { app, cookie } = await start(fetch);
    await t.records.get("tt1375666");
    const res = await app.inject({ url: "/lantern-api/v1/posters/tt1375666?size=large", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    expect(fetch.calls.map((call) => call.url.pathname)).toEqual([POSTER.replace("_SX300", "_SX760"), POSTER]);
    expect(posterUrlFor("https://m.media-amazon.com/a.jpg", "large")).toBe("https://m.media-amazon.com/a.jpg");
    const omdbUrl = "https://m.media-amazon.com/images/M/MV5Bx@._V1_QL75_UX380_CR0,0,380,562_.jpg";
    expect(posterUrlFor(omdbUrl, "large")).toBe("https://m.media-amazon.com/images/M/MV5Bx@._V1_SX760.jpg");
    expect(posterUrlFor(omdbUrl, "normal")).toBe("https://m.media-amazon.com/images/M/MV5Bx@._V1_QL50_SX400_.jpg");
    expect(posterUrlFor(omdbUrl, "thumb")).toBe("https://m.media-amazon.com/images/M/MV5Bx@._V1_QL60_SX200_.jpg");
  });

  it("asks for the thumb and normal sizes, and falls back to OMDb's own", async () => {
    const fetch = posterHost();
    const { app, cookie } = await start(fetch);
    await t.records.get("tt1375666");
    for (const query of ["?size=thumb", ""]) {
      const res = await app.inject({ url: `/lantern-api/v1/posters/tt1375666${query}`, headers: { cookie } });
      expect(res.statusCode).toBe(200);
      expect(res.headers["cache-control"]).toBe(POSTER_CACHE_CONTROL);
    }
    expect(fetch.calls.map((call) => call.url.pathname)).toEqual([THUMB_PATH, POSTER, NORMAL_PATH, POSTER]);
  });

  it("refuses a bad id or size, what isn't an image, and what is too large", async () => {
    const { app, cookie } = await start(
      posterHost({
        [POSTER]: () =>
          new Response(new Uint8Array(MAX_POSTER_BYTES + 1), { headers: { "content-type": "image/jpeg" } }),
      }),
    );
    await t.records.get("tt1375666");
    expect((await app.inject({ url: "/lantern-api/v1/posters/603", headers: { cookie } })).statusCode).toBe(404);
    expect(
      (await app.inject({ url: "/lantern-api/v1/posters/tt1375666?size=huge", headers: { cookie } })).statusCode,
    ).toBe(404);
    expect((await app.inject({ url: "/lantern-api/v1/posters/tt1375666", headers: { cookie } })).statusCode).toBe(502);

    const page = await start(
      posterHost({ [POSTER]: () => new Response("<html>", { headers: { "content-type": "text/html" } }) }),
    );
    await page.t.records.get("tt1375666");
    expect(
      (await page.app.inject({ url: "/lantern-api/v1/posters/tt1375666", headers: { cookie: page.cookie } }))
        .statusCode,
    ).toBe(502);
  });

  it("is behind sign-in", async () => {
    const fetch = posterHost();
    const { app } = await start(fetch);
    await t.records.get("tt1375666");
    expect((await app.inject({ url: "/lantern-api/v1/posters/tt1375666" })).statusCode).toBe(401);
    expect(fetch.calls).toHaveLength(0);
  });
});

const THUMB_PATH = POSTER.replace("_SX300", "_QL60_SX200_");
const NORMAL_PATH = POSTER.replace("_SX300", "_QL50_SX400_");
const THUMB = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 9, 9]);
const NORMAL = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 8, 8, 8, 8, 8]);

function amazonOnly(answers: Record<string, () => Response> = {}): FakeFetch {
  return fakeFetch((url) => {
    if (url.hostname !== "m.media-amazon.com") throw new Error(`a poster fetch went to ${url.hostname}`);
    const answer = answers[url.pathname];
    if (answer) return answer();
    const jpeg = (bytes: Buffer) => new Response(bytes, { headers: { "content-type": "image/jpeg" } });
    if (url.pathname === THUMB_PATH) return jpeg(THUMB);
    if (url.pathname === NORMAL_PATH) return jpeg(NORMAL);
    if (url.pathname === POSTER) return jpeg(JPEG);
    return new Response("", { status: 404 });
  });
}

describe("posters of rated titles", () => {
  const scratches: string[] = [];
  afterEach(() => {
    for (const scratch of scratches.splice(0)) rmSync(scratch, { recursive: true, force: true });
  });

  async function startKept(fetch: FakeFetch, options: Omit<AppOptions, "db" | "dbPath"> = {}) {
    const scratch = mkdtempSync(join(tmpdir(), "lantern-kept-"));
    scratches.push(scratch);
    const dir = join(scratch, "posters");
    const started = await start(fetch, fixture("omdb-found"), { posterDir: dir, ...options });
    await t.records.get("tt1375666");
    const poster = (query = "", headers: Record<string, string> = {}) =>
      started.app.inject({
        url: `/lantern-api/v1/posters/tt1375666${query}`,
        headers: { cookie: started.cookie, ...headers },
      });
    const setState = (state: string | null, cookie = started.cookie) =>
      started.app.inject({
        method: state === null ? "DELETE" : "PUT",
        url: "/lantern-api/v1/titles/tt1375666/state",
        headers: { cookie, origin: TEST_ORIGIN },
        ...(state === null ? {} : { payload: { state } }),
      });
    const files = () => {
      try {
        return readdirSync(dir).sort();
      } catch {
        return [];
      }
    };
    return { ...started, dir, poster, setState, files };
  }

  it("fetches a rated title's poster from Amazon once, then answers from the folder", async () => {
    const fetch = amazonOnly();
    const { poster, setState, files, omdbFetch } = await startKept(fetch);
    const omdbCalls = omdbFetch.calls.length;
    expect((await setState("good")).statusCode).toBe(200);

    const first = await poster("?size=thumb");
    expect(first.statusCode).toBe(200);
    expect(first.rawPayload.equals(THUMB)).toBe(true);
    expect(fetch.calls.map((call) => call.url.pathname).sort()).toEqual([NORMAL_PATH, THUMB_PATH].sort());
    expect(files()).toEqual(["tt1375666.normal.jpg", "tt1375666.thumb.jpg"]);

    const second = await poster("?size=thumb");
    expect(second.rawPayload.equals(THUMB)).toBe(true);
    expect(second.headers["cache-control"]).toBe(STORED_POSTER_CACHE_CONTROL);
    expect(second.headers["content-type"]).toBe("image/jpeg");
    const etag = second.headers.etag;
    expect(etag).toMatch(/^"[0-9a-f]+-[0-9a-f]+"$/);
    expect((await poster("")).rawPayload.equals(NORMAL)).toBe(true);
    expect((await poster("?size=large")).rawPayload.equals(NORMAL)).toBe(true);
    const unchanged = await poster("?size=thumb", { "if-none-match": String(etag) });
    expect(unchanged.statusCode).toBe(304);
    expect(unchanged.rawPayload.byteLength).toBe(0);

    expect(fetch.calls).toHaveLength(2);
    expect(fetch.calls.every((call) => call.url.hostname === "m.media-amazon.com")).toBe(true);
    expect(omdbFetch.calls).toHaveLength(omdbCalls);
  });

  it("fetches once for requests that arrive together", async () => {
    const fetch = amazonOnly();
    const { poster, setState, files } = await startKept(fetch);
    await setState("amazing");
    const [thumb, normal, again] = await Promise.all([poster("?size=thumb"), poster(""), poster("?size=thumb")]);
    expect([thumb.statusCode, normal.statusCode, again.statusCode]).toEqual([200, 200, 200]);
    expect(normal.rawPayload.equals(NORMAL)).toBe(true);
    expect(fetch.calls).toHaveLength(2);
    expect(files()).toHaveLength(2);
  });

  it("never stores an unrated, want-to-watch or not-interested title's poster", async () => {
    const fetch = amazonOnly();
    const { poster, setState, files } = await startKept(fetch);
    for (const state of [null, "want_to_watch", "not_interested"]) {
      if (state !== null) await setState(state);
      const before = fetch.calls.length;
      const res = await poster("?size=thumb");
      expect(res.statusCode).toBe(200);
      expect(res.rawPayload.equals(THUMB)).toBe(true);
      expect(res.headers["cache-control"]).toBe(POSTER_CACHE_CONTROL);
      expect(res.headers.etag).toBeUndefined();
      expect(fetch.calls.map((call) => call.url.pathname).slice(before)).toEqual([THUMB_PATH]);
    }
    expect(files()).toEqual([]);
  });

  it("serves what it fetched and stores nothing when the folder is full or the write fails", async () => {
    const full = await startKept(amazonOnly(), {
      posterStore: createPosterStore({ dir: join(tmpdir(), "lantern-never-written"), capBytes: 0 }),
    });
    await full.setState("good");
    const res = await full.poster("?size=thumb");
    expect(res.rawPayload.equals(THUMB)).toBe(true);
    expect(res.headers["cache-control"]).toBe(POSTER_CACHE_CONTROL);
    await app?.close();

    const fetch = amazonOnly();
    const broken = await startKept(fetch);
    mkdirSync(join(broken.dir, "tt1375666.normal.jpg", "in-the-way"), { recursive: true });
    await broken.setState("good");
    const served = await broken.poster("");
    expect(served.statusCode).toBe(200);
    expect(served.rawPayload.equals(NORMAL)).toBe(true);
    expect(served.headers["cache-control"]).toBe(POSTER_CACHE_CONTROL);
    await broken.poster("");
    expect(fetch.calls).toHaveLength(4);
    expect(broken.files()).toEqual(["tt1375666.normal.jpg"]);
    await app?.close();

    const notAFolder = await startKept(amazonOnly());
    writeFileSync(notAFolder.dir, "a file where the folder should be");
    await notAFolder.setState("good");
    const fetched = await notAFolder.poster("?size=thumb");
    expect(fetched.statusCode).toBe(200);
    expect(fetched.rawPayload.equals(THUMB)).toBe(true);
  });

  it("removes both files when the last rating of the title ends", async () => {
    const fetch = amazonOnly();
    const { poster, setState, files, app: started } = await startKept(fetch);
    const other = await signIn({ app: started, accounts: t.accounts }, "other");
    await setState("good");
    await setState("amazing", other);
    await poster("?size=thumb");
    expect(files()).toHaveLength(2);

    expect((await setState(null)).json()).toEqual({ cleared: true });
    expect(files()).toHaveLength(2);
    await setState("good");
    await setState("want_to_watch");
    expect(files()).toHaveLength(2);
    await setState("not_interested", other);
    expect(files()).toEqual([]);

    await setState("meh", other);
    await poster("");
    expect(files()).toHaveLength(2);
    expect((await setState(null, other)).json()).toEqual({ cleared: true });
    expect(files()).toEqual([]);
    expect((await setState(null, other)).json()).toEqual({ cleared: false });
  });

  it("removes both files when a skip ends the last rating", async () => {
    const { poster, setState, files, app: started, cookie } = await startKept(amazonOnly());
    await setState("good");
    await poster("?size=thumb");
    expect(files()).toHaveLength(2);
    const skipped = await started.inject({
      method: "POST",
      url: "/lantern-api/v1/titles/tt1375666/skip",
      headers: { cookie, origin: TEST_ORIGIN },
    });
    expect(skipped.statusCode).toBe(200);
    expect(files()).toEqual([]);
  });

  it("keeps the state change when the files can't be removed", async () => {
    const { setState } = await startKept(amazonOnly(), {
      posterStore: {
        ...createPosterStore({ dir: join(tmpdir(), "lantern-never-written") }),
        remove: () => {
          throw new Error("read-only folder");
        },
      },
    });
    await setState("good");
    expect((await setState(null)).statusCode).toBe(200);
    expect((await setState("want_to_watch")).statusCode).toBe(200);
  });

  it("stores nothing when a size fails, and still answers the size that came", async () => {
    const fetch = amazonOnly({ [NORMAL_PATH]: () => new Response("", { status: 500 }) });
    const { poster, setState, files } = await startKept(fetch);
    await setState("meh");
    const res = await poster("?size=thumb");
    expect(res.rawPayload.equals(THUMB)).toBe(true);
    expect(res.headers["cache-control"]).toBe(POSTER_CACHE_CONTROL);
    expect(files()).toEqual([]);
  });
});

describe("the sources route", () => {
  it("says whether the key is set, never its value", async () => {
    const { app, cookie } = await start(posterHost());
    const res = await app.inject({ url: "/lantern-api/v1/sources", headers: { cookie } });
    expect(res.json()).toEqual({ omdb: true });
    expect(res.body).not.toContain("omdb-test-key");
  });
});

describe("sourceFailure", () => {
  it("maps no key to 503 and a source's failure to 502", async () => {
    const server = Fastify();
    const errors: Record<string, Error> = {
      nokey: new NoKeyError("OMDb"),
      failed: new SourceError("refused", "OMDb refused: Request limit reached!"),
      other: new Error("a bug"),
    };
    server.get<{ Params: { kind: string } }>("/:kind", async (request, reply) =>
      sourceFailure(reply, errors[request.params.kind]),
    );
    const status = async (kind: string) => {
      const res = await server.inject({ url: `/${kind}` });
      return [res.statusCode, res.json().code];
    };
    expect(await status("nokey")).toEqual([503, "no_key"]);
    expect(await status("failed")).toEqual([502, "source_failed"]);
    expect((await server.inject({ url: "/other" })).statusCode).toBe(500);
    await server.close();
  });
});

describe("the sources status route", () => {
  it("says whether OMDb has a key, and sends only the fields its schema names", async () => {
    const base = await buildTestApp();
    const leaky = await buildTestApp({
      records: { ...base.records, status: { omdb: true, key: "not-for-clients" } as never },
    });
    await base.app.close();
    const cookie = await signIn(leaky);
    const res = await leaky.app.inject({ url: "/lantern-api/v1/sources", headers: { cookie } });
    expect(res.json()).toEqual({ omdb: true });
    expect(res.body).not.toContain("not-for-clients");
    await leaky.app.close();
  });
});
