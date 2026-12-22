import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { ErrorBody } from "@lantern/shared";
import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "../../db.js";
import { buildTestApp, type TestApp } from "../../testing.js";
import { openAccounts, seedUser } from "./accounts.js";
import { SESSION_COOKIE } from "./index.js";

const ORIGIN = "http://localhost:5180";
const PASSWORD = "p".repeat(12);

let app: FastifyInstance;
let t: TestApp;

beforeEach(async () => {
  t = await buildTestApp({ publicOrigin: ORIGIN });
  app = t.app;
});
afterEach(async () => {
  await app.close();
});

async function signIn(): Promise<string> {
  await seedUser(t.accounts, { username: "owner", password: PASSWORD });
  const res = await app.inject({
    method: "POST",
    url: "/lantern-api/auth/login",
    payload: { username: "owner", password: PASSWORD },
  });
  expect(res.statusCode).toBe(200);
  const header = res.headers["set-cookie"];
  const lines = header === undefined ? [] : Array.isArray(header) ? header : [header];
  const line = lines.find((l) => l.startsWith(`${SESSION_COOKIE}=`));
  expect(line).toContain("Path=/lantern-api");
  expect(line).toContain("SameSite=Lax");
  expect(line).toContain("HttpOnly");
  return line!.split(";")[0]!;
}

describe("the guard", () => {
  it("leaves health open", async () => {
    expect((await app.inject({ url: "/lantern-api/v1/health" })).json()).toEqual({ ok: true });
  });

  it("refuses a signed-out request under /v1, in the API's error shape", async () => {
    for (const method of ["GET", "PUT", "DELETE"] as const) {
      const res = await app.inject({ method, url: "/lantern-api/v1/states" });
      expect(res.statusCode, method).toBe(401);
      expect(res.json<ErrorBody>()).toEqual({ code: "unauthorized", message: "sign in to Lantern first" });
    }
  });

  it("lets a signed-in session through", async () => {
    const cookie = await signIn();
    const res = await app.inject({ url: "/lantern-api/v1/nothing-here", headers: { cookie } });
    expect(res.statusCode).toBe(404);
    const session = await app.inject({ url: "/lantern-api/auth/session", headers: { cookie } });
    expect(session.statusCode).toBe(200);
    expect(JSON.stringify(session.json())).toContain("owner");
  });

  it("refuses a wrong password", async () => {
    await seedUser(t.accounts, { username: "owner", password: PASSWORD });
    const res = await app.inject({
      method: "POST",
      url: "/lantern-api/auth/login",
      payload: { username: "owner", password: "wrong-password" },
    });
    expect(res.statusCode).toBe(401);
    expect(res.headers["set-cookie"] ?? "").not.toContain(`${SESSION_COOKIE}=`);
  });

  it("refuses a write from another site, but not from this one or from a script", async () => {
    const cookie = await signIn();
    const url = "/lantern-api/v1/nothing-here";
    const other = await app.inject({
      method: "POST",
      url,
      headers: { cookie, origin: "https://elsewhere.example" },
      payload: {},
    });
    expect(other.statusCode).toBe(403);
    expect(other.json<ErrorBody>().code).toBe("cross_site");
    const crossFetch = await app.inject({ method: "DELETE", url, headers: { cookie, "sec-fetch-site": "cross-site" } });
    expect(crossFetch.statusCode).toBe(403);
    expect(
      (await app.inject({ method: "POST", url, headers: { cookie, origin: ORIGIN }, payload: {} })).statusCode,
    ).toBe(404);
    expect((await app.inject({ method: "POST", url, headers: { cookie }, payload: {} })).statusCode).toBe(404);
  });

  it("has no rename and no sign-up", async () => {
    const cookie = await signIn();
    const rename = await app.inject({
      method: "POST",
      url: "/lantern-api/auth/username",
      headers: { cookie },
      payload: { username: "someone" },
    });
    expect(rename.statusCode).toBe(404);
    const payload = { username: "x", password: PASSWORD };
    expect((await app.inject({ method: "POST", url: "/lantern-api/auth/register", payload })).statusCode).toBe(401);
    expect(
      (await app.inject({ method: "POST", url: "/lantern-api/auth/register", headers: { cookie }, payload }))
        .statusCode,
    ).toBe(404);
  });

  it("says Ward is off when it isn't set up", async () => {
    const session = await app.inject({ url: "/lantern-api/auth/session" });
    expect(JSON.stringify(session.json())).toMatch(/"enabled":false/);
  });
});

describe("the guard follows the matched route", () => {
  const encoded = (path: string) => path.replace(/[^/]/g, (char) => `%${char.charCodeAt(0).toString(16)}`);
  const upperHex = (path: string) => encoded(path).replace(/%../g, (hex) => hex.toUpperCase());
  const firstLetter = (path: string) => `/${encoded(path.slice(1, 2))}${path.slice(2)}`;

  const GUARDED = [
    ["GET", "/v1/states"],
    ["HEAD", "/v1/states"],
    ["GET", "/v1/states/counts"],
    ["GET", "/v1/titles/tt1375666"],
    ["GET", "/v1/titles/tt1375666/record"],
    ["HEAD", "/v1/titles/tt1375666/record"],
    ["GET", "/v1/titles/tt1375666/state"],
    ["PUT", "/v1/titles/tt1375666/state"],
    ["DELETE", "/v1/titles/tt1375666/state"],
    ["POST", "/v1/titles/tt1375666/skip"],
    ["DELETE", "/v1/titles/tt1375666/skip"],
    ["GET", "/v1/posters/tt1375666"],
    ["GET", "/v1/sources"],
    ["GET", "/v1/pool"],
    ["GET", "/v1/search"],
    ["GET", "/v1/cards"],
    ["GET", "/v1/suggestions"],
    ["GET", "/v1/lists/watchlist"],
  ] as const;

  it("answers a guarded route's own 401 however its path is written", async () => {
    for (const [method, path] of GUARDED) {
      const plain = await app.inject({ method, url: path });
      expect(plain.statusCode, `${method} ${path}`).toBe(401);
      for (const written of [firstLetter(path), encoded(path), upperHex(path), `${firstLetter(path)}?x=1`]) {
        for (const url of [written, `/lantern-api${written}`]) {
          const res = await app.inject({ method, url });
          expect(res.statusCode, `${method} ${url}`).toBe(401);
          expect(res.body, `${method} ${url}`).toBe(plain.body);
        }
      }
    }
  });

  it("opens nothing for a path that is only close to a route's", async () => {
    for (const [method, path] of GUARDED) {
      const last = path.lastIndexOf("/");
      const letter = firstLetter(path);
      for (const url of [
        `${path.slice(0, last)}%2f${path.slice(last + 1)}`,
        `${firstLetter(path.slice(0, last))}%2F${path.slice(last + 1)}`,
        letter.replace("%", "%25"),
        `${letter}/`,
        `/${letter}`,
        `${letter.slice(0, last + 2)}/${letter.slice(last + 2)}`,
      ]) {
        const res = await app.inject({ method, url });
        expect([401, 404], `${method} ${url} answered ${res.statusCode}`).toContain(res.statusCode);
      }
      const options = await app.inject({ method: "OPTIONS", url: letter });
      expect([401, 404], `OPTIONS ${letter} answered ${options.statusCode}`).toContain(options.statusCode);
    }
  });

  it("refuses another site's write however its path is written, and takes this one's", async () => {
    const cookie = await signIn();
    const write = (origin: string) =>
      app.inject({
        method: "PUT",
        url: encoded("/v1/titles/tt1375666/state"),
        headers: { cookie, origin },
        payload: { state: "good" },
      });
    const state = async () =>
      (await app.inject({ url: "/v1/titles/tt1375666/state", headers: { cookie } })).json<{ row: unknown }>().row;
    const other = await write("https://elsewhere.example");
    expect(other.statusCode).toBe(403);
    expect(other.json<ErrorBody>().code).toBe("cross_site");
    expect(await state()).toBeNull();
    expect((await write(ORIGIN)).statusCode).toBe(200);
    expect(await state()).toMatchObject({ imdbId: "tt1375666", state: "good" });
  });

  it("keeps health and the page open, and an unknown API path closed", async () => {
    const webDist = mkdtempSync(join(tmpdir(), "lantern-guard-"));
    writeFileSync(join(webDist, "index.html"), "<!doctype html><title>Lantern</title>");
    const served = (await buildTestApp({ webDist })).app;
    try {
      for (const url of ["/v1/health", encoded("/v1/health"), "/lantern/", "/lantern/login"]) {
        expect((await served.inject({ url })).statusCode, url).toBe(200);
      }
      expect((await served.inject({ url: "/v1/nothing-here" })).statusCode).toBe(401);
      expect((await served.inject({ method: "DELETE", url: "/v1/states" })).statusCode).toBe(401);
    } finally {
      await served.close();
      rmSync(webDist, { recursive: true, force: true });
    }
  });
});

describe("the seed", () => {
  it("creates a user once, then leaves it alone", async () => {
    const db = openDatabase(":memory:");
    const accounts = openAccounts(db);
    expect(await seedUser(accounts, { username: "Owner", password: PASSWORD })).toBe(true);
    expect(await seedUser(accounts, { username: "owner", password: "another-password" })).toBe(false);
    db.close();
  });

  it("runs as a command against a scratch database, from the environment, with no prompt", () => {
    const scratch = mkdtempSync(join(tmpdir(), "lantern-seed-"));
    try {
      const run = () =>
        spawnSync(process.execPath, ["--import", "tsx", fileURLToPath(new URL("../../seed.ts", import.meta.url))], {
          env: {
            ...process.env,
            LANTERN_DB: join(scratch, "seed.sqlite"),
            SEED_USERNAME: "owner",
            SEED_PASSWORD: PASSWORD,
          },
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        });
      const first = run();
      expect(first.status, first.stderr).toBe(0);
      expect(first.stdout).toContain("Created owner.");
      const second = run();
      expect(second.stdout).toContain("owner already exists; left as it was.");
      expect(first.stdout + second.stdout + first.stderr + second.stderr).not.toContain(PASSWORD);
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  });
});
